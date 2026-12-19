import "server-only";
import { betterAuth } from "better-auth";
import { getMigrations } from "better-auth/db/migration";
import { nextCookies } from "better-auth/next-js";
import { genericOAuth, yandex, type GenericOAuthConfig } from "better-auth/plugins/generic-oauth";
import { env } from "@/config/env";
import { isGoogleConfigured, isTelegramConfigured, isYandexConfigured, serverEnv } from "@/config/env.server";
import { CONSENT_COOKIE } from "@/config/legal";
import { recordConsent } from "@/lib/server/consent";
import { getDb, migrateAppTables } from "@/lib/server/db";
import { telegramEmail } from "@/lib/telegram-account";

/*
 * Accounts: Better Auth on the site's SQLite file. Only through a provider — no e-mail and password,
 * no letters. The first sign-in creates the account. Three ways in, each switched on by its keys
 * (without them the button on /login says that way isn't connected yet):
 *  - Telegram — OpenID Connect from @BotFather (TELEGRAM_CLIENT_ID/SECRET);
 *  - Google — GOOGLE_CLIENT_ID/SECRET;
 *  - Yandex — YANDEX_CLIENT_ID/SECRET (Better Auth's preset).
 * The provider's callback is <site>/api/auth/callback/<telegram|google|yandex>.
 * Sessions live in the database, the browser holds an httpOnly cookie (Secure on https). The auth
 * endpoints are rate-limited per IP (X-Real-IP from nginx).
 *
 * Accounts are joined by e-mail only when the provider vouches for the address (Google does,
 * Telegram gives none): the same person signing in with Google and with Yandex under different
 * addresses gets two accounts.
 */

const DAY = 60 * 60 * 24;

/** The claims of a JWT, unverified (the caller makes sure it was checked); null if it isn't one. */
function jwtClaims(token: string): Record<string, unknown> | null {
  try {
    const claims: unknown = JSON.parse(Buffer.from(token.split(".")[1] ?? "", "base64url").toString("utf8"));
    return claims && typeof claims === "object" && !Array.isArray(claims) ? (claims as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/**
 * Telegram login over OpenID Connect (core.telegram.org/widgets/login): the old iframe widget with
 * an HMAC hash is retired. Client ID and Secret come from @BotFather → Login Widget, where the
 * callback must also be allowed: <site>/api/auth/callback/telegram.
 * Telegram gives no e-mail, so the account gets a technical one on `.invalid` (a domain reserved
 * by RFC 2606): nothing is ever sent there, and the person can be reached in Telegram.
 */
function telegramProvider(): GenericOAuthConfig {
  return {
    providerId: "telegram",
    name: "Telegram",
    discoveryUrl: "https://oauth.telegram.org/.well-known/openid-configuration",
    clientId: serverEnv.telegramClientId,
    clientSecret: serverEnv.telegramClientSecret,
    // `phone` is not asked for: a phone number would be personal data we have no use for
    scopes: ["openid", "profile"],
    // Identity comes from the id_token claims, so its signature must be verifiable
    requireIdTokenVerification: true,
    /*
     * Telegram has no userinfo endpoint: everything is in the id_token. Better Auth's own reader
     * takes the token's claims only when they include an e-mail (Telegram gives none), then looks
     * for a userinfo endpoint and fails ("Unable to get user info"). So the claims are read here;
     * Better Auth has already checked the token (signature against Telegram's keys, issuer,
     * audience, nonce) before calling this.
     */
    getUserInfo: async (tokens) => {
      const claims = tokens.idToken ? jwtClaims(tokens.idToken) : null;
      if (!claims || (claims.id == null && claims.sub == null)) return null;
      return { ...claims, emailVerified: true };
    },
    /*
     * The account key is the Telegram user id (claim `id`), not the internal `sub`: the bot knows
     * exactly this number, so it can grant access with it (api/internal/grant). Must never change
     * afterwards — it is what links purchases to the account.
     */
    accountSubject: ({ profile }) => String(profile.id ?? profile.sub),
    mapProfileToUser: (profile) => {
      const id = String(profile.id ?? profile.sub);
      const username = typeof profile.preferred_username === "string" ? profile.preferred_username : "";
      return {
        name: profile.name || username || `Монтажёр ${id.slice(-4)}`,
        image: typeof profile.picture === "string" ? profile.picture : undefined,
        email: telegramEmail(id),
        // There is nothing to confirm: Telegram itself vouches for the account
        emailVerified: true,
      };
    },
  };
}

/** The providers that go through the generic OAuth plugin, the ones with keys set. */
function genericProviders(): GenericOAuthConfig[] {
  return [
    ...(isTelegramConfigured() ? [telegramProvider()] : []),
    ...(isYandexConfigured() ? [yandex({ clientId: serverEnv.yandexClientId, clientSecret: serverEnv.yandexClientSecret })] : []),
  ];
}

function createAuth() {
  return betterAuth({
    appName: "IDELUXE",
    baseURL: env.siteUrl,
    secret: serverEnv.authSecret || undefined,
    database: getDb(),
    // Only providers: no password form, nothing to sign up with or reset by e-mail
    emailAndPassword: { enabled: false },
    socialProviders: isGoogleConfigured()
      ? { google: { clientId: serverEnv.googleClientId, clientSecret: serverEnv.googleClientSecret, prompt: "select_account" } }
      : {},
    session: {
      expiresIn: 30 * DAY,
      // The expiry slides forward once a day while the account is in use
      updateAge: DAY,
    },
    rateLimit: {
      // In development too: the limits are part of what's being tested
      enabled: true,
      window: 60,
      max: 60,
      customRules: {
        // Starting a sign-in: a few per minute is plenty for a person
        "/sign-in/social": { window: 60, max: 10 },
      },
    },
    trustedOrigins: [env.siteUrl],
    databaseHooks: {
      session: {
        create: {
          // A sign-in with the consent checkbox ticked: record the consent for the account (lib/server/consent.ts)
          // Never in the way of the sign-in itself: a failure here is only logged
          after: async (session, ctx) => {
            try {
              const version = typeof ctx?.getCookie === "function" ? ctx.getCookie(CONSENT_COOKIE) : null;
              if (version) recordConsent(session.userId, version);
            } catch (error) {
              console.error("[auth] consent not recorded", error);
            }
          },
        },
      },
    },
    advanced: {
      // nginx sets X-Real-IP to the real client; X-Forwarded-For can be forged by the client
      ipAddress: { ipAddressHeaders: ["x-real-ip"] },
    },
    plugins: [
      // Telegram and Yandex are registered as ordinary social providers: authClient.signIn.social("telegram" | "yandex")
      ...(genericProviders().length ? [genericOAuth({ config: genericProviders() })] : []),
      // Must stay last: lets server actions set the session cookie
      nextCookies(),
    ],
  });
}

export type Auth = ReturnType<typeof createAuth>;

let ready: Promise<Auth> | undefined;

/**
 * The auth instance, with the database schema brought up to date on first use (Better Auth's tables,
 * then ours). Lazy, so `next build` neither opens the database nor needs the secret.
 */
export function getAuth(): Promise<Auth> {
  ready ??= (async () => {
    if (process.env.NODE_ENV === "production" && serverEnv.authSecret.length < 32) {
      throw new Error("BETTER_AUTH_SECRET must be set (32+ characters) in production");
    }
    const auth = createAuth();
    const { runMigrations } = await getMigrations(auth.options);
    await runMigrations();
    migrateAppTables(getDb());
    return auth;
  })().catch((error) => {
    // Let the next request try again instead of failing forever
    ready = undefined;
    throw error;
  });
  return ready;
}
