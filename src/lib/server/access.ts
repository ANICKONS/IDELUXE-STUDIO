import "server-only";
import { randomInt } from "node:crypto";
import { serverEnv } from "@/config/env.server";
import type { PlanId } from "@/content/plans";
import { getDb, transaction } from "@/lib/server/db";
import { telegramIdFromEmail } from "@/lib/telegram-account";
import type { AccessInfo } from "@/types/session";

/*
 * Access of an account: what it bought or was given (table `purchase`), and promo codes that give
 * a plan. Everything is bought once and kept for good. Only the server reads and writes them; the
 * rules of what opens what are in lib/access-rules.ts.
 */

export type Item = "pack" | "base";

/** What each plan puts on the account: IDX FULL is both. */
const planItems: Record<PlanId, Item[]> = { pack: ["pack"], base: ["base"], full: ["pack", "base"] };

/** What the account owns now: its purchases, minus those taken back in /admin (`revoked_at`). */
function ownedItems(userId: string): Set<Item> {
  const rows = getDb().prepare("SELECT DISTINCT item FROM purchase WHERE user_id = ? AND revoked_at IS NULL").all(userId) as { item: Item }[];
  return new Set(rows.map((r) => r.item));
}

/** Access of an account when only its id is known (the bot's grants): reads the e-mail itself. */
export function getAccessFor(userId: string): AccessInfo {
  return findAccess(userId) ?? getAccess(userId, "");
}

/** Access of an existing account by its id; null — there is no such account (a deleted one). */
export function findAccess(userId: string): AccessInfo | null {
  const row = getDb().prepare('SELECT email FROM "user" WHERE id = ?').get(userId) as { email: string } | undefined;
  return row ? getAccess(userId, row.email) : null;
}

/** The owner and testers: by e-mail (ADMIN_EMAILS), or by Telegram id for a Telegram sign-in (TELEGRAM_ADMIN_IDS, the bot's admins). */
export function isAdminAccount(email: string): boolean {
  if (serverEnv.adminEmails.includes(email.toLowerCase())) return true;
  const telegramId = telegramIdFromEmail(email);
  return telegramId !== null && serverEnv.telegramAdminIds.includes(telegramId);
}

export function getAccess(userId: string, email: string): AccessInfo {
  const admin = isAdminAccount(email);
  const owned = ownedItems(userId);
  return { pack: admin || owned.has("pack"), base: admin || owned.has("base"), admin };
}

function addItems(userId: string, plan: PlanId, source: string, note?: string): Item[] {
  const owned = ownedItems(userId);
  const missing = planItems[plan].filter((item) => !owned.has(item));
  const insert = getDb().prepare("INSERT INTO purchase (user_id, item, source, note, created_at) VALUES (?, ?, ?, ?, ?)");
  const now = Date.now();
  for (const item of missing) insert.run(userId, item, source, note ?? null, now);
  return missing;
}

/**
 * Gives an account a plan: PACK, BASE, or FULL (both). What the account already owns isn't added
 * twice; answers with what was added. `source` says where it came from (bot, promo, admin).
 */
export function grant(userId: string, plan: PlanId, { source, note }: { source: string; note?: string }): Item[] {
  const db = getDb();
  return transaction(db, () => addItems(userId, plan, source, note));
}

/**
 * Takes a part back from an account (/admin: a refund, a mistake). The rows stay, marked with when
 * and by whom, so the history shows it; granting it again adds a new row.
 */
export function revoke(userId: string, item: Item, { by }: { by: string }): boolean {
  return (
    getDb()
      .prepare("UPDATE purchase SET revoked_at = ?, revoked_by = ? WHERE user_id = ? AND item = ? AND revoked_at IS NULL")
      .run(Date.now(), by, userId, item).changes > 0
  );
}

/** Account id by e-mail (Better Auth keeps e-mails lowercase). */
export function findUserIdByEmail(email: string): string | null {
  const row = getDb().prepare('SELECT id FROM "user" WHERE email = ?').get(email.trim().toLowerCase()) as { id: string } | undefined;
  return row?.id ?? null;
}

/**
 * Account id by Telegram user id — the number the bot sees in a chat. Accounts created through
 * Telegram login store it as the account key (lib/server/auth.ts → accountSubject), so a purchase
 * in the bot needs no e-mail at all.
 */
export function findUserIdByTelegram(telegramId: string): string | null {
  const row = getDb()
    .prepare("SELECT userId AS id FROM account WHERE providerId = 'telegram' AND accountId = ?")
    .get(telegramId.trim()) as { id: string } | undefined;
  return row?.id ?? null;
}

/* ── Promo codes: each gives a plan, for good ── */

/** No look-alike characters (0/O, 1/I/L): codes are typed by hand. */
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

export function normalizeCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/\s+/g, "");
}

/** A fresh code like IDX-7KQ4-M2XP: 31⁸ combinations, so callers only retry on the rare clash. */
function randomCode(): string {
  const part = () => Array.from({ length: 4 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
  return `IDX-${part()}-${part()}`;
}

/** Creates a code like IDX-7KQ4-M2XP that gives `plan`. `maxUses` null — any number of accounts (each once). */
export function createPromoCode({
  plan,
  maxUses = 1,
  expiresAt = null,
  note,
}: {
  plan: PlanId;
  maxUses?: number | null;
  expiresAt?: number | null;
  note?: string;
}): string {
  const insert = getDb().prepare("INSERT OR IGNORE INTO plan_code (code, plan, max_uses, expires_at, note, created_at) VALUES (?, ?, ?, ?, ?, ?)");
  // 31⁸ combinations: a clash is near impossible, but a clash must never reuse someone's code
  for (let attempt = 0; attempt < 5; attempt++) {
    const code = randomCode();
    if (insert.run(code, plan, maxUses, expiresAt, note ?? null, Date.now()).changes) return code;
  }
  throw new Error("Could not create a unique promo code");
}

export type RedeemResult = { ok: true; plan: PlanId } | { ok: false; reason: "invalid" | "expired" | "used_up" | "already" | "owned" };

export function redeemPromoCode(userId: string, raw: string): RedeemResult {
  const code = normalizeCode(raw);
  if (!/^[A-Z0-9-]{4,32}$/.test(code)) return { ok: false, reason: "invalid" };
  const db = getDb();
  return transaction(db, (): RedeemResult => {
    const promo = db.prepare("SELECT plan, max_uses, uses, expires_at FROM plan_code WHERE code = ?").get(code) as
      | { plan: PlanId; max_uses: number | null; uses: number; expires_at: number | null }
      | undefined;
    if (!promo) return { ok: false, reason: "invalid" };
    if (promo.expires_at !== null && promo.expires_at <= Date.now()) return { ok: false, reason: "expired" };
    if (db.prepare("SELECT 1 FROM plan_code_redemption WHERE code = ? AND user_id = ?").get(code, userId)) return { ok: false, reason: "already" };
    if (promo.max_uses !== null && promo.uses >= promo.max_uses) return { ok: false, reason: "used_up" };
    // Everything it gives is already on the account: keep the use for someone else
    const owned = ownedItems(userId);
    if (planItems[promo.plan].every((item) => owned.has(item))) return { ok: false, reason: "owned" };
    db.prepare("INSERT INTO plan_code_redemption (code, user_id, redeemed_at) VALUES (?, ?, ?)").run(code, userId, Date.now());
    db.prepare("UPDATE plan_code SET uses = uses + 1 WHERE code = ?").run(code);
    // Joins this transaction (nested BEGIN isn't allowed)
    addItems(userId, promo.plan, "promo", code);
    return { ok: true, plan: promo.plan };
  });
}
