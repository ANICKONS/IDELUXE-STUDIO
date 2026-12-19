import type { TutorialCategory } from "@/features/learn/categories";

/*
 * The lesson editor's form as it travels from the browser to the server action: every field as
 * typed (times as "12:30", lists as rows), turned into a lesson only on the server
 * (features/admin/lessons.server.ts → checkLesson). Shared by both sides, so nothing here may
 * touch the server.
 */

export type LessonForm = {
  slug: string;
  section: string;
  title: string;
  summary: string;
  about: string;
  intro: boolean;
  draft: boolean;
  /** "12:30" or "1:02:05". */
  duration: string;
  /** "YYYY-MM-DD". */
  published: string;
  programs: string[];
  kinescope: string;
  poster: string;
  chapters: { at: string; title: string }[];
  resources: string[];
  files: { label: string; href: string; size: string }[];
};

/** What the editor's pickers offer (built on the server from the content). */
export type LessonOptions = {
  /** The tutorials' sections in their order (the cover's preview uses their tint and object too). */
  sections: TutorialCategory[];
  programs: { id: string; name: string }[];
  resources: { id: string; name: string; hint: string }[];
};

/** "12:30" → 750, "1:02:05" → 3725, "95" → 95; null for anything else. Minutes and seconds under 60 after the first part. */
export function parseClock(value: string): number | null {
  const v = value.trim();
  if (!/^\d{1,4}(:\d{1,2}){0,2}$/.test(v)) return null;
  const parts = v.split(":").map(Number);
  if (parts.slice(1).some((n) => n > 59)) return null;
  return parts.reduce((total, n) => total * 60 + n, 0);
}

const TRANSLIT: Record<string, string> = {
  а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "e", ж: "zh", з: "z", и: "i", й: "y", к: "k", л: "l", м: "m",
  н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f", х: "h", ц: "ts", ч: "ch", ш: "sh", щ: "sch",
  ъ: "", ы: "y", ь: "", э: "e", ю: "yu", я: "ya",
};

/** "Мягкое свечение с Deep Glow" → "myagkoe-svechenie-s-deep-glow": a lesson's address from its title. */
export function slugify(title: string): string {
  return [...title.toLowerCase()]
    .map((c) => TRANSLIT[c] ?? c)
    .join("")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/, "");
}

export const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Today in Moscow, "YYYY-MM-DD": a new lesson's date. */
export function todayMsk(now = Date.now()): string {
  return new Date(now + 3 * 3_600_000).toISOString().slice(0, 10);
}
