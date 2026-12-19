import "server-only";
import type { OS } from "@/content/resource-taxonomy";
import type { AddonEntry, BuildEntry, ProgramEntry } from "@/content/resources";
import { getResources } from "@/lib/server/content-store";
import { getDb } from "@/lib/server/db";

/*
 * Downloads go through the site (app/api/resources/download): the page only ever has the site's own
 * link, the server checks the account, writes the download down and only then sends the browser to
 * the file — a presigned storage link that soon expires (lib/server/storage.ts), or the link as it is.
 */

export type DownloadTarget = { entry: ProgramEntry | AddonEntry; build: BuildEntry; url: string };

/** The builds an item downloads as: a program's versions, an add-on's variants, or its one build "main". */
function buildsOf(entry: ProgramEntry | AddonEntry): BuildEntry[] {
  if (entry.kind === "program") return entry.versions;
  return entry.builds ?? [{ id: "main", label: entry.name, downloads: entry.downloads }];
}

/** Every downloadable item by id: programs, add-ons, the add-ons inside collections. */
function* downloadable(): Generator<ProgramEntry | AddonEntry> {
  const { programs, addons } = getResources();
  yield* programs;
  for (const a of addons) {
    if ("items" in a) yield* a.items;
    else yield a;
  }
}

/** What a download link of the page points to, or null (no such item, build or file for this system). */
export function findDownload(itemId: string, buildId: string, os: OS): DownloadTarget | null {
  for (const entry of downloadable()) {
    if (entry.id !== itemId) continue;
    const build = buildsOf(entry).find((b) => b.id === buildId);
    const url = build?.downloads?.[os];
    return build && url ? { entry, build, url } : null;
  }
  return null;
}

export function recordDownload(userId: string, itemId: string, buildId: string, os: OS): void {
  getDb().prepare("INSERT INTO resource_download (user_id, item, build, os, created_at) VALUES (?, ?, ?, ?, ?)").run(userId, itemId, buildId, os, Date.now());
}

/** Downloads per item (all time and the last 30 days), for the panel. */
export function downloadCounts(): Map<string, { total: number; month: number }> {
  const since = Date.now() - 30 * 86_400_000;
  const rows = getDb()
    .prepare("SELECT item, COUNT(*) AS total, SUM(CASE WHEN created_at >= ? THEN 1 ELSE 0 END) AS month FROM resource_download GROUP BY item")
    .all(since) as { item: string; total: number; month: number }[];
  return new Map(rows.map((r) => [r.item, { total: r.total, month: r.month }]));
}
