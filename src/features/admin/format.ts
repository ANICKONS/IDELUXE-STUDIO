/*
 * How the panel writes dates and labels. Dates are in Moscow time (UTC+3, no daylight saving), like
 * the rest of the site, whatever the server's own zone.
 */

const MSK = 3 * 3_600_000;
const pad = (n: number) => String(n).padStart(2, "0");

/** 1765540620000 → "12.12.2025". */
export function formatDate(ms: number): string {
  const d = new Date(ms + MSK);
  return `${pad(d.getUTCDate())}.${pad(d.getUTCMonth() + 1)}.${d.getUTCFullYear()}`;
}

/** 1765540620000 → "12.12.2025, 14:57". */
export function formatDateTime(ms: number): string {
  const d = new Date(ms + MSK);
  return `${formatDate(ms)}, ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
}

/** "только что", "5 мин назад", "3 ч назад", "2 дн. назад", then the date. */
export function formatAgo(ms: number, now = Date.now()): string {
  const minutes = Math.floor((now - ms) / 60_000);
  if (minutes < 1) return "только что";
  if (minutes < 60) return `${minutes} мин назад`;
  if (minutes < 24 * 60) return `${Math.floor(minutes / 60)} ч назад`;
  if (minutes < 7 * 24 * 60) return `${Math.floor(minutes / (24 * 60))} дн. назад`;
  return formatDate(ms);
}

export const itemLabel: Record<string, string> = { pack: "IDX PACK", base: "IDX BASE" };

export const planLabel: Record<string, string> = { pack: "IDX PACK", base: "IDX BASE", full: "IDX FULL" };

/** Where a purchase came from (`purchase.source`). */
export function sourceLabel(source: string): string {
  return ({ admin: "админка", bot: "бот", promo: "промокод", migrated: "перенос подписки", payment: "оплата", internal: "выдача по API" } as Record<string, string>)[source] ?? source;
}

/** A sign-in method (`account.providerId`). */
export function providerLabel(provider: string): string {
  return ({ telegram: "Telegram", google: "Google", yandex: "Яндекс", credential: "Пароль (старый вход)" } as Record<string, string>)[provider] ?? provider;
}
