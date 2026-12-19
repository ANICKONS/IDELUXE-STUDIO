import "server-only";
import type { PlanId } from "@/content/plans";
import { isAdminAccount, type Item } from "@/lib/server/access";
import { getResources, getTutorials } from "@/lib/server/content-store";
import { getDb } from "@/lib/server/db";

/*
 * /admin/stats: what happened over a period — new accounts and who came back, access given (and how),
 * promo codes, lessons watched, «Ресурсы» downloaded — and the same numbers for the period before, to
 * compare. The owner and testers (ADMIN_EMAILS, TELEGRAM_ADMIN_IDS) are left out of everything.
 * Days are Moscow days (UTC+3). Better Auth keeps its dates as ISO strings, our tables — milliseconds.
 * There are no amounts yet: revenue comes with the payments (purchase.source = 'payment').
 */

export const statPeriods = ["7", "30", "90", "all"] as const;
export type StatPeriod = (typeof statPeriods)[number];

const DAY = 86_400_000;
const MSK = 3 * 3_600_000;
const ms = (value: string | null | undefined) => (value ? Date.parse(value) || 0 : 0);

/** A series for a bar chart: one bar per Moscow day (or per month for «всё время»). */
export type Series = { key: string; label: string; value: number }[];

export type StatsReport = ReturnType<typeof statsReport>;

export function statsReport(period: StatPeriod, now = Date.now()) {
  const db = getDb();
  const days = period === "all" ? null : Number(period);
  const since = days ? now - days * DAY : 0;
  const prevSince = days ? since - days * DAY : 0;
  const inPeriod = (t: number) => t >= since;
  const inPrev = (t: number) => days !== null && t >= prevSince && t < since;

  // Accounts, without the admins
  const users = db.prepare('SELECT u.id, u.email, u.createdAt, (SELECT a.providerId FROM account a WHERE a.userId = u.id ORDER BY a.createdAt LIMIT 1) AS provider FROM "user" u').all() as {
    id: string;
    email: string;
    createdAt: string;
    provider: string | null;
  }[];
  const admins = new Set(users.filter((u) => isAdminAccount(u.email)).map((u) => u.id));
  const people = users.filter((u) => !admins.has(u.id)).map((u) => ({ id: u.id, createdAt: ms(u.createdAt), provider: u.provider ?? "—" }));
  const notAdmin = (r: { user_id: string | null }) => !r.user_id || !admins.has(r.user_id);
  const firstAt = people.reduce((m, u) => Math.min(m, u.createdAt || m), now);

  // One bucket per day of the period; «всё время» — per month from the first account
  const buckets = (() => {
    if (days) {
      const today = Math.floor((now + MSK) / DAY);
      return Array.from({ length: days }, (_, i) => {
        const d = today - days + 1 + i;
        const date = new Date(d * DAY);
        return { key: String(d), label: `${String(date.getUTCDate()).padStart(2, "0")}.${String(date.getUTCMonth() + 1).padStart(2, "0")}` };
      });
    }
    const start = new Date(firstAt + MSK);
    const end = new Date(now + MSK);
    const out: { key: string; label: string }[] = [];
    let y = start.getUTCFullYear();
    let m = start.getUTCMonth();
    while (y < end.getUTCFullYear() || (y === end.getUTCFullYear() && m <= end.getUTCMonth())) {
      out.push({ key: `${y}-${m}`, label: `${String(m + 1).padStart(2, "0")}.${String(y).slice(2)}` });
      m++;
      if (m === 12) {
        m = 0;
        y++;
      }
    }
    return out;
  })();
  const bucketOf = (t: number) => {
    const d = new Date(t + MSK);
    return days ? String(Math.floor((t + MSK) / DAY)) : `${d.getUTCFullYear()}-${d.getUTCMonth()}`;
  };
  const series = (times: number[]): Series => {
    const count = new Map<string, number>();
    for (const t of times) if (inPeriod(t)) count.set(bucketOf(t), (count.get(bucketOf(t)) ?? 0) + 1);
    return buckets.map((b) => ({ ...b, value: count.get(b.key) ?? 0 }));
  };
  const pair = (times: number[]) => ({ now: times.filter(inPeriod).length, prev: days ? times.filter(inPrev).length : null });

  /* ── Accounts ── */
  const signups = people.map((u) => u.createdAt);
  const providers = new Map<string, number>();
  for (const u of people) if (inPeriod(u.createdAt)) providers.set(u.provider, (providers.get(u.provider) ?? 0) + 1);
  // Who came back: a session used (refreshed) in the period; a session started — a sign-in
  const sessions = (db.prepare("SELECT userId AS user_id, createdAt, updatedAt FROM session").all() as { user_id: string; createdAt: string; updatedAt: string }[]).filter(notAdmin);
  const activeIn = (from: number, to: number) => new Set(sessions.filter((s) => ms(s.updatedAt) >= from && ms(s.updatedAt) < to).map((s) => s.user_id)).size;

  /* ── Access: rows of `purchase` given in the period, by part and by where they came from ── */
  const purchases = (db.prepare("SELECT user_id, item, source, created_at, revoked_at FROM purchase").all() as { user_id: string; item: Item; source: string; created_at: number; revoked_at: number | null }[]).filter(notAdmin);
  const given = purchases.filter((p) => inPeriod(p.created_at));
  const bySource = new Map<string, { pack: number; base: number }>();
  for (const p of given) {
    const row = bySource.get(p.source) ?? { pack: 0, base: 0 };
    row[p.item]++;
    bySource.set(p.source, row);
  }
  const owners = (item: Item) => new Set(purchases.filter((p) => p.item === item && p.revoked_at === null).map((p) => p.user_id)).size;

  /* ── Promo codes and the past buyers' discount codes ── */
  const redemptions = (db.prepare("SELECT r.user_id, r.code, r.redeemed_at, c.plan, c.uses, c.max_uses FROM plan_code_redemption r JOIN plan_code c ON c.code = r.code").all() as {
    user_id: string;
    code: string;
    redeemed_at: number;
    plan: PlanId;
    uses: number;
    max_uses: number | null;
  }[]).filter(notAdmin);
  const codeUses = new Map<string, { code: string; plan: PlanId; period: number; uses: number; maxUses: number | null }>();
  for (const r of redemptions) {
    if (!inPeriod(r.redeemed_at)) continue;
    const row = codeUses.get(r.code) ?? { code: r.code, plan: r.plan, period: 0, uses: r.uses, maxUses: r.max_uses };
    row.period++;
    codeUses.set(r.code, row);
  }
  const discounts = db.prepare("SELECT created_at, used_at, used_by AS user_id FROM buyer_discount").all() as { created_at: number; used_at: number | null; user_id: string | null }[];

  /* ── Lessons: who watched (progress saved) and who finished, per lesson ── */
  const progress = (db.prepare("SELECT user_id, lesson, position, duration, watched, watched_at, updated_at FROM tutorial_progress").all() as {
    user_id: string;
    lesson: string;
    position: number;
    duration: number;
    watched: number;
    watched_at: number | null;
    updated_at: number;
  }[]).filter(notAdmin);
  const lessons = getTutorials()
    .filter((t) => !t.draft)
    .map((t) => {
      const rows = progress.filter((p) => p.lesson === t.slug);
      const watched = rows.filter((p) => p.watched === 1);
      const depth = rows.length ? rows.reduce((s, p) => s + (p.watched === 1 ? 1 : p.duration > 0 ? Math.min(1, p.position / p.duration) : 0), 0) / rows.length : 0;
      return {
        slug: t.slug,
        title: t.title,
        viewers: rows.length,
        finished: watched.length,
        viewersPeriod: rows.filter((p) => inPeriod(p.updated_at)).length,
        finishedPeriod: watched.filter((p) => p.watched_at !== null && inPeriod(p.watched_at)).length,
        depth,
      };
    })
    .sort((a, b) => b.viewersPeriod - a.viewersPeriod || b.viewers - a.viewers);
  const finishedTimes = progress.filter((p) => p.watched === 1 && p.watched_at !== null).map((p) => p.watched_at as number);

  /* ── Downloads of «Ресурсы» ── */
  const names = new Map<string, string>();
  const { programs, addons } = getResources();
  for (const p of programs) names.set(p.id, p.name);
  for (const a of addons) {
    if ("items" in a) for (const i of a.items) names.set(i.id, `${i.name} · ${a.name}`);
    else names.set(a.id, a.name);
  }
  const downloads = (db.prepare("SELECT user_id, item, os, created_at FROM resource_download").all() as { user_id: string | null; item: string; os: string; created_at: number }[]).filter(notAdmin);
  const dlPeriod = downloads.filter((d) => inPeriod(d.created_at));
  const byItem = new Map<string, { item: string; name: string; count: number; people: Set<string>; win: number; mac: number }>();
  for (const d of dlPeriod) {
    const row = byItem.get(d.item) ?? { item: d.item, name: names.get(d.item) ?? d.item, count: 0, people: new Set<string>(), win: 0, mac: 0 };
    row.count++;
    if (d.user_id) row.people.add(d.user_id);
    if (d.os === "win") row.win++;
    if (d.os === "mac") row.mac++;
    byItem.set(d.item, row);
  }

  return {
    period,
    days,
    now,
    accounts: {
      signups: pair(signups),
      total: people.length,
      active: { now: activeIn(since, now + 1), prev: days ? activeIn(prevSince, since) : null },
      signIns: pair(sessions.map((s) => ms(s.createdAt))),
      providers: [...providers].map(([provider, n]) => ({ provider, n })).sort((a, b) => b.n - a.n),
      series: series(signups),
    },
    access: {
      given: pair(purchases.map((p) => p.created_at)),
      people: new Set(given.map((p) => p.user_id)).size,
      paid: given.filter((p) => p.source === "payment").length,
      revoked: purchases.filter((p) => p.revoked_at !== null && inPeriod(p.revoked_at)).length,
      bySource: [...bySource].map(([source, n]) => ({ source, ...n })).sort((a, b) => b.pack + b.base - (a.pack + a.base)),
      owners: { pack: owners("pack"), base: owners("base") },
      series: series(purchases.map((p) => p.created_at)),
    },
    promo: {
      used: pair(redemptions.map((r) => r.redeemed_at)),
      codes: [...codeUses.values()].sort((a, b) => b.period - a.period).slice(0, 12),
      discounts: {
        issued: pair(discounts.map((d) => d.created_at)),
        used: pair(discounts.filter((d) => d.used_at !== null && notAdmin(d)).map((d) => d.used_at as number)),
      },
    },
    lessons: {
      finished: pair(finishedTimes),
      viewers: pair(progress.map((p) => p.updated_at)),
      list: lessons,
      series: series(finishedTimes),
    },
    downloads: {
      count: pair(downloads.map((d) => d.created_at)),
      people: new Set(dlPeriod.map((d) => d.user_id).filter(Boolean)).size,
      top: [...byItem.values()]
        .sort((a, b) => b.count - a.count)
        .slice(0, 15)
        .map((r) => ({ item: r.item, name: r.name, count: r.count, people: r.people.size, win: r.win, mac: r.mac })),
      series: series(downloads.map((d) => d.created_at)),
    },
  };
}
