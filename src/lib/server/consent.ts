import "server-only";
import { CONSENT_VERSION } from "@/config/legal";
import { getDb } from "@/lib/server/db";

/*
 * The personal data consent (content/legal/consent.ts) is given with its own checkbox on the
 * sign-in page. The page can't know the account yet (the provider creates or finds it), so the
 * checkbox leaves a short-lived cookie (CONSENT_COOKIE, set by features/auth/auth-form.tsx) that
 * the provider's callback carries back; when that sign-in creates its session, the consent is
 * recorded for the account: which version and when (lib/server/auth.ts → databaseHooks). The
 * operator must be able to prove the consent was given (152-ФЗ, ч. 3 ст. 9).
 */

/** Records the consent of this version for the account (once per version; a repeat is ignored). */
export function recordConsent(userId: string, version: string): void {
  if (version !== CONSENT_VERSION) return;
  getDb().prepare("INSERT OR IGNORE INTO pd_consent (user_id, version, accepted_at) VALUES (?, ?, ?)").run(userId, version, Date.now());
}
