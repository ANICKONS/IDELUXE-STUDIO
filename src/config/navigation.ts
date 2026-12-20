import { anchorHref, landingAnchors, routes } from "@/config/routes";
import { site } from "@/config/site";

export type NavItem = {
  label: string;
  href: string;
  /** Landing block id: the tab is highlighted while this block is on screen. */
  section?: string;
  /** Warm glow accent («Тарифы»). */
  highlight?: boolean;
};

export type NavLink = { label: string; href: string };

/**
 * Guest menu (the landing). «Главная», «Showcase», «PACK», «BASE», «FAQ» are landing anchors;
 * «Тарифы» is a page (the landing has no prices).
 * «Ресурсы» and «Туториалы» are for signed-in accounts (appNav).
 * «Главная» leads to the very top: the header is in its full state and the whole first screen
 * (headline, editor, buttons) is visible. The other anchors land their block right under the
 * header; all blocks are one gap apart (--section-gap), FAQ runs on into the final CTA.
 */
export const mainNav: NavItem[] = [
  { label: "Главная", href: anchorHref(landingAnchors.top), section: landingAnchors.home },
  { label: "Showcase", href: anchorHref(landingAnchors.showcase), section: landingAnchors.showcase },
  { label: "PACK", href: anchorHref(landingAnchors.pack), section: landingAnchors.pack },
  { label: "BASE", href: anchorHref(landingAnchors.base), section: landingAnchors.base },
  { label: "FAQ", href: anchorHref(landingAnchors.faq), section: landingAnchors.faq },
  { label: "Тарифы", href: routes.pricing, highlight: true },
];

/** Menu items that lead to a landing block ("/#…"), not to a page. */
const isLandingAnchor = (item: NavItem) => item.href.startsWith(`${routes.home}#`);

/**
 * Header menu for a signed-in account: "/" is its home then (proxy.ts), «Мой IDX», the landing's
 * blocks are gone, so the menu leads to the platform's sections.
 */
export const appNav: NavItem[] = [
  { label: "Мой IDX", href: routes.home },
  { label: "Туториалы", href: routes.learn },
  { label: "Ресурсы", href: routes.resources },
  { label: "Тарифы", href: routes.pricing, highlight: true },
];

/** Footer «Навигация» column for a signed-in account (the guest one is in footerNav). */
export const appFooterLinks: NavLink[] = [
  { label: "Мой IDX", href: routes.home },
  { label: "Профиль", href: routes.profile },
];

/** Footer columns: landing blocks, then the pages. */
export const footerNav: { title: string; links: NavLink[]; guestOnly?: boolean }[] = [
  // The landing's blocks: a signed-in account sees appFooterLinks here instead
  { title: "Навигация", links: mainNav.filter(isLandingAnchor).map(({ label, href }) => ({ label, href })), guestOnly: true },
  {
    title: "Платформа",
    links: [
      { label: "Туториалы", href: routes.learn },
      { label: "Ресурсы", href: routes.resources },
      { label: "Тарифы", href: routes.pricing },
    ],
  },
];

export const legalNav: NavLink[] = [
  { label: "Публичная оферта", href: routes.legal.offer },
  { label: "Политика конфиденциальности", href: routes.legal.privacy },
  { label: "Согласие на обработку данных", href: routes.legal.consent },
];

/** Telegram links in the header menu and the mobile sheet. */
export const telegramLinks = [
  { label: "Канал", hint: "Новости и анонсы", ...site.telegram.channel },
  { label: "Бот", hint: "Скидка для своих", ...site.telegram.bot },
  { label: "Написать IDELUXE", hint: "Вопросы", ...site.telegram.personal },
];

/** Telegram contacts in the footer. */
export const footerContacts = [site.telegram.bot, site.telegram.channel, site.telegram.personal];
