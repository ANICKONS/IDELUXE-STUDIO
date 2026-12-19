import { NextResponse, type NextRequest } from "next/server";
import type { PlanId } from "@/content/plans";
import { createPromoCode } from "@/lib/server/access";
import { getAuth } from "@/lib/server/auth";
import { internalApiEnabled, isInternalRequest } from "@/lib/server/internal-auth";
import { readJsonBody } from "@/lib/server/request";

const DAY = 24 * 60 * 60 * 1000;
const PLANS = new Set<PlanId>(["pack", "base", "full"]);

/**
 * Creates a promo code that gives a plan for good (giveaways, partners). The account enters it in
 * its profile.
 *   POST /api/internal/promo
 *   Authorization: Bearer <INTERNAL_API_SECRET>
 *   { "plan": "pack" | "base" | "full", "maxUses": 1, "expiresInDays": 90, "note": "..." }
 * `maxUses`: null — any number of accounts (each once). Answers { code }.
 */
export async function POST(request: NextRequest) {
  if (!internalApiEnabled()) return new NextResponse(null, { status: 404 });
  if (!isInternalRequest(request)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const read = await readJsonBody(request, 4 * 1024);
  if (!read.ok) return NextResponse.json({ error: "bad_request" }, { status: 400 });
  const body = read.value as { plan?: unknown; maxUses?: unknown; expiresInDays?: unknown; note?: unknown };

  const plan = body.plan as PlanId;
  const maxUses = body.maxUses === null ? null : body.maxUses === undefined ? 1 : Number(body.maxUses);
  const days = body.expiresInDays === undefined ? null : Number(body.expiresInDays);
  if (!PLANS.has(plan) || (maxUses !== null && (!Number.isInteger(maxUses) || maxUses < 1)) || (days !== null && (!Number.isFinite(days) || days <= 0))) {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }

  await getAuth(); // makes sure the schema exists
  const code = createPromoCode({
    plan,
    maxUses,
    expiresAt: days === null ? null : Date.now() + days * DAY,
    note: typeof body.note === "string" ? body.note.slice(0, 200) : undefined,
  });
  return NextResponse.json({ code });
}
