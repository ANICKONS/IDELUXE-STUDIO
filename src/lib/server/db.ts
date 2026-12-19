import "server-only";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { serverEnv } from "@/config/env.server";

/*
 * The site's database: one SQLite file (DATABASE_PATH) through Node's built-in driver — no server
 * to run, nothing native to compile. Fits one VPS (`next start`): WAL lets readers and a writer
 * work at once. Accounts and sessions are Better Auth's tables ("user", "session", "account",
 * "verification", lib/server/auth.ts); access and promo codes are ours (below).
 * Every query goes through prepared statements with `?` parameters, never string building.
 */

const cache = globalThis as unknown as { __idxDb?: DatabaseSync };

/** Opened lazily on first use (not at import: `next build` must not create the file). */
export function getDb(): DatabaseSync {
  if (cache.__idxDb) return cache.__idxDb;
  const file = resolve(/* turbopackIgnore: true */ process.cwd(), serverEnv.databasePath);
  mkdirSync(dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000; PRAGMA synchronous = NORMAL;");
  // SQLite's own lower() and LIKE fold only Latin letters: ulower() folds Cyrillic too (search in /admin)
  db.function("ulower", { deterministic: true }, (value) => (typeof value === "string" ? value.toLowerCase() : value));
  // Kept across dev hot reloads, so the file isn't opened again on every edit
  cache.__idxDb = db;
  return db;
}

/**
 * Our tables, created if missing (run after Better Auth's migrations: they reference "user").
 *  - purchase: one row per thing an account owns, for good: `pack` (IDX PACK) or `base` (IDX BASE);
 *    IDX FULL is the two rows (lib/server/access.ts → grant).
 *  - plan_code / plan_code_redemption: promo codes that give a plan (pack / base / full), each
 *    account once.
 *  - tutorial_progress: where an account stopped in each lesson (`lesson` = its slug in
 *    content/tutorials.ts), seconds; `watched` once it's seen to the end or marked by hand
 *    (features/learn/progress.server.ts).
 *  - past_buyer / buyer_discount: those who bought IDX PACK before, by Telegram id (confirmed in the
 *    buyers' group when they ask, added by hand in the bot), and the personal discount code the bot
 *    gives each of them (lib/server/past-buyers.ts).
 *  - buyer_chat / buyer_chat_join: the buyers' group(s) the bot was added to by its owner, and who
 *    joined them after that (they don't count as past buyers).
 *  - admin_log: what admins did in /admin (gave or took a plan, created a code…), newest last.
 *  - resource_download: every download of a «Ресурсы» file through the site (/api/resources/download):
 *    who, what (item, build, system), when — for the stats.
 *  - pd_consent: who gave the personal data consent, which version and when (lib/server/consent.ts):
 *    the operator has to be able to show it.
 *  - tutorial / resource / app_meta: the site's content (migrateContentTables below).
 * A purchase taken back in /admin keeps its row: `revoked_at` and `revoked_by` say when and who.
 * Change them only by adding: new tables, new nullable columns.
 *
 * Before one-time plans there were subscriptions: tables `entitlement` (pack / lite / pro periods)
 * and `promo_code` / `promo_redemption`. They are no longer created or read; a database that has
 * them gets their rows copied into `purchase` once (below) and keeps them untouched.
 */
export function migrateAppTables(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS purchase (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
      item TEXT NOT NULL CHECK (item IN ('pack', 'base')),
      source TEXT NOT NULL,
      note TEXT,
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS purchase_user ON purchase (user_id, item);

    CREATE TABLE IF NOT EXISTS plan_code (
      code TEXT PRIMARY KEY,
      plan TEXT NOT NULL CHECK (plan IN ('pack', 'base', 'full')),
      max_uses INTEGER,
      uses INTEGER NOT NULL DEFAULT 0,
      expires_at INTEGER,
      note TEXT,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS plan_code_redemption (
      code TEXT NOT NULL REFERENCES plan_code(code) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
      redeemed_at INTEGER NOT NULL,
      PRIMARY KEY (code, user_id)
    );

    CREATE TABLE IF NOT EXISTS tutorial_progress (
      user_id TEXT NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
      lesson TEXT NOT NULL,
      position REAL NOT NULL DEFAULT 0,
      duration REAL NOT NULL DEFAULT 0,
      watched INTEGER NOT NULL DEFAULT 0 CHECK (watched IN (0, 1)),
      watched_at INTEGER,
      updated_at INTEGER NOT NULL,
      PRIMARY KEY (user_id, lesson)
    );

    CREATE TABLE IF NOT EXISTS past_buyer (
      telegram_id INTEGER PRIMARY KEY,
      username TEXT,
      name TEXT,
      source TEXT NOT NULL,
      added_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS buyer_chat (
      chat_id INTEGER PRIMARY KEY,
      title TEXT,
      is_admin INTEGER NOT NULL DEFAULT 0 CHECK (is_admin IN (0, 1)),
      active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
      added_by INTEGER,
      added_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS buyer_chat_join (
      chat_id INTEGER NOT NULL,
      telegram_id INTEGER NOT NULL,
      joined_at INTEGER NOT NULL,
      PRIMARY KEY (chat_id, telegram_id)
    );

    CREATE TABLE IF NOT EXISTS buyer_discount (
      telegram_id INTEGER PRIMARY KEY,
      code TEXT NOT NULL UNIQUE,
      item TEXT NOT NULL CHECK (item IN ('pack')),
      percent INTEGER NOT NULL,
      created_at INTEGER NOT NULL,
      used_at INTEGER,
      used_by TEXT REFERENCES "user"(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS admin_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      actor_id TEXT,
      actor_name TEXT,
      action TEXT NOT NULL,
      target TEXT,
      details TEXT,
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS admin_log_time ON admin_log (created_at);

    CREATE TABLE IF NOT EXISTS resource_download (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT REFERENCES "user"(id) ON DELETE SET NULL,
      item TEXT NOT NULL,
      build TEXT NOT NULL,
      os TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS resource_download_item ON resource_download (item, created_at);
    CREATE INDEX IF NOT EXISTS resource_download_time ON resource_download (created_at);

    CREATE TABLE IF NOT EXISTS pd_consent (
      user_id TEXT NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
      version TEXT NOT NULL,
      accepted_at INTEGER NOT NULL,
      PRIMARY KEY (user_id, version)
    );
  `);
  addColumn(db, "purchase", "revoked_at", "INTEGER");
  addColumn(db, "purchase", "revoked_by", "TEXT");
  migrateContentTables(db);
  copyLegacyEntitlements(db);
}

/**
 * The site's content, edited in /admin (lib/server/content-store.ts): one row per lesson, per
 * tutorials' section (`tutorial_category`) and per «Ресурсы» item, its fields as JSON in `data`
 * (the shapes are content/tutorials.ts, features/learn/categories.ts and content/resources.ts),
 * `position` — its place in the list. A collection keeps its items inside
 * its own row. `app_meta` remembers one-off steps (the first content copied in). Doesn't touch
 * "user", so the content store can bring it up on its own, before anyone signs in.
 */
export function migrateContentTables(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS tutorial (
      slug TEXT PRIMARY KEY,
      position INTEGER NOT NULL,
      data TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS resource (
      id TEXT PRIMARY KEY,
      section TEXT NOT NULL CHECK (section IN ('program', 'addon')),
      position INTEGER NOT NULL,
      data TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS app_meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS tutorial_category (
      slug TEXT PRIMARY KEY,
      position INTEGER NOT NULL,
      data TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );
  `);
}

/** Adds a nullable column to one of our tables if it isn't there yet (names are ours, never input). */
function addColumn(db: DatabaseSync, table: string, column: string, type: string): void {
  const columns = db.prepare(`PRAGMA table_info("${table}")`).all() as { name: string }[];
  if (!columns.some((c) => c.name === column)) db.exec(`ALTER TABLE "${table}" ADD COLUMN ${column} ${type}`);
}

/**
 * The subscriptions' grants, once: a bought pack stays a pack; a LITE or PRO period that is still
 * running becomes IDX BASE (the subscriptions are gone, what was paid for is kept). Each copied row
 * remembers its source row in `note`, so running this again copies nothing twice.
 */
function copyLegacyEntitlements(db: DatabaseSync): void {
  const legacy = db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'entitlement'").get();
  if (!legacy) return;
  db.prepare(
    `INSERT INTO purchase (user_id, item, source, note, created_at)
     SELECT e.user_id, CASE e.kind WHEN 'pack' THEN 'pack' ELSE 'base' END, 'migrated', 'entitlement:' || e.id, e.created_at
     FROM entitlement e
     WHERE (e.kind = 'pack' OR (e.kind IN ('lite', 'pro') AND e.ends_at > ?))
       AND NOT EXISTS (SELECT 1 FROM purchase p WHERE p.note = 'entitlement:' || e.id)`,
  ).run(Date.now());
}

/** Runs `fn` in one transaction (node:sqlite has no helper): all or nothing. */
export function transaction<T>(db: DatabaseSync, fn: () => T): T {
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = fn();
    db.exec("COMMIT");
    return result;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}
