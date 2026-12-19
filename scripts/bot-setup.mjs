// Registers the site's Telegram bot (README → «Бот»): its webhook, commands and description.
// Runs on the server with the site's settings loaded: deploy/release.sh calls it after every
// release, npm run env:push after copying keys. Safe to run again. Without TELEGRAM_BOT_TOKEN it
// does nothing.
import { createHash } from "node:crypto";

const token = process.env.TELEGRAM_BOT_TOKEN ?? "";
const site = (process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/\/$/, "");
if (!token) {
  console.log("Bot: no TELEGRAM_BOT_TOKEN, skipped");
  process.exit(0);
}
if (!site.startsWith("https://")) {
  console.log(`Bot: the site isn't on https (${site || "no NEXT_PUBLIC_SITE_URL"}), Telegram won't call it; skipped`);
  process.exit(0);
}

async function api(method, body) {
  const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15_000),
  });
  const data = await res.json().catch(() => ({}));
  if (!data.ok) throw new Error(`${method}: ${data.description ?? res.status}`);
  return data.result;
}

// The same secret as lib/server/bot.ts → webhookSecret()
const secret = createHash("sha256").update(`ideluxe-telegram-webhook:${token}`).digest("hex");
const admins = (process.env.TELEGRAM_ADMIN_IDS ?? "")
  .split(",")
  .map((s) => Number(s.trim()))
  .filter((n) => Number.isSafeInteger(n) && n > 0);

const everyone = [
  { command: "start", description: "Меню" },
  { command: "promo", description: "Моя скидка на IDX PACK" },
  { command: "id", description: "Мой Telegram ID" },
];
const owner = [
  ...everyone,
  { command: "admin", description: "Управление: покупатели и коды" },
  { command: "add", description: "Добавить покупателей по Telegram ID" },
  { command: "remove", description: "Убрать из списка" },
  { command: "list", description: "Весь список файлом" },
];

const me = await api("getMe", {});
await api("setWebhook", {
  url: `${site}/api/telegram/webhook`,
  secret_token: secret,
  // chat_member: who joins the buyers' group (sent only while the bot is an admin there)
  allowed_updates: ["message", "callback_query", "my_chat_member", "chat_member"],
  max_connections: 10,
});
await api("setMyCommands", { commands: everyone });
for (const id of admins) {
  // An admin who never opened the bot has no chat with it yet: their commands come with the next run
  await api("setMyCommands", { commands: owner, scope: { type: "chat", chat_id: id } }).catch((e) => console.log(`Bot: commands for ${id}: ${e.message}`));
}
await api("setMyDescription", {
  description:
    "IDELUXE — платформа монтажёра: разборы эффектов, ресурсы, IDX PACK и ИИ-ассистент.\n\nЗдесь тарифы и скидка 50% на новый IDX PACK для тех, кто покупал прошлые версии. Нажми «Старт».",
});
await api("setMyShortDescription", { short_description: "Скидка 50% на новый IDX PACK для покупателей прошлых версий" });

const info = await api("getWebhookInfo", {});
console.log(`Bot: @${me.username} → ${info.url}${info.last_error_message ? ` (last error: ${info.last_error_message})` : ""}, admins: ${admins.length}`);
