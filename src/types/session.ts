/**
 * Signed-in user as the UI needs it (header, profile, home). Shared by the server (lib/server/session.ts)
 * and the browser (lib/viewer.ts → /api/me).
 */
export type SessionUser = {
  id: string;
  name: string;
  email: string;
  avatarUrl: string | null;
  /** Signed in through Telegram: its user id (the account's e-mail is then a technical one, not shown). */
  telegramId: number | null;
};

/**
 * What the account has bought (content/plans.ts explains the plans). Everything is bought once and
 * kept for good; IDX FULL = both.
 */
export type AccessInfo = {
  /** Owns IDX PACK (on its own or within IDX FULL): the materials. */
  pack: boolean;
  /** Owns IDX BASE (on its own or within IDX FULL): the tutorials, «Ресурсы», the AI assistant. */
  base: boolean;
  /** Owner / testers (ADMIN_EMAILS, or TELEGRAM_ADMIN_IDS for a Telegram sign-in): everything is open. */
  admin: boolean;
};

export type Viewer = { user: SessionUser; access: AccessInfo };
