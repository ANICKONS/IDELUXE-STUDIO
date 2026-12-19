import "server-only";

const int = (value: string | undefined, fallback: number) => {
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : fallback;
};

/** Server-only secrets. The `server-only` import makes the build fail if a client component imports this file. */
export const serverEnv = {
  aiApiKey: process.env.AI_API_KEY ?? "",
  aiBaseUrl: (process.env.AI_BASE_URL || "https://api.deepseek.com").replace(/\/$/, ""),
  aiModel: process.env.AI_MODEL || "deepseek-flash",
  aiExtraBody: process.env.AI_EXTRA_BODY ?? "",
  /** Messages per day from one IP (several accounts behind one address; the per-account limit is below). */
  chatDailyLimit: int(process.env.CHAT_DAILY_LIMIT, 300) || 300,
  /** Messages per day for the whole site: a ceiling on the API bill whatever the IPs. */
  chatGlobalDailyLimit: int(process.env.CHAT_GLOBAL_DAILY_LIMIT, 1500) || 1500,
  /** Reverse proxies in front of the app that append to X-Forwarded-For (lib/server/client-ip.ts). */
  trustedProxyHops: int(process.env.TRUSTED_PROXY_HOPS, 1),
  /** Assistant messages per day for one account (on top of the IP and site-wide limits). */
  chatUserDailyLimit: int(process.env.CHAT_USER_DAILY_LIMIT, 100) || 100,

  /* ── Accounts (lib/server/auth.ts) ── */
  /** Signs sessions and cookies. Required in production: `openssl rand -base64 32`. */
  authSecret: process.env.BETTER_AUTH_SECRET ?? "",
  /** SQLite file with accounts and access, relative to the project root. Keep it out of git and back it up. */
  databasePath: process.env.DATABASE_PATH || "data/ideluxe.sqlite",
  googleClientId: process.env.GOOGLE_CLIENT_ID ?? "",
  googleClientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "",
  /** Telegram login: Client ID and Secret from @BotFather → Login Widget (OpenID Connect). */
  telegramClientId: process.env.TELEGRAM_CLIENT_ID ?? "",
  telegramClientSecret: process.env.TELEGRAM_CLIENT_SECRET ?? "",
  /** Yandex login: an app in oauth.yandex.ru (ClientID and Client secret). */
  yandexClientId: process.env.YANDEX_CLIENT_ID ?? "",
  yandexClientSecret: process.env.YANDEX_CLIENT_SECRET ?? "",
  /** Accounts with full access (the owner, testers), comma-separated emails. */
  adminEmails: (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean),
  /** Bearer token for /api/internal/* (the Telegram bot grants access with it). Empty → those endpoints are off. */
  internalApiSecret: process.env.INTERNAL_API_SECRET ?? "",

  /* ── The Telegram bot (lib/server/bot, README → «Бот»): its webhook is /api/telegram/webhook ── */
  /** The site's bot: its Login Widget is the Telegram sign-in, the bot itself gives past buyers their discount. */
  telegramBotToken: process.env.TELEGRAM_BOT_TOKEN ?? "",
  /** Telegram user ids that run the bot (connect the buyers' group, /admin, /add, /remove); the site is fully open to them too. */
  telegramAdminIds: (process.env.TELEGRAM_ADMIN_IDS ?? "")
    .split(",")
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isSafeInteger(n) && n > 0),
  /* ── Kinescope DRM (lib/server/kinescope.ts): Kinescope signs in to /api/kinescope/drm with these ── */
  kinescopeDrmUser: process.env.KINESCOPE_DRM_USER ?? "",
  kinescopeDrmPassword: process.env.KINESCOPE_DRM_PASSWORD ?? "",
  /** Kinescope API (Настройки → API-токены): the lesson editor in /admin reads a video's length and poster with it. */
  kinescopeApiToken: process.env.KINESCOPE_API_TOKEN ?? "",
  /* ── Object storage for «Ресурсы» files (lib/server/storage.ts): S3-compatible, presigned links ── */
  /** e.g. https://storage.yandexcloud.net */
  storageEndpoint: process.env.STORAGE_ENDPOINT ?? "",
  /** e.g. ru-central1 */
  storageRegion: process.env.STORAGE_REGION ?? "",
  storageAccessKey: process.env.STORAGE_ACCESS_KEY ?? "",
  storageSecretKey: process.env.STORAGE_SECRET_KEY ?? "",
};

export const isAiConfigured = () => Boolean(serverEnv.aiApiKey);
export const isGoogleConfigured = () => Boolean(serverEnv.googleClientId && serverEnv.googleClientSecret);
export const isTelegramConfigured = () => Boolean(serverEnv.telegramClientId && serverEnv.telegramClientSecret);
export const isYandexConfigured = () => Boolean(serverEnv.yandexClientId && serverEnv.yandexClientSecret);
