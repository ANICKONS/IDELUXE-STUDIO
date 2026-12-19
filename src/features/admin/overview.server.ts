import "server-only";
import { getResources, getTutorials } from "@/lib/server/content-store";
import { getDb } from "@/lib/server/db";
import { lateJoinCount, pastBuyerStats } from "@/lib/server/past-buyers";

/** The numbers on the panel's first page. Owners of a part count only what isn't taken back. */
export function overviewStats() {
  const db = getDb();
  const one = (sql: string, ...params: (string | number)[]) => (db.prepare(sql).get(...params) as { n: number }).n;
  const now = Date.now();
  const weekAgo = new Date(now - 7 * 86_400_000).toISOString();
  const { programs, addons } = getResources();
  const items = addons.reduce((n, a) => n + ("items" in a ? a.items.length : 1), 0);
  return {
    users: one('SELECT COUNT(*) AS n FROM "user"'),
    usersWeek: one('SELECT COUNT(*) AS n FROM "user" WHERE createdAt >= ?', weekAgo),
    base: one("SELECT COUNT(DISTINCT user_id) AS n FROM purchase WHERE item = 'base' AND revoked_at IS NULL"),
    pack: one("SELECT COUNT(DISTINCT user_id) AS n FROM purchase WHERE item = 'pack' AND revoked_at IS NULL"),
    promoActive: one("SELECT COUNT(*) AS n FROM plan_code WHERE (expires_at IS NULL OR expires_at > ?) AND (max_uses IS NULL OR uses < max_uses)", now),
    buyers: { ...pastBuyerStats(), lateJoins: lateJoinCount() },
    lessons: getTutorials().length,
    drafts: getTutorials().filter((t) => t.draft).length,
    programs: programs.length,
    addons: items,
  };
}

export type OverviewStats = ReturnType<typeof overviewStats>;
