import "server-only";
import type { PlanId } from "@/content/plans";
import { getDb } from "@/lib/server/db";

/* Promo codes (table `plan_code`, created by lib/server/access.ts → createPromoCode) for /admin. */

export type PromoState = "active" | "expired" | "used_up";

export type PromoRow = {
  code: string;
  plan: PlanId;
  maxUses: number | null;
  uses: number;
  expiresAt: number | null;
  note: string | null;
  createdAt: number;
  state: PromoState;
};

/** The newest codes first (the panel shows the last 300). */
export function listPromoCodes(limit = 300): PromoRow[] {
  const now = Date.now();
  const rows = getDb()
    .prepare("SELECT code, plan, max_uses, uses, expires_at, note, created_at FROM plan_code ORDER BY created_at DESC LIMIT ?")
    .all(limit) as { code: string; plan: PlanId; max_uses: number | null; uses: number; expires_at: number | null; note: string | null; created_at: number }[];
  return rows.map((r) => ({
    code: r.code,
    plan: r.plan,
    maxUses: r.max_uses,
    uses: r.uses,
    expiresAt: r.expires_at,
    note: r.note,
    createdAt: r.created_at,
    state: r.expires_at !== null && r.expires_at <= now ? "expired" : r.max_uses !== null && r.uses >= r.max_uses ? "used_up" : "active",
  }));
}

/** Stops a code working from now on (its expiry becomes now); those who used it keep what it gave. */
export function disablePromoCode(code: string): boolean {
  const now = Date.now();
  return getDb().prepare("UPDATE plan_code SET expires_at = ? WHERE code = ? AND (expires_at IS NULL OR expires_at > ?)").run(now, code, now).changes > 0;
}
