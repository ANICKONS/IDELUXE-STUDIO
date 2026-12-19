import "server-only";
import type { AddonEntry, CollectionEntry, ProgramEntry } from "@/content/resources";
import { seedAddons, seedPrograms } from "@/content/seed/resources";
import { seedCategories } from "@/content/seed/tutorial-categories";
import { seedTutorials } from "@/content/seed/tutorials";
import { withDemoVideo, type TutorialEntry } from "@/content/tutorials";
import type { TutorialCategory } from "@/features/learn/categories";
import { getDb, migrateContentTables, transaction } from "@/lib/server/db";

/*
 * The site's content in the database: the lessons (table `tutorial`), their sections
 * (`tutorial_category`) and the «Ресурсы» catalog (table `resource`), each row's fields as JSON in
 * the shapes of content/tutorials.ts, features/learn/categories.ts and content/resources.ts
 * (lib/server/db.ts → migrateContentTables).
 *
 * Every page that shows them reads them, so they're kept in memory: one copy per process, built on
 * the first read and dropped by every write (writes go only through this file). The copy lives on
 * globalThis, like the database connection: Next may bundle this module into several routes, and
 * they must all see the same content.
 *
 * The first start copies the seed in once (content/seed/*, the lessons and items the site started
 * with) and remembers it in `app_meta`: after that the database is the only source, and deleting
 * every lesson doesn't bring the seed back.
 */

export type ResourceCatalog = { programs: ProgramEntry[]; addons: (AddonEntry | CollectionEntry)[] };

type Cache = { rawTutorials?: TutorialEntry[]; tutorials?: TutorialEntry[]; categories?: TutorialCategory[]; resources?: ResourceCatalog };

const shared = globalThis as unknown as { __idxContent?: Cache; __idxContentReady?: boolean };

const SEEDED = { tutorials: "seeded:tutorials", categories: "seeded:categories", resources: "seeded:resources" } as const;

/** The database with the content tables up and the seed in (checked once per process). */
function contentDb() {
  const db = getDb();
  if (!shared.__idxContentReady) {
    migrateContentTables(db);
    seed(db);
    shared.__idxContentReady = true;
  }
  return db;
}

function seed(db: ReturnType<typeof getDb>): void {
  const done = (key: string) => Boolean(db.prepare("SELECT 1 FROM app_meta WHERE key = ?").get(key));
  if (done(SEEDED.tutorials) && done(SEEDED.categories) && done(SEEDED.resources)) return;
  transaction(db, () => {
    const now = Date.now();
    const mark = (key: string) => db.prepare("INSERT OR REPLACE INTO app_meta (key, value) VALUES (?, ?)").run(key, String(now));
    if (!done(SEEDED.tutorials)) {
      const insert = db.prepare("INSERT OR IGNORE INTO tutorial (slug, position, data, created_at, updated_at) VALUES (?, ?, ?, ?, ?)");
      seedTutorials.forEach((t, i) => insert.run(t.slug, i, JSON.stringify(t), now, now));
      mark(SEEDED.tutorials);
    }
    // The sections were in the code until they became editable: a database from then gets them once
    if (!done(SEEDED.categories)) {
      const insert = db.prepare("INSERT OR IGNORE INTO tutorial_category (slug, position, data, created_at, updated_at) VALUES (?, ?, ?, ?, ?)");
      seedCategories.forEach(({ slug, ...fields }, i) => insert.run(slug, i, JSON.stringify(fields), now, now));
      mark(SEEDED.categories);
    }
    if (!done(SEEDED.resources)) {
      const insert = db.prepare("INSERT OR IGNORE INTO resource (id, section, position, data, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)");
      seedPrograms.forEach((p, i) => insert.run(p.id, "program", i, JSON.stringify(p), now, now));
      seedAddons.forEach((a, i) => insert.run(a.id, "addon", i, JSON.stringify(a), now, now));
      mark(SEEDED.resources);
    }
  });
}

function cache(): Cache {
  return (shared.__idxContent ??= {});
}

/** Every lesson as it is stored (drafts too, no demo stand-in): what the lesson editor in /admin edits. */
export function getRawTutorials(): TutorialEntry[] {
  const c = cache();
  c.rawTutorials ??= (contentDb().prepare("SELECT slug, data FROM tutorial ORDER BY position, slug").all() as { slug: string; data: string }[]).map((row) => ({
    ...(JSON.parse(row.data) as TutorialEntry),
    slug: row.slug,
  }));
  return c.rawTutorials;
}

/**
 * Every lesson in its order, drafts too (the pages decide who sees them: features/learn/catalog.server.ts).
 * The same array until the lessons change, so whatever is derived from it can be kept per array. A
 * lesson without a video of its own gets the demo stand-in (content/tutorials.ts → withDemoVideo)
 * until the real lessons are in.
 */
export function getTutorials(): TutorialEntry[] {
  const c = cache();
  c.tutorials ??= getRawTutorials().map(withDemoVideo);
  return c.tutorials;
}

/** The lessons changed: the next read builds them again. */
function dropTutorials(): void {
  const c = cache();
  c.rawTutorials = undefined;
  c.tutorials = undefined;
}

/**
 * Saves a lesson: a new one goes to the end of the list. `previousSlug` — the lesson had another
 * address: it keeps its place, and everyone's progress on it moves to the new address (the
 * progress table is keyed by the slug). The caller has checked the entry (features/admin/lessons.server.ts).
 */
export function saveTutorial(entry: TutorialEntry, previousSlug?: string): void {
  const db = contentDb();
  const { slug, ...fields } = entry;
  const data = JSON.stringify(fields);
  transaction(db, () => {
    const now = Date.now();
    const from = previousSlug ?? slug;
    const existing = db.prepare("SELECT position, created_at FROM tutorial WHERE slug = ?").get(from) as { position: number; created_at: number } | undefined;
    if (!existing) {
      const { next } = db.prepare("SELECT COALESCE(MAX(position) + 1, 0) AS next FROM tutorial").get() as { next: number };
      db.prepare("INSERT INTO tutorial (slug, position, data, created_at, updated_at) VALUES (?, ?, ?, ?, ?)").run(slug, next, data, now, now);
    } else if (from === slug) {
      db.prepare("UPDATE tutorial SET data = ?, updated_at = ? WHERE slug = ?").run(data, now, slug);
    } else {
      db.prepare("DELETE FROM tutorial WHERE slug = ?").run(from);
      db.prepare("INSERT INTO tutorial (slug, position, data, created_at, updated_at) VALUES (?, ?, ?, ?, ?)").run(slug, existing.position, data, existing.created_at, now);
      // Rows left at the new address by a deleted lesson give way to the real ones
      db.prepare("DELETE FROM tutorial_progress WHERE lesson = ?").run(slug);
      db.prepare("UPDATE tutorial_progress SET lesson = ? WHERE lesson = ?").run(slug, from);
    }
  });
  dropTutorials();
}

/** Deletes a lesson. Its viewers' progress stays in the database (it counts nowhere without the lesson). */
export function deleteTutorial(slug: string): boolean {
  const removed = contentDb().prepare("DELETE FROM tutorial WHERE slug = ?").run(slug).changes > 0;
  dropTutorials();
  return removed;
}

/** Swaps two lessons' places in the list (the editor moves a lesson past its neighbour in the section). */
export function swapTutorials(a: string, b: string): boolean {
  const db = contentDb();
  const ok = transaction(db, () => {
    const pos = (slug: string) => (db.prepare("SELECT position FROM tutorial WHERE slug = ?").get(slug) as { position: number } | undefined)?.position;
    const pa = pos(a);
    const pb = pos(b);
    if (pa === undefined || pb === undefined) return false;
    db.prepare("UPDATE tutorial SET position = ? WHERE slug = ?").run(pb, a);
    db.prepare("UPDATE tutorial SET position = ? WHERE slug = ?").run(pa, b);
    return true;
  });
  dropTutorials();
  return ok;
}

/* ── The tutorials' sections (features/admin/categories.server.ts checks every entry before it gets here) ── */

/** Every section in its order (the sidebar's order on /learn). */
export function getCategories(): TutorialCategory[] {
  const c = cache();
  c.categories ??= (contentDb().prepare("SELECT slug, data FROM tutorial_category ORDER BY position, slug").all() as { slug: string; data: string }[]).map((row) => ({
    ...(JSON.parse(row.data) as Omit<TutorialCategory, "slug">),
    slug: row.slug,
  }));
  return c.categories;
}

/** Saves a section: a new one goes to the end of the list, an existing one keeps its place (its slug never changes). */
export function saveCategory(entry: TutorialCategory): void {
  const db = contentDb();
  const { slug, ...fields } = entry;
  const data = JSON.stringify(fields);
  transaction(db, () => {
    const now = Date.now();
    const updated = db.prepare("UPDATE tutorial_category SET data = ?, updated_at = ? WHERE slug = ?").run(data, now, slug).changes;
    if (!updated) {
      const { next } = db.prepare("SELECT COALESCE(MAX(position) + 1, 0) AS next FROM tutorial_category").get() as { next: number };
      db.prepare("INSERT INTO tutorial_category (slug, position, data, created_at, updated_at) VALUES (?, ?, ?, ?, ?)").run(slug, next, data, now, now);
    }
  });
  cache().categories = undefined;
}

/**
 * Deletes a section, only an empty one: `in-use` with the number of lessons (drafts too) still in it,
 * so no lesson is ever left without a section.
 */
export function deleteCategory(slug: string): { ok: true } | { ok: false; reason: "missing" } | { ok: false; reason: "in-use"; lessons: number } {
  const lessons = getRawTutorials().filter((t) => t.section === slug).length;
  if (lessons) return { ok: false, reason: "in-use", lessons };
  const removed = contentDb().prepare("DELETE FROM tutorial_category WHERE slug = ?").run(slug).changes > 0;
  cache().categories = undefined;
  return removed ? { ok: true } : { ok: false, reason: "missing" };
}

/** Moves a section one place up (−1) or down (+1) in the list. */
export function moveCategory(slug: string, step: -1 | 1): boolean {
  const db = contentDb();
  const moved = transaction(db, () => {
    const rows = db.prepare("SELECT slug, position FROM tutorial_category ORDER BY position, slug").all() as { slug: string; position: number }[];
    const i = rows.findIndex((r) => r.slug === slug);
    const other = rows[i + step];
    if (i < 0 || !other) return false;
    // Positions may repeat (equal ones sort by slug): renumber the list, then swap the two
    rows.forEach((r, k) => db.prepare("UPDATE tutorial_category SET position = ? WHERE slug = ?").run(k, r.slug));
    db.prepare("UPDATE tutorial_category SET position = ? WHERE slug = ?").run(i + step, slug);
    db.prepare("UPDATE tutorial_category SET position = ? WHERE slug = ?").run(i, other.slug);
    return true;
  });
  cache().categories = undefined;
  return moved;
}

/** The «Ресурсы» catalog: the programs, then the plugins and extensions (collections with their items), each in its order. */
export function getResources(): ResourceCatalog {
  const c = cache();
  if (!c.resources) {
    const rows = contentDb().prepare("SELECT id, section, data FROM resource ORDER BY position, id").all() as { id: string; section: "program" | "addon"; data: string }[];
    const programs: ProgramEntry[] = [];
    const addons: (AddonEntry | CollectionEntry)[] = [];
    for (const row of rows) {
      const entry = { ...JSON.parse(row.data), id: row.id };
      if (row.section === "program") programs.push(entry as ProgramEntry);
      else addons.push(entry as AddonEntry | CollectionEntry);
    }
    c.resources = { programs, addons };
  }
  return c.resources;
}

/* ── Writing «Ресурсы» (features/admin/resources.server.ts checks every entry before it gets here) ── */

export type ResourceEntry = ProgramEntry | AddonEntry | CollectionEntry;

type Row = { id: string; section: "program" | "addon"; position: number; data: string };

const sectionOf = (e: ResourceEntry): Row["section"] => (e.kind === "program" ? "program" : "addon");

/** Where an id lives now: its own row, or an item inside a collection's row. */
function locate(db: ReturnType<typeof getDb>, id: string): { row: Row; parent: string | null } | null {
  const own = db.prepare("SELECT id, section, position, data FROM resource WHERE id = ?").get(id) as Row | undefined;
  if (own) return { row: own, parent: null };
  const rows = db.prepare("SELECT id, section, position, data FROM resource WHERE section = 'addon'").all() as Row[];
  for (const row of rows) {
    const data = JSON.parse(row.data) as Partial<CollectionEntry>;
    if (data.items?.some((i) => i.id === id)) return { row, parent: row.id };
  }
  return null;
}

/** A lesson pointing to an item by its old id points to the new one («Что понадобится»). */
function renameInLessons(db: ReturnType<typeof getDb>, from: string, to: string): void {
  const rows = db.prepare("SELECT slug, data FROM tutorial").all() as { slug: string; data: string }[];
  const update = db.prepare("UPDATE tutorial SET data = ?, updated_at = ? WHERE slug = ?");
  for (const row of rows) {
    const data = JSON.parse(row.data) as TutorialEntry;
    if (!data.resources?.includes(from)) continue;
    update.run(JSON.stringify({ ...data, resources: data.resources.map((r) => (r === from ? to : r)) }), Date.now(), row.slug);
  }
}

/**
 * Saves an item. `parent` — the collection it goes into (an add-on only), null — on its own in the
 * list. `previousId` — the item being edited: it may get a new id (lessons pointing to it follow)
 * and move into or out of a collection; on the same place it keeps its place in the list. A new
 * item goes to the end of its list. A collection keeps its items whatever its own form sends.
 */
export function saveResource(entry: ResourceEntry, { previousId, parent }: { previousId?: string; parent: string | null }): void {
  const db = contentDb();
  transaction(db, () => {
    const now = Date.now();
    const old = previousId ? locate(db, previousId) : null;
    let keepPosition: number | null = null;
    let keepIndex: number | null = null;

    if (old && old.parent === null) {
      // A collection's own row: its items stay with it
      if ("items" in entry) {
        const before = JSON.parse(old.row.data) as Partial<CollectionEntry>;
        entry = { ...entry, items: before.items ?? [] };
      }
      keepPosition = old.row.position;
      db.prepare("DELETE FROM resource WHERE id = ?").run(old.row.id);
    } else if (old && old.parent !== null) {
      const data = JSON.parse(old.row.data) as CollectionEntry;
      const index = data.items.findIndex((i) => i.id === previousId);
      if (old.parent === parent) keepIndex = index;
      data.items.splice(index, 1);
      db.prepare("UPDATE resource SET data = ?, updated_at = ? WHERE id = ?").run(JSON.stringify(data), now, old.row.id);
    }

    if (parent) {
      const host = db.prepare("SELECT data FROM resource WHERE id = ?").get(parent) as { data: string } | undefined;
      if (!host) throw new Error(`No collection «${parent}»`);
      const data = JSON.parse(host.data) as CollectionEntry;
      const item = entry as AddonEntry;
      if (keepIndex !== null) data.items.splice(keepIndex, 0, item);
      else data.items.push(item);
      db.prepare("UPDATE resource SET data = ?, updated_at = ? WHERE id = ?").run(JSON.stringify(data), now, parent);
    } else {
      const { id, ...fields } = entry;
      const position = keepPosition ?? (db.prepare("SELECT COALESCE(MAX(position) + 1, 0) AS next FROM resource").get() as { next: number }).next;
      db.prepare("INSERT INTO resource (id, section, position, data, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)").run(id, sectionOf(entry), position, JSON.stringify(fields), now, now);
    }

    if (previousId && previousId !== entry.id) renameInLessons(db, previousId, entry.id);
  });
  dropResources();
  dropTutorials();
}

/** Deletes an item; a collection goes with all its items. */
export function deleteResource(id: string): boolean {
  const db = contentDb();
  const removed = transaction(db, () => {
    const found = locate(db, id);
    if (!found) return false;
    if (found.parent === null) {
      db.prepare("DELETE FROM resource WHERE id = ?").run(id);
    } else {
      const data = JSON.parse(found.row.data) as CollectionEntry;
      data.items = data.items.filter((i) => i.id !== id);
      db.prepare("UPDATE resource SET data = ?, updated_at = ? WHERE id = ?").run(JSON.stringify(data), Date.now(), found.row.id);
    }
    return true;
  });
  dropResources();
  return removed;
}

/**
 * Moves an item one place up (−1) or down (+1) among its neighbours: the programs; the plugins or
 * the extensions on their own (the hub shows each kind apart); the items of its collection.
 */
export function moveResource(id: string, step: -1 | 1): boolean {
  const db = contentDb();
  const moved = transaction(db, () => {
    const found = locate(db, id);
    if (!found) return false;
    if (found.parent !== null) {
      const data = JSON.parse(found.row.data) as CollectionEntry;
      const i = data.items.findIndex((x) => x.id === id);
      const j = i + step;
      if (j < 0 || j >= data.items.length) return false;
      [data.items[i], data.items[j]] = [data.items[j], data.items[i]];
      db.prepare("UPDATE resource SET data = ?, updated_at = ? WHERE id = ?").run(JSON.stringify(data), Date.now(), found.row.id);
      return true;
    }
    const kind = (JSON.parse(found.row.data) as { kind: string }).kind;
    const rows = (db.prepare("SELECT id, position, data FROM resource WHERE section = ? ORDER BY position, id").all(found.row.section) as Row[]).filter(
      (r) => (JSON.parse(r.data) as { kind: string }).kind === kind,
    );
    const i = rows.findIndex((r) => r.id === id);
    const other = rows[i + step];
    if (!other) return false;
    db.prepare("UPDATE resource SET position = ? WHERE id = ?").run(other.position, id);
    db.prepare("UPDATE resource SET position = ? WHERE id = ?").run(rows[i].position, other.id);
    return true;
  });
  dropResources();
  return moved;
}

function dropResources(): void {
  cache().resources = undefined;
}
