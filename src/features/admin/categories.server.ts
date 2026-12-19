import "server-only";
import { SLUG_RE } from "@/features/admin/lesson-form";
import { COVER_DECOR, hexToTint, SECTION_ICONS, type SectionIcon, type TutorialCategory } from "@/features/learn/categories";
import type { DecorName } from "@/features/decor/assets";
import { getCategories, getRawTutorials } from "@/lib/server/content-store";

/*
 * The tutorials' sections in the panel (features/admin/categories-editor.tsx): the check that turns
 * what was typed into a section, every field and limit (the action is a public endpoint), and the
 * list with how many lessons each holds.
 */

const LIMITS = { title: 24, hint: 48, slug: 30 };

/** «all» is the catalog's own «Все разборы». */
const RESERVED = new Set(["all"]);

export type CategoryCheck = { ok: true; entry: TutorialCategory } | { ok: false; message: string };

const text = (v: FormDataEntryValue | null, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max + 1) : "");

/** A new section (`isNew`) or changes to one; its slug is fixed once created. */
export function checkCategory(form: FormData, isNew: boolean): CategoryCheck {
  const fail = (message: string): CategoryCheck => ({ ok: false, message });
  const existing = getCategories();

  const slug = text(form.get("slug"), LIMITS.slug).toLowerCase();
  if (isNew) {
    if (!SLUG_RE.test(slug) || slug.length < 2 || slug.length > LIMITS.slug) return fail(`Адрес: от 2 до ${LIMITS.slug} латинских букв и цифр через дефис, например vfx или sound-design.`);
    if (RESERVED.has(slug)) return fail(`Адрес «${slug}» занят самим каталогом.`);
    if (existing.some((c) => c.slug === slug)) return fail(`Раздел с адресом «${slug}» уже есть.`);
  } else if (!existing.some((c) => c.slug === slug)) {
    return fail("Этого раздела уже нет: его удалили.");
  }

  const title = text(form.get("title"), LIMITS.title);
  if (!title) return fail("Впиши название.");
  if (title.length > LIMITS.title) return fail(`Название длиннее ${LIMITS.title} знаков: в боковой панели оно не поместится.`);
  if (existing.some((c) => c.slug !== slug && c.title.toLowerCase() === title.toLowerCase())) return fail(`Раздел «${title}» уже есть.`);

  const hint = text(form.get("hint"), LIMITS.hint);
  if (hint.length > LIMITS.hint) return fail(`Подпись длиннее ${LIMITS.hint} знаков.`);

  const tint = hexToTint(text(form.get("color"), 7));
  if (!tint) return fail("Выбери цвет.");

  const decor = text(form.get("decor"), 20) as DecorName;
  if (!(decor in COVER_DECOR)) return fail("Выбери объект для обложек.");

  const icon = text(form.get("icon"), 20) as SectionIcon;
  if (!(icon in SECTION_ICONS)) return fail("Выбери значок.");

  return { ok: true, entry: { slug, title, hint, tint, decor, icon } };
}

/** The sections in their order, each with how many lessons (drafts too) it holds. */
export function categoriesWithCounts(): (TutorialCategory & { lessons: number })[] {
  const lessons = getRawTutorials();
  return getCategories().map((c) => ({ ...c, lessons: lessons.filter((t) => t.section === c.slug).length }));
}
