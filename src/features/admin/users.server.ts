import "server-only";
import type { PlanId } from "@/content/plans";
import { getAccess, isAdminAccount, type Item } from "@/lib/server/access";
import { getDb } from "@/lib/server/db";
import { telegramIdFromEmail } from "@/lib/telegram-account";
import type { AccessInfo } from "@/types/session";

/*
 * Accounts for /admin: the list with search and filters, and one account's card. Better Auth keeps
 * its dates as ISO strings ("user", "session", "account"); ours are milliseconds. Every query is
 * prepared with `?` parameters; the only text put into SQL is our own constants.
 */

const USERS_PER_PAGE = 50;

export const userFilters = ["all", "base", "pack", "free"] as const;
export type UserFilter = (typeof userFilters)[number];

export type UserRow = {
  id: string;
  name: string;
  /** A real address; null for a Telegram account (its e-mail is a technical one). */
  email: string | null;
  avatarUrl: string | null;
  telegramId: number | null;
  providers: string[];
  pack: boolean;
  base: boolean;
  admin: boolean;
  createdAt: number;
  lastSeen: number | null;
};

const owns = (item: Item) => `EXISTS (SELECT 1 FROM purchase p WHERE p.user_id = u.id AND p.item = '${item}' AND p.revoked_at IS NULL)`;

const time = (iso: string | null | undefined) => (iso ? Date.parse(iso) || null : null);

function person(row: { email: string; image: string | null }) {
  const telegramId = telegramIdFromEmail(row.email);
  return { email: telegramId ? null : row.email, avatarUrl: row.image ?? null, telegramId };
}

/**
 * One page of accounts, newest first. `query` looks in the name and e-mail (any case, Cyrillic too),
 * and matches an account id or a provider's account id exactly (a Telegram id).
 */
export function listUsers({ query, filter, page }: { query: string; filter: UserFilter; page: number }) {
  const db = getDb();
  const where: string[] = [];
  const params: string[] = [];
  const q = query.trim().slice(0, 100);
  if (q) {
    const like = `%${q.toLowerCase().replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
    where.push(`(ulower(u.name) LIKE ? ESCAPE '\\' OR ulower(u.email) LIKE ? ESCAPE '\\' OR u.id = ? OR EXISTS (SELECT 1 FROM account a WHERE a.userId = u.id AND a.accountId = ?))`);
    params.push(like, like, q, q);
  }
  if (filter === "base") where.push(owns("base"));
  if (filter === "pack") where.push(owns("pack"));
  if (filter === "free") where.push("NOT EXISTS (SELECT 1 FROM purchase p WHERE p.user_id = u.id AND p.revoked_at IS NULL)");
  const clause = where.length ? `WHERE ${where.join(" AND ")}` : "";

  const total = (db.prepare(`SELECT COUNT(*) AS n FROM "user" u ${clause}`).get(...params) as { n: number }).n;
  const pages = Math.max(1, Math.ceil(total / USERS_PER_PAGE));
  const current = Math.min(Math.max(1, Math.floor(page) || 1), pages);
  const rows = db
    .prepare(
      `SELECT u.id, u.name, u.email, u.image, u.createdAt,
         (SELECT group_concat(DISTINCT a.providerId) FROM account a WHERE a.userId = u.id) AS providers,
         (SELECT group_concat(DISTINCT p.item) FROM purchase p WHERE p.user_id = u.id AND p.revoked_at IS NULL) AS items,
         (SELECT MAX(s.updatedAt) FROM session s WHERE s.userId = u.id) AS lastSeen
       FROM "user" u ${clause}
       ORDER BY u.createdAt DESC, u.id
       LIMIT ? OFFSET ?`,
    )
    .all(...params, USERS_PER_PAGE, (current - 1) * USERS_PER_PAGE) as {
    id: string;
    name: string;
    email: string;
    image: string | null;
    createdAt: string;
    providers: string | null;
    items: string | null;
    lastSeen: string | null;
  }[];

  const list: UserRow[] = rows.map((r) => {
    const items = new Set((r.items ?? "").split(",").filter(Boolean));
    const admin = isAdminAccount(r.email);
    return {
      id: r.id,
      name: r.name,
      ...person(r),
      providers: (r.providers ?? "").split(",").filter(Boolean),
      pack: admin || items.has("pack"),
      base: admin || items.has("base"),
      admin,
      createdAt: time(r.createdAt) ?? 0,
      lastSeen: time(r.lastSeen),
    };
  });
  return { rows: list, total, page: current, pages, now: Date.now() };
}

export type PurchaseRow = {
  id: number;
  item: Item;
  source: string;
  note: string | null;
  createdAt: number;
  revokedAt: number | null;
  revokedBy: string | null;
};

export type UserDetail = {
  id: string;
  name: string;
  email: string | null;
  avatarUrl: string | null;
  telegramId: number | null;
  createdAt: number;
  lastSeen: number | null;
  activeSessions: number;
  providers: { provider: string; accountId: string }[];
  access: AccessInfo;
  purchases: PurchaseRow[];
  promos: { code: string; plan: PlanId; redeemedAt: number }[];
  lessons: { started: number; watched: number };
};

/** One account's card, or null if there's no such account. */
export function userDetail(id: string): UserDetail | null {
  const db = getDb();
  const u = db.prepare('SELECT id, name, email, image, createdAt FROM "user" WHERE id = ?').get(id) as
    | { id: string; name: string; email: string; image: string | null; createdAt: string }
    | undefined;
  if (!u) return null;

  const providers = db.prepare("SELECT providerId AS provider, accountId FROM account WHERE userId = ? ORDER BY createdAt").all(id) as UserDetail["providers"];
  const sessions = db.prepare("SELECT COUNT(*) AS n, MAX(updatedAt) AS last FROM session WHERE userId = ? AND expiresAt > ?").get(id, new Date().toISOString()) as {
    n: number;
    last: string | null;
  };
  const lastAny = db.prepare("SELECT MAX(updatedAt) AS last FROM session WHERE userId = ?").get(id) as { last: string | null };
  const purchases = db
    .prepare(
      `SELECT p.id, p.item, p.source, p.note, p.created_at AS createdAt, p.revoked_at AS revokedAt, r.name AS revokedBy
       FROM purchase p LEFT JOIN "user" r ON r.id = p.revoked_by
       WHERE p.user_id = ? ORDER BY p.created_at DESC, p.id DESC`,
    )
    .all(id) as PurchaseRow[];
  const promos = db
    .prepare(
      `SELECT r.code, c.plan, r.redeemed_at AS redeemedAt FROM plan_code_redemption r JOIN plan_code c ON c.code = r.code
       WHERE r.user_id = ? ORDER BY r.redeemed_at DESC`,
    )
    .all(id) as UserDetail["promos"];
  const lessons = db.prepare("SELECT COUNT(*) AS started, COALESCE(SUM(watched), 0) AS watched FROM tutorial_progress WHERE user_id = ?").get(id) as UserDetail["lessons"];

  return {
    id: u.id,
    name: u.name,
    ...person(u),
    createdAt: time(u.createdAt) ?? 0,
    lastSeen: time(sessions.last ?? lastAny.last),
    activeSessions: sessions.n,
    providers,
    access: getAccess(u.id, u.email),
    purchases,
    promos,
    lessons,
  };
}

/** Whether an account exists (the actions check before granting). */
export function userExists(id: string): boolean {
  return Boolean(getDb().prepare('SELECT 1 FROM "user" WHERE id = ?').get(id));
}
