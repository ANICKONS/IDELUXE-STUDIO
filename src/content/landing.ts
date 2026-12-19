/**
 * Landing copy: lists and repeated items. Texts are written by one author (IDELUXE) and address
 * the reader as «ты» — keep that when editing. The AI assistant reads the same facts.
 */

import { pricingFaq } from "@/content/plans";

/** Questions about buying that the landing's FAQ shows too (the rest are on /pricing). */
const landingPricingQuestions = new Set(["Чем PACK отличается от BASE?", "Что открыто бесплатно?", "Как оплатить?"]);

export const faq: { q: string; a: string }[] = [
  {
    q: "Это онлайн-школа?",
    a: "Нет, это не школа и не курсы. IDELUXE — никнейм одного монтажёра, а сайт — его разборы эффектов, ресурсы и пак материалов. Нет программы, заданий и сертификатов: смотришь то, что нужно сейчас, а результат зависит от тебя.",
  },
  {
    q: "Как устроены туториалы?",
    a: "Каждый туториал разбирает один эффект или приём. Разделы: VFX, SFX, Motion, переходы, цвет и другие. Смотреть можно в любом порядке, новые выходят по мере готовности.",
  },
  {
    q: "Нужен ли опыт в монтаже?",
    a: "Хватит базового знакомства с программой: разборы идут по шагам. Непонятно что-то в интерфейсе — спроси ИИ-ассистента на сайте.",
  },
  {
    q: "Какой компьютер нужен?",
    a: "Для Premiere Pro и After Effects желательно от 16 ГБ памяти, современный процессор, дискретная видеокарта и SSD. На слабом компьютере тоже можно работать: помогут прокси и облегчённое превью.",
  },
  // About buying: the same answers as on /pricing (content/plans.ts)
  ...pricingFaq.filter((f) => landingPricingQuestions.has(f.q)),
  {
    q: "Работает ли всё на macOS?",
    a: "After Effects, Premiere Pro и Media Encoder работают на Windows и macOS. Vegas Pro доступен только на Windows.",
  },
  {
    q: "Можно ли задать вопрос по туториалу?",
    a: "Да: ИИ-ассистенту на сайте — в любое время, а со сложным случаем — IDELUXE в Telegram.",
  },
  {
    q: "Когда выйдет IDX PACK 3D?",
    a: "Пак с 3D-графикой и моушном в работе. О старте первым напишет Telegram-канал IDELUXE.",
  },
  {
    q: "Можно ли вернуть деньги?",
    a: "Условия возврата — в публичной оферте. Если что-то пошло не так, напиши в Telegram, разберёмся.",
  },
];

/**
 * The landing's FAQ: only the main questions; the rest about buying is on /pricing, with its own
 * questions. The assistant still knows every answer of `faq`.
 */
const landingQuestions = ["Это онлайн-школа?", "Нужен ли опыт в монтаже?", "Какой компьютер нужен?", "Работает ли всё на macOS?", "Как оплатить?", "Можно ли вернуть деньги?"];
export const landingFaq = landingQuestions.flatMap((q) => faq.filter((f) => f.q === q));

/** Programs used in the tutorials: the AI assistant's prompt. */
export const software = [
  { code: "Ae", name: "After Effects", role: "Моушн и эффекты", text: "Моушн-дизайн, анимация текста, эффекты, трекинг и композитинг." },
  { code: "Pr", name: "Premiere Pro", role: "Монтаж и цвет", text: "Монтаж, ритм и склейки, цветокоррекция, работа со звуком." },
  { code: "Vg", name: "Vegas Pro", role: "Быстрые эдиты", text: "Быстрый монтаж эдитов, переходы, работа с плагинами." },
  { code: "Me", name: "Media Encoder", role: "Экспорт и рендер", text: "Экспорт под YouTube, Reels и TikTok, кодеки и пресеты рендера." },
] as const;

