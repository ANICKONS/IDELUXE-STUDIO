import "server-only";
import { randomInt } from "node:crypto";
import { returningOffer } from "@/content/plans";
import { getDb, transaction } from "@/lib/server/db";

/*
 * Those who bought IDX PACK before the site (table `past_buyer`, by Telegram user id) and their
 * personal discount on the new pack (table `buyer_discount`, one code per person, for good).
 * Telegram doesn't let a bot list a group's members, so nobody is collected in advance: when someone
 * asks the bot for the discount, it checks they're in the buyers' group (`buyer_chat`, the group its
 * owner added it to) and puts them on the list, where they stay even if they leave the group later.
 * Who joins the group after the bot came (`buyer_chat_join`) isn't a past buyer: a leaked invite
 * link must not hand out discounts. The owner adds anyone by hand (/add, or a file of ids).
 * The bot hands out the codes (lib/server/bot.ts); the checkout will take them once payments are on
 * the site.
 */

export type PastBuyer = { id: number; username?: string | null; name?: string | null };

export type Discount = { code: string; percent: number; usedAt: number | null };

/** Telegram user ids are positive integers below 2⁵² (Telegram's own promise). */
export const isTelegramId = (n: unknown): n is number => typeof n === "number" && Number.isSafeInteger(n) && n > 0;

const clip = (s: unknown, max: number) => (typeof s === "string" && s.trim() ? s.trim().slice(0, max) : null);

export function isPastBuyer(telegramId: number): boolean {
  return Boolean(getDb().prepare("SELECT 1 FROM past_buyer WHERE telegram_id = ?").get(telegramId));
}

/**
 * Adds people to the list; those already there get their username and name refreshed, nothing
 * else changes (their code stays). `source`: where they came from (export, manual).
 */
export function addPastBuyers(buyers: PastBuyer[], source: string): { added: number; known: number } {
  const db = getDb();
  return transaction(db, () => {
    const insert = db.prepare("INSERT OR IGNORE INTO past_buyer (telegram_id, username, name, source, added_at) VALUES (?, ?, ?, ?, ?)");
    const refresh = db.prepare("UPDATE past_buyer SET username = COALESCE(?, username), name = COALESCE(?, name) WHERE telegram_id = ?");
    const now = Date.now();
    let added = 0;
    let known = 0;
    for (const b of buyers) {
      if (!isTelegramId(b.id)) continue;
      const username = clip(b.username, 64);
      const name = clip(b.name, 128);
      if (insert.run(b.id, username, name, source, now).changes) added++;
      else {
        refresh.run(username, name, b.id);
        known++;
      }
    }
    return { added, known };
  });
}

/** Takes someone off the list. A code already given stays valid: it was promised. */
export function removePastBuyer(telegramId: number): boolean {
  return getDb().prepare("DELETE FROM past_buyer WHERE telegram_id = ?").run(telegramId).changes > 0;
}

/** No look-alike characters (0/O, 1/I/L): codes are typed by hand. */
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
/** Like PACK50-7KQ4-M2XP: its own prefix, so it's never mistaken for a plan's promo code (IDX-…). */
function discountCode(percent: number): string {
  const part = () => Array.from({ length: 4 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
  return `PACK${percent}-${part()}-${part()}`;
}

/**
 * The person's discount on the new IDX PACK: the same code every time they ask, created on the
 * first ask. Null if they aren't on the list (and have no code from before).
 */
export function discountFor(telegramId: number): Discount | null {
  const db = getDb();
  return transaction(db, (): Discount | null => {
    const read = () =>
      db.prepare("SELECT code, percent, used_at FROM buyer_discount WHERE telegram_id = ?").get(telegramId) as
        | { code: string; percent: number; used_at: number | null }
        | undefined;
    const existing = read();
    if (existing) return { code: existing.code, percent: existing.percent, usedAt: existing.used_at };
    if (!isPastBuyer(telegramId)) return null;

    const percent = returningOffer.packDiscount;
    const insert = db.prepare("INSERT OR IGNORE INTO buyer_discount (telegram_id, code, item, percent, created_at) VALUES (?, ?, 'pack', ?, ?)");
    // 31⁸ combinations: a clash is near impossible, but a clash must never hand out someone else's code
    for (let attempt = 0; attempt < 5; attempt++) {
      if (insert.run(telegramId, discountCode(percent), percent, Date.now()).changes) {
        const row = read()!;
        return { code: row.code, percent: row.percent, usedAt: row.used_at };
      }
    }
    throw new Error("Could not create a unique discount code");
  });
}

export function pastBuyerStats(): { buyers: number; codes: number; used: number } {
  const db = getDb();
  const one = (sql: string) => (db.prepare(sql).get() as { n: number }).n;
  return {
    buyers: one("SELECT COUNT(*) AS n FROM past_buyer"),
    codes: one("SELECT COUNT(*) AS n FROM buyer_discount"),
    used: one("SELECT COUNT(*) AS n FROM buyer_discount WHERE used_at IS NOT NULL"),
  };
}

/** The whole list, for the owner (the bot sends it as a file). */
export function listPastBuyers(): (PastBuyer & { source: string; addedAt: number; code: string | null; usedAt: number | null })[] {
  const rows = getDb()
    .prepare(
      `SELECT b.telegram_id AS id, b.username, b.name, b.source, b.added_at AS addedAt, d.code, d.used_at AS usedAt
       FROM past_buyer b LEFT JOIN buyer_discount d ON d.telegram_id = b.telegram_id ORDER BY b.added_at, b.telegram_id`,
    )
    .all() as (PastBuyer & { source: string; addedAt: number; code: string | null; usedAt: number | null })[];
  return rows;
}

/* ── The buyers' group ── */

export type BuyerChat = { chatId: number; title: string | null; isAdmin: boolean; active: boolean; addedAt: number };

type ChatRow = { chat_id: number; title: string | null; is_admin: number; active: number; added_at: number };
const toChat = (r: ChatRow): BuyerChat => ({ chatId: r.chat_id, title: r.title, isAdmin: r.is_admin === 1, active: r.active === 1, addedAt: r.added_at });

export function getBuyerChat(chatId: number): BuyerChat | null {
  const row = getDb().prepare("SELECT chat_id, title, is_admin, active, added_at FROM buyer_chat WHERE chat_id = ?").get(chatId) as ChatRow | undefined;
  return row ? toChat(row) : null;
}

/** The groups the bot checks people against (it's in them). */
export function activeBuyerChats(): BuyerChat[] {
  const rows = getDb().prepare("SELECT chat_id, title, is_admin, active, added_at FROM buyer_chat WHERE active = 1 ORDER BY added_at").all() as ChatRow[];
  return rows.map(toChat);
}

/** The owner put the bot into a group: from now on it's the buyers' group. Joins are counted from this moment. */
export function addBuyerChat({ chatId, title, isAdmin, addedBy }: { chatId: number; title: string | null; isAdmin: boolean; addedBy: number }): void {
  const now = Date.now();
  getDb()
    .prepare("INSERT OR IGNORE INTO buyer_chat (chat_id, title, is_admin, active, added_by, added_at, updated_at) VALUES (?, ?, ?, 1, ?, ?, ?)")
    .run(chatId, clip(title, 128), isAdmin ? 1 : 0, addedBy, now, now);
}

/** The bot's place in a known group changed: renamed, made admin or not, removed or back. */
export function updateBuyerChat(chatId: number, { title, isAdmin, active }: { title: string | null; isAdmin: boolean; active: boolean }): void {
  getDb()
    .prepare("UPDATE buyer_chat SET title = COALESCE(?, title), is_admin = ?, active = ?, updated_at = ? WHERE chat_id = ?")
    .run(clip(title, 128), isAdmin ? 1 : 0, active ? 1 : 0, Date.now(), chatId);
}

/** A group became a supergroup (Telegram gives it a new id): the record and its joins follow. */
export function moveBuyerChat(fromId: number, toId: number): void {
  const db = getDb();
  transaction(db, () => {
    db.prepare("UPDATE OR IGNORE buyer_chat_join SET chat_id = ? WHERE chat_id = ?").run(toId, fromId);
    db.prepare("DELETE FROM buyer_chat_join WHERE chat_id = ?").run(fromId);
    // The supergroup may already be known (the owner's "added" for it came first): then the old record goes
    const known = db.prepare("SELECT 1 FROM buyer_chat WHERE chat_id = ?").get(toId);
    if (known) db.prepare("DELETE FROM buyer_chat WHERE chat_id = ?").run(fromId);
    else db.prepare("UPDATE buyer_chat SET chat_id = ?, updated_at = ? WHERE chat_id = ?").run(toId, Date.now(), fromId);
  });
}

/** Someone joined the group after the bot came: not a past buyer. */
export function recordJoin(chatId: number, telegramId: number): void {
  getDb().prepare("INSERT OR IGNORE INTO buyer_chat_join (chat_id, telegram_id, joined_at) VALUES (?, ?, ?)").run(chatId, telegramId, Date.now());
}

export function joinedAfterBot(chatId: number, telegramId: number): boolean {
  return Boolean(getDb().prepare("SELECT 1 FROM buyer_chat_join WHERE chat_id = ? AND telegram_id = ?").get(chatId, telegramId));
}

export function lateJoinCount(): number {
  return (getDb().prepare("SELECT COUNT(DISTINCT telegram_id) AS n FROM buyer_chat_join").get() as { n: number }).n;
}
