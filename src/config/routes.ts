/**
 * Every internal URL of the site in one place. Components never hardcode paths: when a page
 * moves or a new one appears, change it here (and add the page in src/app).
 */
export const routes = {
  /** The landing for guests; for a signed-in account the same URL shows its home (proxy.ts → `dashboard`). */
  home: "/",
  /** The signed-in home, served at "/" (link to `home`, not here). */
  dashboard: "/home",
  pricing: "/pricing",
  learn: "/learn",
  resources: "/resources",
  /** Sign-in and sign-up in one (Telegram, Google, Yandex): the first sign-in creates the account. */
  login: "/login",
  profile: "/profile",
  /** IDX PACK of an account that owns it: its modules to download (others are sent to the plans). */
  pack: "/pack",
  legal: {
    offer: "/legal/offer",
    privacy: "/legal/privacy",
    /** The personal data consent: a document of its own, given with its own checkbox at sign-in. */
    consent: "/legal/consent",
    /** The operator's requisites as a .txt file (a route handler, not a page): the offer links to it. */
    requisites: "/legal/requisites",
  },
  /** The owner's panel: admins only (others get a 404), never indexed. */
  admin: {
    overview: "/admin",
    stats: "/admin/stats",
    users: "/admin/users",
    promo: "/admin/promo",
    buyers: "/admin/buyers",
    lessons: "/admin/lessons",
    newLesson: "/admin/lessons/new",
    resources: "/admin/resources",
    newResource: "/admin/resources/new",
    importResources: "/admin/resources/import",
    /** The catalog as a CSV file (a route handler, not a page). */
    exportResources: "/admin/resources/export",
  },
} as const;

/** Landing anchors. Ids are set on the sections in src/features/landing. */
export const landingAnchors = {
  /** Very top of the page: the hero (logo and «Главная» links). */
  top: "top",
  /** «Главная» as a menu section (highlighted above «Обо мне»); not a DOM id, the link goes to `top`. */
  home: "home",
  /** «Что такое IDELUXE» (menu: «Showcase»). */
  showcase: "showcase",
  pack: "pack",
  base: "base",
  faq: "faq",
  /** «Отзывы» after the products: not in the menu. */
  reviews: "reviews",
} as const;

export type LandingAnchor = (typeof landingAnchors)[keyof typeof landingAnchors];

/** Sign-in (and sign-up) that comes back to `next` (a path on this site) afterwards, e.g. a lesson. */
export const loginHref = (next?: string) => (next ? `${routes.login}?next=${encodeURIComponent(next)}` : routes.login);

/** "/#about" — link to a landing block from any page. */
export const anchorHref = (id: LandingAnchor) => `${routes.home}#${id}`;

/** A tutorial section on /learn, e.g. "/learn?s=vfx" (features/learn reads `s`). */
export const learnSectionHref = (slug: string) => `${routes.learn}?s=${encodeURIComponent(slug)}`;

/** A lesson's page, e.g. "/learn/deep-glow". */
export const lessonHref = (slug: string) => `${routes.learn}/${encodeURIComponent(slug)}`;

/** An item's window in «Ресурсы», e.g. "/resources?r=deep-glow" (features/resources reads `r`). */
export const resourceHref = (id: string) => `${routes.resources}?r=${encodeURIComponent(id)}`;

/** The site's own download link of a «Ресурсы» file (app/api/resources/download checks the account, then sends to the file). */
export const resourceDownloadHref = (item: string, build: string, os: "win" | "mac") =>
  `/api/resources/download?${new URLSearchParams({ item, build, os }).toString()}`;

/**
 * The site's own download link of an IDX PACK module (content/pack.ts → packModules). The handler
 * (app/api/pack/download: checks PACK, then sends to a temporary link of the archive) comes with
 * the storage; until then the pack's page doesn't show these links (packDownloads.open).
 */
export const packDownloadHref = (module: string) => `/api/pack/download?${new URLSearchParams({ m: module }).toString()}`;
/** An account's card in /admin. */
export const adminUserHref = (id: string) => `${routes.admin.users}/${encodeURIComponent(id)}`;

/** A lesson's editor in /admin. */
export const adminLessonHref = (slug: string) => `${routes.admin.lessons}/${encodeURIComponent(slug)}`;

/** A «Ресурсы» item's editor in /admin. */
export const adminResourceHref = (id: string) => `${routes.admin.resources}/${encodeURIComponent(id)}`;

/** A new «Ресурсы» item: a program, an add-on (plugin or extension, maybe inside a collection) or a collection. */
export const adminNewResourceHref = (type: "program" | "addon" | "collection", kind?: "plugin" | "extension", parent?: string) =>
  `${routes.admin.newResource}?${new URLSearchParams({ type, ...(kind ? { kind } : {}), ...(parent ? { parent } : {}) }).toString()}`;
