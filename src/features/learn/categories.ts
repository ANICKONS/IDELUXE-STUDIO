import type { DecorName } from "@/features/decor/assets";

/*
 * The tutorials' sections (VFX, SFX, Motion…): created, edited, ordered and deleted in /admin
 * (features/admin/categories-editor.tsx), stored in the database (lib/server/content-store.ts →
 * getCategories; the first ones: content/seed/tutorial-categories.ts). Tutorials are breakdowns of
 * individual effects, not a course with a plan, so /learn groups them by topic. Plain data, safe in
 * the browser: the server hands the list (or a lesson's own section) to the pages.
 *  - `slug` — the section's key in a lesson and in the address (/learn?s=vfx); fixed once created;
 *  - `tint` — RGB channels ("242 205 140"): lights the section's covers and its marks;
 *  - `decor` — the 3D render on a lesson's cover until it has its own poster;
 *  - `icon` — one of SECTION_ICONS (drawn by features/learn/glyphs.tsx → SectionGlyph).
 * Order = the sidebar's order on /learn.
 */

/** The icons a section can have; the labels are for the panel's picker. */
export const SECTION_ICONS = {
  wand: "Волшебная палочка",
  sparkles: "Искры",
  audio: "Звук",
  music: "Музыка",
  spline: "Кривая",
  blend: "Переход",
  palette: "Палитра",
  aperture: "Диафрагма",
  monitor: "Экспорт",
  film: "Плёнка",
  camera: "Камера",
  type: "Текст",
  layers: "Слои",
  box: "3D",
  scissors: "Ножницы",
  zap: "Молния",
} as const;

export type SectionIcon = keyof typeof SECTION_ICONS;

export type TutorialCategory = {
  slug: string;
  title: string;
  hint: string;
  tint: string;
  decor: DecorName;
  icon: SectionIcon;
};

/** The 3D renders a section's covers can use (public/decor), with names for the panel's picker. */
export const COVER_DECOR: Record<DecorName, string> = {
  sparkle: "Искра",
  wave: "Волна",
  keyframe: "Ключ",
  knot: "Узел",
  lens: "Линза",
  play: "Плей",
  cube: "Куб",
  asterisk: "Звёздочка",
};

/** A lesson whose section was removed meanwhile: it still renders, in the accent's light. */
export function fallbackCategory(slug: string): TutorialCategory {
  return { slug, title: "Без раздела", hint: "", tint: "214 181 131", decor: "play", icon: "sparkles" };
}

export function findCategory(categories: readonly TutorialCategory[], slug: string): TutorialCategory {
  return categories.find((c) => c.slug === slug) ?? fallbackCategory(slug);
}

/** "#f2cd8c" → "242 205 140" (the colour input's value → the stored tint); null when it isn't a colour. */
export function hexToTint(hex: string): string | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return `${(n >> 16) & 255} ${(n >> 8) & 255} ${n & 255}`;
}

/** "242 205 140" → "#f2cd8c". */
export function tintToHex(tint: string): string {
  const [r, g, b] = tint.split(/\s+/).map((v) => Math.max(0, Math.min(255, Number(v) || 0)));
  return `#${[r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}
