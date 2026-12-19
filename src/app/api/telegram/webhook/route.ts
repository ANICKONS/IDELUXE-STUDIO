import type { NextRequest } from "next/server";
import { handleUpdate, isBotConfigured, isTelegramWebhook, type Update } from "@/lib/server/bot";
import { getAuth } from "@/lib/server/auth";

/** Updates are small; anything bigger isn't from Telegram. */
const MAX_BODY = 256 * 1024;

/**
 * Telegram → the site's bot (lib/server/bot.ts). Only requests carrying the webhook's secret are
 * taken (set by scripts/bot-setup.mjs); without a bot token the address doesn't exist. Answers 200
 * even when handling failed: Telegram would otherwise resend the same update again and again.
 */
export async function POST(request: NextRequest) {
  if (!isBotConfigured()) return new Response(null, { status: 404 });
  if (!isTelegramWebhook(request)) return new Response(null, { status: 401 });
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BODY) return new Response(null, { status: 413 });

  let update: Update;
  try {
    update = (await request.json()) as Update;
  } catch {
    return new Response(null, { status: 400 });
  }

  try {
    // The site's tables are brought up to date with the auth's (lib/server/db.ts)
    await getAuth();
    await handleUpdate(update);
  } catch (error) {
    console.error("Telegram update failed:", error instanceof Error ? error.message : error);
  }
  return Response.json({ ok: true });
}
