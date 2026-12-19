/**
 * Business model in one place: what can be bought, for how much, and what each option opens.
 * /pricing, the landing, the account pages and the AI assistant's prompt all read it, so a price or
 * a rule changes here and nowhere else.
 *
 * Three plans, each a one-time payment, kept for good — no subscriptions:
 *  - IDX PACK — the materials (content/pack.ts), pack updates included. The site itself stays in
 *    the free mode for a pack owner.
 *  - IDX BASE — the platform: all tutorials, the whole «Ресурсы» section, the AI assistant.
 *  - IDX FULL — PACK + BASE in one payment, cheaper than the two.
 *  - Free account (sign-in required): a few intro tutorials, the programs, a few plugins and
 *    extensions, the profile. Without an account only the landing is open.
 *  - Modules (planned, not built yet): new waves of tutorials sold apart, not part of BASE or FULL.
 *    Promised in the offer (content/legal/offer.ts → «Модуль»), on /pricing and in the FAQ; the
 *    regular new lessons in the sections stay included in BASE.
 *
 * Once payments are connected, the amount to charge must come from the server, not from here.
 */

import { site } from "@/config/site";
import { packStats } from "@/content/pack";
import { formatNumber, formatRub } from "@/lib/format";

export type PlanId = "pack" | "base" | "full";

export type Plan = {
  id: PlanId;
  title: string;
  /** One line under the name. */
  tagline: string;
  priceRub: number;
  /** What the same things cost bought separately: an honest anchor, shown crossed out. */
  separateRub?: number;
  /** Under the price. */
  note: string;
  /** Short list on the plan's card (the full picture is the comparison table). */
  bullets: string[];
  /** Ribbon over the card. */
  badge?: string;
  /** The button. */
  cta: string;
};

const PACK_RUB = 7990;
const BASE_RUB = 11990;
const FULL_RUB = 15990;

const [footage, presets, textures, sounds] = packStats.map((s) => `${formatNumber(s.value)}${s.suffix}`);

export const plans: Record<PlanId, Plan> = {
  pack: {
    id: "pack",
    title: "IDX PACK",
    tagline: "Материалы, собранные за годы работы",
    priceRub: PACK_RUB,
    note: "Разовый платёж · остаётся навсегда",
    bullets: [`${footage} футажей и ${presets} пресетов`, `${textures} текстур и ${sounds} звуков`, "Шаблоны и материалы для проектов", "Обновления пака бесплатно"],
    cta: "Купить PACK",
  },
  base: {
    id: "base",
    title: "IDX BASE",
    tagline: "Туториалы и ресурсы платформы",
    priceRub: BASE_RUB,
    note: "Разовый платёж · доступ навсегда",
    bullets: ["Все туториалы и новые выпуски", "Раздел «Ресурсы» целиком", "ИИ-ассистент по монтажу 24/7", "Обновления платформы"],
    cta: "Купить BASE",
  },
  full: {
    id: "full",
    title: "IDX FULL",
    tagline: "PACK и BASE одним платежом",
    priceRub: FULL_RUB,
    separateRub: PACK_RUB + BASE_RUB,
    note: "Разовый платёж · всё навсегда",
    badge: "Выгоднее всего",
    bullets: ["Весь IDX PACK", "Все туториалы и ресурсы", "ИИ-ассистент по монтажу", "Обновления пака и платформы"],
    cta: "Купить FULL",
  },
};

/**
 * Payments on the site (ЮKassa) aren't connected yet: `open: false` — the plans' buttons say so
 * and lead to the Telegram channel for the launch news, instead of silently opening a bot that
 * can't sell. Flip once checkout works (and point the buttons at it, features/pricing/plan-cards.tsx).
 */
export const checkout = { open: false };

/** Card order on /pricing: the most complete option last, next to the planet. */
export const planOrder: PlanId[] = ["pack", "base", "full"];

/** IDX FULL against buying PACK and BASE separately, ₽. */
export const fullSaving = () => (plans.full.separateRub ?? plans.full.priceRub) - plans.full.priceRub;

/** Without paying: a free account (sign-in required). */
export const freeTier = {
  /** The free tier's name next to the plans: /pricing, the account's plan. */
  name: "IDX GUEST",
  title: "Бесплатный аккаунт",
  bullets: ["Вводные туториалы", "Программы", "Несколько плагинов и расширений", "Профиль и достижения"],
};

/**
 * For those who bought IDX PACK before (through the Telegram bot): the new pack at a discount, the
 * bot checks the old purchase. `enabled: false` hides it everywhere.
 */
export const returningOffer = {
  enabled: true,
  packDiscount: 50,
};

/** IDX PACK for a past buyer, ₽ (the landing's panel, /pricing, the main bot). */
export const returningPackPrice = () => Math.round(plans.pack.priceRub * (1 - returningOffer.packDiscount / 100));

/* ── Comparison table (/pricing) ── */

export type Column = "free" | PlanId;
/** true — included, false — not, text — partly (e.g. «Вводные»). */
export type Access = boolean | string;

export const compareColumns: { id: Column; title: string; hint: string }[] = [
  { id: "free", title: "GUEST", hint: "бесплатно" },
  { id: "pack", title: "PACK", hint: formatRub(PACK_RUB) },
  { id: "base", title: "BASE", hint: formatRub(BASE_RUB) },
  { id: "full", title: "FULL", hint: formatRub(FULL_RUB) },
];

const row = (label: string, free: Access, pack: Access, base: Access, full: Access, hint?: string) => ({
  label,
  /** A second, quieter line under the row's name (the pack's numbers). */
  hint,
  values: { free, pack, base, full } as Record<Column, Access>,
});
/**
 * Only the rows where the options differ (or the free account already gets something): what's the
 * same everywhere — one-time payment, forever, the profile — is said once above the table.
 */
export const compareGroups = [
  {
    title: "Материалы",
    rows: [
      row("Футажи, пресеты, текстуры и звуки", false, true, false, true, `${footage} футажей · ${presets} пресетов · ${textures} текстур · ${sounds} звуков`),
      row("Шаблоны и обновления пака", false, true, false, true),
    ],
  },
  {
    title: "Платформа",
    rows: [
      row("Туториалы", "Вводные", "Вводные", true, true),
      row("Новые туториалы и ресурсы", false, false, true, true),
      row("Программы", true, true, true, true),
      row("Плагины и расширения", "Несколько", "Несколько", true, true),
      row("ИИ-ассистент по монтажу", false, false, true, true),
    ],
  },
];
/** Under the table: what no plan includes (the offer, «Срок доступа, обновления и Модули»). */
export const compareNote =
  "Модули — новые волны разборов — продаются отдельно и в BASE и FULL не входят. Всё, что входит в тариф при покупке, остаётся навсегда.";
/* ── Questions about buying (/pricing; a few also on the landing) ── */

export const pricingFaq: { q: string; a: string }[] = [
  {
    q: "Чем PACK отличается от BASE?",
    a: "PACK — это материалы: футажи, пресеты и эффекты, текстуры, звуки и шаблоны, с обновлениями пака. BASE открывает сам сайт: все туториалы, раздел «Ресурсы» с программами, плагинами и расширениями и ИИ-ассистента. IDX FULL — оба сразу.",
  },
  {
    q: "Это подписка?",
    a: "Нет. Каждый тариф оплачивается один раз и остаётся с тобой навсегда: ничего не продлевается и не списывается повторно.",
  },
  {
    q: "Новые туториалы входят в BASE?",
    a: `Да, новые выпуски в разделах приходят владельцам ${plans.base.title} и ${plans.full.title} без доплаты. Исключение — модули: новые волны разборов могут выходить отдельно за дополнительную плату и в BASE и FULL не входят. Всё, что уже входит в твой тариф, остаётся с тобой навсегда.`,
  },
  {
    q: "Это курс или обучение?",
    a: "Нет. IDELUXE — не онлайн-школа и не курсы: здесь авторские разборы того, как сделаны эффекты, и материалы для работы. Нет программы обучения, заданий, проверок и сертификатов, а результат — повторишь ли эффект, будут ли заказы — зависит от тебя. Подробно — в разделе 3 публичной оферты.",
  },
  {
    q: "Что открыто бесплатно?",
    a: `После входа: ${freeTier.bullets.map((b) => b.toLowerCase()).join(", ")}. Без аккаунта открыт только лендинг.`,
  },
  {
    q: "Как работает IDX FULL?",
    a: `Это PACK и BASE одним платежом — на ${formatRub(fullSaving())} дешевле, чем по отдельности. Если один из них у тебя уже есть, второй можно докупить отдельно.`,
  },
  {
    q: "Получу ли я обновления пака?",
    a: "Да. Все обновления IDX PACK приходят владельцам пака бесплатно.",
  },
  {
    q: "Есть ли скидки?",
    a: `IDX FULL экономит ${formatRub(fullSaving())} против покупки по отдельности.${returningOffer.enabled ? ` Если ты уже покупал IDX PACK, новый пак для тебя −${returningOffer.packDiscount}%: бот проверит прошлую покупку и выдаст личный промокод.` : ""}`,
  },
  {
    q: "Как оплатить?",
    a: `Оплата откроется прямо на сайте совсем скоро: выберешь тариф, оплатишь — и доступ появится в аккаунте сразу. О старте сообщим в Telegram-канале ${site.telegram.channel.handle}.`,
  },
];

/** Plain-text summary of the plans for the AI assistant's prompt. */
export function describePlans(): string {
  const lines = planOrder.map((id) => {
    const p = plans[id];
    const price = `${formatRub(p.priceRub)} разово${p.separateRub ? ` (по отдельности ${formatRub(p.separateRub)})` : ""}`;
    return `- ${p.title}. ${p.tagline}. Входит: ${p.bullets.join("; ")}. Цена: ${price}.`;
  });
  return [
    ...lines,
    `- ${freeTier.name} — ${freeTier.title.toLowerCase()} (нужен вход через Telegram, Google или Яндекс). Входит: ${freeTier.bullets.join("; ")}. Без аккаунта открыт только лендинг.`,
    "- Подписок нет: каждый тариф оплачивается один раз и остаётся навсегда.",
    "- Модули: новые волны разборов могут выходить отдельными модулями за дополнительную плату, в BASE и FULL они не входят. Обычные новые выпуски в разделах приходят владельцам BASE и FULL без доплаты, а купленное остаётся навсегда.",
    returningOffer.enabled ? `- Тем, кто уже покупал IDX PACK: новый пак −${returningOffer.packDiscount}%: бот ${site.telegram.bot.handle} проверит прошлую покупку и выдаст личный промокод.` : "",
  ]
    .filter(Boolean)
    .join("\n");
}
