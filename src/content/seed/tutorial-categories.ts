import type { TutorialCategory } from "@/features/learn/categories";

/**
 * The sections the site started with: copied into the database once (lib/server/content-store.ts),
 * after that they're edited in /admin → «Уроки» → «Разделы».
 */
export const seedCategories: TutorialCategory[] = [
  { slug: "vfx", title: "VFX", hint: "Графика и композитинг", tint: "242 205 140", decor: "sparkle", icon: "wand" },
  { slug: "sfx", title: "SFX", hint: "Звук в эдите", tint: "150 168 214", decor: "wave", icon: "audio" },
  { slug: "motion", title: "Motion", hint: "Моушн-дизайн", tint: "214 181 131", decor: "keyframe", icon: "spline" },
  { slug: "transitions", title: "Переходы", hint: "Склейки и переходы", tint: "212 148 138", decor: "knot", icon: "blend" },
  { slug: "color", title: "Цвет", hint: "Цветокоррекция и look", tint: "214 160 182", decor: "lens", icon: "palette" },
  { slug: "export", title: "Экспорт", hint: "Рендер под площадки", tint: "143 185 174", decor: "play", icon: "monitor" },
];
