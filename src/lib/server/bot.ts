import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import { env } from "@/config/env";
import { serverEnv } from "@/config/env.server";
import { site } from "@/config/site";
import { packStats } from "@/content/pack";
import { fullSaving, plans, returningOffer, returningPackPrice } from "@/content/plans";
import { formatNumber, formatRub } from "@/lib/format";
import {
  activeBuyerChats,
  addBuyerChat,
  addPastBuyers,
  discountFor,
  getBuyerChat,
  isPastBuyer,
  isTelegramId,
  joinedAfterBot,
  lateJoinCount,
  listPastBuyers,
  moveBuyerChat,
  pastBuyerStats,
  recordJoin,
  removePastBuyer,
  updateBuyerChat,
  type PastBuyer,
} from "@/lib/server/past-buyers";

/*
 * The site's Telegram bot (README → «Бот»): the same bot whose Login Widget is the Telegram sign-in.
 * Telegram sends it updates at /api/telegram/webhook (registered by scripts/bot-setup.mjs).
 *
 * In private chats, one menu message: the banner (public/bot/banner.jpg) with a caption and buttons.
 * The buttons swap the caption and the buttons in place (editMessageCaption), so the chat doesn't
 * fill up: Главная → 🎁 Скидка для своих · 💎 Тарифы · ✨ О платформе · links to the site and to
 * IDELUXE · ⚙️ Управление (admins only, TELEGRAM_ADMIN_IDS).
 *
 * The discount for past buyers of IDX PACK (lib/server/past-buyers.ts): the owner adds the bot to
 * the buyers' group and makes it an admin. Telegram doesn't let a bot list members, so it checks the
 * person who asks: in the group (and not joined after the bot came) → on the list for good → their
 * personal code, with a button that copies it. From the admin panel the bot can post an invitation
 * into the group. /start opens the menu (/start returning, from the site and that post, opens
 * straight on the discount), /promo the discount, /id the person's Telegram id.
 * Admins: /admin, /add <id…>, /remove <id>, /list (the list as a file), and a JSON file of ids sent
 * to the bot adds everyone in it. In groups the bot says nothing; a group it's added to by anyone
 * but an admin doesn't count.
 */

/** Payments aren't on the site yet: the code is given now and taken at checkout later. Flip once they are. */
const PAYMENTS_LIVE = false;

/**
 * The site isn't public yet: its buttons stay in the menu but only say «пока недоступно», and no
 * message shows its address. Flip once the site may be shown.
 */
const SITE_OPEN = false;

/** The menu's picture; bump ?v= after re-rendering it (Telegram caches by address). */
const BANNER_URL = `${env.siteUrl}/bot/banner.jpg?v=2`;

/** Straight to the discount, from the site and from the post in the group. */
const DISCOUNT_LINK = `${site.telegram.bot.url}?start=returning`;

/** Biggest buyers' file the bot takes, bytes (thousands of ids are far smaller). */
const MAX_FILE = 2 * 1024 * 1024;

export const isBotConfigured = () => Boolean(serverEnv.telegramBotToken);

/**
 * The secret Telegram sends back with every update (X-Telegram-Bot-Api-Secret-Token), derived from
 * the bot's token, so there's no second secret to keep. scripts/bot-setup.mjs derives the same.
 */
function webhookSecret(): string {
  return createHash("sha256").update(`ideluxe-telegram-webhook:${serverEnv.telegramBotToken}`).digest("hex");
}

export function isTelegramWebhook(request: Request): boolean {
  if (!isBotConfigured()) return false;
  const digest = (s: string) => createHash("sha256").update(s).digest();
  const sent = request.headers.get("x-telegram-bot-api-secret-token") ?? "";
  return sent.length > 0 && timingSafeEqual(digest(sent), digest(webhookSecret()));
}

/* ── What Telegram sends (only the fields used here) ── */

type User = { id: number; is_bot?: boolean; first_name?: string; last_name?: string; username?: string };
type Chat = { id: number; type: string; title?: string };
type Document = { file_id: string; file_size?: number };
type Message = {
  message_id: number;
  from?: User;
  chat: Chat;
  text?: string;
  document?: Document;
  photo?: { file_id: string }[];
  migrate_to_chat_id?: number;
};
type CallbackQuery = { id: string; from: User; data?: string; message?: Message };
type ChatMember = { status: "creator" | "administrator" | "member" | "restricted" | "left" | "kicked"; user: User; is_member?: boolean };
type ChatMemberUpdated = { chat: Chat; from: User; old_chat_member: ChatMember; new_chat_member: ChatMember };
export type Update = {
  update_id: number;
  message?: Message;
  callback_query?: CallbackQuery;
  my_chat_member?: ChatMemberUpdated;
  chat_member?: ChatMemberUpdated;
};

const isMember = (m: ChatMember) => m.status === "creator" || m.status === "administrator" || m.status === "member" || (m.status === "restricted" && m.is_member === true);
const isGroup = (chat: Chat) => chat.type === "group" || chat.type === "supergroup";

/* ── Bot API ── */

class TelegramError extends Error {}

async function api<T = unknown>(method: string, body: Record<string, unknown> | FormData): Promise<T> {
  const res = await fetch(`https://api.telegram.org/bot${serverEnv.telegramBotToken}/${method}`, {
    method: "POST",
    ...(body instanceof FormData ? { body } : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
    signal: AbortSignal.timeout(15_000),
  });
  const data = (await res.json().catch(() => ({}))) as { ok?: boolean; result?: T; description?: string };
  if (!data.ok) throw new TelegramError(`Telegram ${method}: ${data.description ?? res.status}`);
  return data.result as T;
}

/* ── Buttons ── */

/** The menu's screens and actions; a button's callback data is one of them (1–64 bytes, so short). */
const SCREENS = ["home", "discount", "plans", "about", "admin", "list", "post", "soon"] as const;
type Screen = (typeof SCREENS)[number];
const isScreen = (s: unknown): s is Screen => SCREENS.includes(s as Screen);

type Button = { text: string; style?: "primary" | "success" | "danger" } & ({ callback_data: Screen } | { url: string } | { copy_text: { text: string } });

const to = (text: string, screen: Screen, style?: Button["style"]): Button => ({ text, callback_data: screen, ...(style ? { style } : {}) });
const link = (text: string, url: string, style?: Button["style"]): Button => ({ text, url, ...(style ? { style } : {}) });

/** A button to the site; while it's closed (SITE_OPEN), one that only says it isn't available yet. */
const siteLink = (text: string, path = "", style?: Button["style"]): Button =>
  SITE_OPEN ? link(`${text} ↗`, `${env.siteUrl}${path}`, style) : to(text, "soon", style);

const back = to("← Назад", "home");
const writeOwner = link("💬 Написать IDELUXE", site.telegram.personal.url);

/* ── Who is a past buyer ── */

const escape = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const formatDate = (ms: number) => new Date(ms).toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Moscow" });
const isAdmin = (user: User) => serverEnv.telegramAdminIds.includes(user.id);
const stat = (i: number) => `${formatNumber(packStats[i].value)}${packStats[i].suffix}`;
const fullName = (u: User) => [u.first_name, u.last_name].filter(Boolean).join(" ") || null;

/**
 * On the list already, or in a buyers' group now (and was there before the bot came) — then put on
 * the list for good. A group the bot can't see into (not an admin, gone) simply doesn't confirm.
 */
async function confirmBuyer(user: User): Promise<boolean> {
  if (isPastBuyer(user.id)) return true;
  for (const chat of activeBuyerChats()) {
    if (joinedAfterBot(chat.chatId, user.id)) continue;
    const member = await api<ChatMember>("getChatMember", { chat_id: chat.chatId, user_id: user.id }).catch(() => null);
    if (member && isMember(member)) {
      addPastBuyers([{ id: user.id, username: user.username ?? null, name: fullName(user) }], "group");
      return true;
    }
  }
  return false;
}

/* ── Screens ── */

type View = { caption: string; buttons: Button[][] };

function home(user: User): View {
  const hello = user.first_name ? `Привет, ${escape(user.first_name)}!` : "Привет!";
  const lines = [`<b>${hello}</b>`, "", "<b>IDELUXE</b> — платформа монтажёра: разборы эффектов, ресурсы, IDX PACK и ИИ-ассистент в одном месте."];
  if (isPastBuyer(user.id)) lines.push("", `🎁 Для тебя есть скидка −${returningOffer.packDiscount}% на новый IDX PACK.`);
  lines.push("", "Выбери, что посмотреть 👇");
  return {
    caption: lines.join("\n"),
    buttons: [
      [to("🎁 Скидка для своих", "discount", "success")],
      [to("💎 Тарифы", "plans"), to("✨ О платформе", "about")],
      [siteLink("🌐 Открыть сайт", "", "primary")],
      [writeOwner],
      ...(isAdmin(user) ? [[to("⚙️ Управление", "admin")]] : []),
    ],
  };
}

async function discount(user: User): Promise<View> {
  const d = (await confirmBuyer(user)) ? discountFor(user.id) : null;
  const title = "<b>🎁 Скидка для своих</b>";
  if (!d) {
    return {
      caption: [
        title,
        "",
        `Тем, кто покупал прошлые версии IDX PACK, я даю −${returningOffer.packDiscount}% на новый пак. Проверяю это по группе покупателей, и тебя в ней нет.`,
        "",
        `Покупал пак? Напиши IDELUXE: проверим и добавим вручную. Пригодится твой ID: <code>${user.id}</code>`,
      ].join("\n"),
      buttons: [[writeOwner], [back]],
    };
  }
  if (d.usedAt) {
    return {
      caption: [title, "", `Твой промокод <code>${d.code}</code> уже использован ${formatDate(d.usedAt)}.`, "", "Если это был не ты, напиши IDELUXE."].join("\n"),
      buttons: [[writeOwner], [back]],
    };
  }
  return {
    caption: [
      `<b>🎁 Твоя скидка −${d.percent}%</b>`,
      "",
      "Ты покупал IDX PACK раньше — спасибо, что ты с нами.",
      "",
      `Промокод: <code>${d.code}</code>`,
      `Новый IDX PACK: <s>${formatRub(plans.pack.priceRub)}</s> → <b>${formatRub(returningPackPrice())}</b>`,
      "",
      "Код личный и срабатывает один раз.",
      PAYMENTS_LIVE ? "Введи его при оплате на сайте." : "Оплата на сайте откроется совсем скоро: тогда введи код при покупке. Он сохранён, я покажу его снова в любой момент.",
    ].join("\n"),
    buttons: [[{ text: "📋 Скопировать промокод", copy_text: { text: d.code }, style: "success" }], [to("💎 Тарифы", "plans"), back]],
  };
}

function plansView(): View {
  const { pack, base, full } = plans;
  return {
    caption: [
      "<b>💎 Тарифы</b>",
      "Каждый — разовый платёж, без подписки. Остаётся навсегда.",
      "",
      `<b>${pack.title}</b> · ${formatRub(pack.priceRub)}`,
      `${pack.tagline}: ${stat(0)} футажей, ${stat(1)} пресетов, ${stat(2)} текстур, ${stat(3)} звуков.`,
      "",
      `<b>${base.title}</b> · ${formatRub(base.priceRub)}`,
      "Все туториалы, раздел «Ресурсы» и ИИ-ассистент по монтажу 24/7.",
      "",
      `<b>${full.title}</b> · ${formatRub(full.priceRub)}${full.separateRub ? ` <s>${formatRub(full.separateRub)}</s>` : ""}`,
      `PACK и BASE одним платежом, выгода ${formatRub(fullSaving())}.`,
      ...(PAYMENTS_LIVE ? [] : ["", "Оплата на сайте откроется совсем скоро."]),
    ].join("\n"),
    buttons: [[siteLink("Выбрать на сайте", "/pricing", "primary")], [back]],
  };
}

function about(): View {
  return {
    caption: [
      "<b>✨ О платформе</b>",
      "",
      "IDELUXE — монтажёр и моушн-дизайнер: клипы, реклама и контент для артистов, брендов и блогеров. На сайте собрано всё, чем он пользуется сам:",
      "",
      "• <b>Туториалы</b> — разборы эффектов в After Effects, Premiere Pro и Vegas Pro",
      "• <b>Ресурсы</b> — программы, плагины и расширения с инструкциями по установке",
      `• <b>IDX PACK</b> — ${stat(0)} футажей, ${stat(1)} пресетов, ${stat(2)} текстур и ${stat(3)} звуков`,
      "• <b>ИИ-ассистент</b> — подскажет эффект, настройки экспорта или горячую клавишу",
    ].join("\n"),
    buttons: [[siteLink("🎓 Туториалы", "/learn"), siteLink("🧰 Ресурсы", "/resources")], [back]],
  };
}

async function admin(): Promise<View> {
  const s = pastBuyerStats();
  const chats = activeBuyerChats();
  const groupLines = chats.length
    ? await Promise.all(
        chats.map(async (c) => {
          const count = await api<number>("getChatMemberCount", { chat_id: c.chatId }).catch(() => null);
          const name = `«${escape(c.title ?? "группа")}»${count ? ` · ${count} участн.` : ""}`;
          return c.isAdmin ? `✅ ${name}: проверяю участников` : `⚠️ ${name}: сделай меня администратором, иначе я не вижу участников`;
        }),
      )
    : ["⚠️ Не подключена. Добавь меня в группу покупателей и сделай администратором (права можно не давать)."];
  const late = lateJoinCount();
  return {
    caption: [
      "<b>⚙️ Управление</b>",
      "",
      "<b>Группа покупателей</b>",
      ...groupLines,
      "",
      `Забрали скидку: <b>${s.buyers}</b> · кодов выдано: <b>${s.codes}</b> · использовано: <b>${s.used}</b>`,
      ...(late ? [`Вступили после меня (без скидки): ${late}`] : []),
      "",
      "Добавить вручную: <code>/add 123 456</code>",
      "Убрать: <code>/remove 123</code> (выданный код останется рабочим)",
      "Или пришли файл .json со списком Telegram ID.",
    ].join("\n"),
    buttons: [
      ...(chats.some((c) => c.isAdmin) ? [[to("📣 Пост со скидкой в группу", "post", "success")]] : []),
      [to("🔄 Обновить", "admin"), to("📄 Список файлом", "list")],
      [back],
    ],
  };
}

async function render(screen: Screen, user: User): Promise<View> {
  switch (screen) {
    case "discount":
      return discount(user);
    case "plans":
      return plansView();
    case "about":
      return about();
    case "admin":
      return isAdmin(user) ? admin() : home(user);
    default:
      return home(user);
  }
}

/* ── Showing the menu ── */

/** Telegram's id of the uploaded banner, after the first send: no fetch of the picture each time. */
let bannerFileId: string | undefined;

/** A new message with the banner, the caption and the buttons (plain text if the picture fails). */
async function sendCard(chatId: number, view: View) {
  const common = { chat_id: chatId, parse_mode: "HTML", reply_markup: { inline_keyboard: view.buttons } };
  try {
    const sent = await api<Message>("sendPhoto", { ...common, photo: bannerFileId ?? BANNER_URL, caption: view.caption });
    bannerFileId ??= sent.photo?.at(-1)?.file_id;
  } catch (error) {
    if (!(error instanceof TelegramError)) throw error;
    // The address can't be reached (a local run, the site down): the same screen without the picture
    await api("sendMessage", { ...common, text: view.caption, link_preview_options: { is_disabled: true } });
  }
}

/** The menu message the button was pressed in, turned into another screen; a new one if it can't be edited. */
async function showIn(message: Message, view: View) {
  const target = { chat_id: message.chat.id, message_id: message.message_id, parse_mode: "HTML", reply_markup: { inline_keyboard: view.buttons } };
  try {
    if (message.photo) await api("editMessageCaption", { ...target, caption: view.caption });
    else await api("editMessageText", { ...target, text: view.caption, link_preview_options: { is_disabled: true } });
  } catch (error) {
    if (!(error instanceof TelegramError)) throw error;
    // Pressing the same button twice: nothing changed, nothing to do
    if (/not modified/i.test(error.message)) return;
    await sendCard(message.chat.id, view);
  }
}

/** A short answer without the menu (command results, notices). */
function say(chatId: number, text: string, buttons?: Button[][]) {
  return api("sendMessage", {
    chat_id: chatId,
    text,
    parse_mode: "HTML",
    link_preview_options: { is_disabled: true },
    ...(buttons ? { reply_markup: { inline_keyboard: buttons } } : {}),
  });
}

const toAdmin = [[to("⚙️ Управление", "admin")]];

/** To whoever did it if they run the bot, else to every admin; one who never opened the bot gets nothing. */
async function tellAdmins(text: string, who?: User) {
  const ids = who && isAdmin(who) ? [who.id] : serverEnv.telegramAdminIds;
  await Promise.all(ids.map((id) => say(id, text, toAdmin).catch(() => null)));
}

/* ── The buyers' group ── */

/** The bot's own place in a chat changed: added, made admin or not, removed. */
async function onMyChatMember(u: ChatMemberUpdated) {
  if (!isGroup(u.chat)) return;
  const inside = isMember(u.new_chat_member);
  const asAdmin = u.new_chat_member.status === "administrator";
  const title = u.chat.title ?? null;
  const name = `«${escape(title ?? "группа")}»`;
  const known = getBuyerChat(u.chat.id);

  if (!known) {
    if (!inside) return;
    // Only the owner decides which group counts: in anyone else's group the bot is just silent (it
    // doesn't leave: a group turning into a supergroup also comes as "added", by whoever did it)
    if (!isAdmin(u.from)) return;
    addBuyerChat({ chatId: u.chat.id, title, isAdmin: asAdmin, addedBy: u.from.id });
    await tellAdmins(
      asAdmin
        ? `✅ Я в группе ${name} и администратор. Теперь проверяю по ней покупателей: каждый, кто в ней состоит, получит скидку в меню. Кто вступит после этой минуты — нет.`
        : `👋 Я в группе ${name}. Сделай меня администратором (права можно все выключить): без этого Telegram не даёт мне проверять участников.`,
      u.from,
    );
    return;
  }

  updateBuyerChat(u.chat.id, { title, isAdmin: asAdmin, active: inside });
  if (!inside) await tellAdmins(`Меня убрали из группы ${name}: по ней скидку больше не проверяю. Те, кто уже забрал её, остались в списке.`);
  else if (asAdmin && !known.isAdmin) await tellAdmins(`✅ Теперь я администратор в группе ${name} и проверяю по ней покупателей.`, u.from);
  else if (!asAdmin && known.isAdmin) await tellAdmins(`⚠️ В группе ${name} меня сняли с администраторов: участников проверять не могу. Верни права администратора.`);
}

/** Someone's place in a buyers' group changed: who joins after the bot came isn't a past buyer. */
function onChatMember(u: ChatMemberUpdated) {
  const chat = getBuyerChat(u.chat.id);
  if (!chat?.active || u.new_chat_member.user.is_bot) return;
  if (!isMember(u.old_chat_member) && isMember(u.new_chat_member)) recordJoin(u.chat.id, u.new_chat_member.user.id);
}

/** The invitation in the buyers' group: the banner and a button straight to the discount. */
async function postToGroups(): Promise<string[]> {
  const posted: string[] = [];
  for (const chat of activeBuyerChats().filter((c) => c.isAdmin)) {
    await sendCard(chat.chatId, {
      caption: [
        `<b>🎁 Скидка −${returningOffer.packDiscount}% на новый IDX PACK</b>`,
        "",
        "Для всех, кто покупал прошлые версии пака, — спасибо, что вы с нами.",
        `Новый IDX PACK: <s>${formatRub(plans.pack.priceRub)}</s> → <b>${formatRub(returningPackPrice())}</b>`,
        "",
        "Нажми кнопку ниже: бот проверит, что ты в этой группе, и пришлёт личный промокод.",
      ].join("\n"),
      buttons: [[link("🎁 Забрать скидку", DISCOUNT_LINK, "success")]],
    });
    posted.push(chat.title ?? "группа");
  }
  return posted;
}

/* ── Admin: the list ── */

/** Telegram ids in a command's text: "/add 123, 456" → [123, 456]. */
const idsIn = (text: string) => [...text.matchAll(/\d{1,16}/g)].map((m) => Number(m[0])).filter(isTelegramId);

/** A file of ids: an array of ids, or of { id, username, name }, or { buyers: [...] } around it. */
function parseBuyers(raw: unknown): PastBuyer[] | null {
  const list = Array.isArray(raw)
    ? raw
    : raw && typeof raw === "object" && Array.isArray((raw as { buyers?: unknown }).buyers)
      ? (raw as { buyers: unknown[] }).buyers
      : null;
  if (!list) return null;
  return list.flatMap((item): PastBuyer[] => {
    if (isTelegramId(item)) return [{ id: item }];
    if (item && typeof item === "object") {
      const { id, username, name } = item as Record<string, unknown>;
      const n = typeof id === "string" && /^\d+$/.test(id) ? Number(id) : id;
      if (isTelegramId(n)) return [{ id: n, username: typeof username === "string" ? username : null, name: typeof name === "string" ? name : null }];
    }
    return [];
  });
}

async function importFile(chatId: number, doc: Document) {
  if ((doc.file_size ?? 0) > MAX_FILE) return say(chatId, "Файл слишком большой: нужен список до 2 МБ.");
  const file = await api<{ file_path?: string }>("getFile", { file_id: doc.file_id });
  if (!file.file_path) return say(chatId, "Не получилось скачать файл, пришли его ещё раз.");
  const res = await fetch(`https://api.telegram.org/file/bot${serverEnv.telegramBotToken}/${file.file_path}`, { signal: AbortSignal.timeout(30_000) });
  let buyers: PastBuyer[] | null = null;
  try {
    buyers = parseBuyers(JSON.parse(await res.text()));
  } catch {
    buyers = null;
  }
  if (!buyers) return say(chatId, "Это не список: нужен файл .json с массивом Telegram ID.");
  const { added, known } = addPastBuyers(buyers, "file");
  return say(chatId, `✅ Готово. Добавлено: <b>${added}</b>, уже были в списке: ${known}. Всего: ${pastBuyerStats().buyers}.`, toAdmin);
}

async function sendList(chatId: number) {
  const list = listPastBuyers();
  if (!list.length) return say(chatId, "Список пока пуст: в него попадают те, кто забрал скидку, и добавленные через /add.");
  const form = new FormData();
  form.append("chat_id", String(chatId));
  form.append("caption", `Покупатели прошлых версий: ${list.length}`);
  form.append("document", new Blob([JSON.stringify({ buyers: list }, null, 2)], { type: "application/json" }), "past-buyers.json");
  return api("sendDocument", form);
}

/** An admin's text command; false if it isn't one. */
async function adminCommand(chatId: number, command: string, text: string): Promise<boolean> {
  switch (command) {
    case "/admin":
    case "/stats":
      await sendCard(chatId, await admin());
      return true;
    case "/add": {
      const ids = idsIn(text);
      if (!ids.length) {
        await say(chatId, "Напиши ID через пробел: <code>/add 123456789 987654321</code>\nСвой ID человек узнает у бота по /id.");
        return true;
      }
      const { added, known } = addPastBuyers(ids.map((id) => ({ id })), "manual");
      await say(chatId, `✅ Добавлено: <b>${added}</b>${known ? `, уже были: ${known}` : ""}. Теперь им доступна скидка в меню.`, toAdmin);
      return true;
    }
    case "/remove": {
      const ids = idsIn(text);
      if (!ids.length) {
        await say(chatId, "Напиши ID: <code>/remove 123456789</code>");
        return true;
      }
      const removed = ids.filter(removePastBuyer).length;
      await say(chatId, `Убрано из списка: <b>${removed}</b> из ${ids.length}. Если человек всё ещё в группе покупателей, бот снова подтвердит его, когда он попросит скидку.`, toAdmin);
      return true;
    }
    case "/list":
      await sendList(chatId);
      return true;
    default:
      return false;
  }
}

/* ── Updates ── */

async function onMessage(message: Message, user: User) {
  const chatId = message.chat.id;
  if (message.document) {
    if (isAdmin(user)) await importFile(chatId, message.document);
    else await sendCard(chatId, home(user));
    return;
  }

  const text = (message.text ?? "").trim();
  // "/start returning", "/add@ideluxe_bot 123" → the command itself and its argument
  const [head = "", arg = ""] = text.split(/\s+/);
  const command = head.startsWith("/") ? head.split("@")[0].toLowerCase() : "";

  if (command === "/start") return sendCard(chatId, arg === "returning" ? await discount(user) : home(user));
  if (command === "/promo") return sendCard(chatId, await discount(user));
  if (command === "/id") {
    await say(chatId, `Твой Telegram ID: <code>${user.id}</code>`, [[{ text: "📋 Скопировать ID", copy_text: { text: String(user.id) } }]]);
    return;
  }
  if (isAdmin(user) && (await adminCommand(chatId, command, text))) return;
  // Anything else: the menu
  await sendCard(chatId, home(user));
}

async function onCallback(query: CallbackQuery) {
  const screen = query.data;
  const message = query.message;
  const answer = (text?: string) => api("answerCallbackQuery", { callback_query_id: query.id, ...(text ? { text } : {}) });
  if (!isScreen(screen) || !message || message.chat.type !== "private") return void (await answer());
  // A site button while the site is closed: a note over the chat, the menu stays as it is
  if (screen === "soon") return void (await api("answerCallbackQuery", { callback_query_id: query.id, text: "🔒 Пока недоступно. Скоро откроется!", show_alert: true }));

  if ((screen === "list" || screen === "post") && isAdmin(query.from)) {
    if (screen === "list") {
      await answer("Отправляю список файлом…");
      await sendList(message.chat.id);
    } else {
      const posted = await postToGroups();
      await answer(posted.length ? `Опубликовал: ${posted.join(", ")}` : "Нет группы, где я администратор");
    }
    return;
  }
  // The answer first: the button stops spinning at once
  await answer();
  await showIn(message, await render(screen, query.from));
}

/** One update from Telegram. Throws only on Telegram's own errors (the route logs them). */
export async function handleUpdate(update: Update): Promise<void> {
  if (update.my_chat_member) return onMyChatMember(update.my_chat_member);
  if (update.chat_member) return onChatMember(update.chat_member);
  if (update.callback_query) {
    if (!update.callback_query.from.is_bot) await onCallback(update.callback_query);
    return;
  }
  const message = update.message;
  if (!message) return;
  // A group turned into a supergroup gets a new id: the buyers' group follows it
  if (message.migrate_to_chat_id && getBuyerChat(message.chat.id)) {
    moveBuyerChat(message.chat.id, message.migrate_to_chat_id);
    return;
  }
  const user = message.from;
  // Private chats only: in a group the bot keeps quiet
  if (!user || user.is_bot || message.chat.type !== "private") return;
  await onMessage(message, user);
}
