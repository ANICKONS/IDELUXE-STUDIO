/**
 * Telegram gives no e-mail, so an account created through the Telegram sign-in gets a technical one,
 * tg-<Telegram user id>@telegram.invalid (lib/server/auth.ts): `.invalid` is a domain reserved by
 * RFC 2606, nothing is ever sent there. The id in it is the one the bot sees.
 */
export const telegramEmail = (telegramId: number | string) => `tg-${telegramId}@telegram.invalid`;

/** The Telegram user id of a Telegram account's technical e-mail; null for a real address. */
export function telegramIdFromEmail(email: string): number | null {
  const match = /^tg-(\d{1,16})@telegram\.invalid$/i.exec(email.trim());
  const id = match ? Number(match[1]) : NaN;
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}
