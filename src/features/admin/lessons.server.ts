import "server-only";
import { programName, type ProgramId } from "@/content/resource-taxonomy";
import type { TutorialEntry } from "@/content/tutorials";
import { parseClock, SLUG_RE, type LessonForm, type LessonOptions } from "@/features/admin/lesson-form";
import { fallbackCategory, type TutorialCategory } from "@/features/learn/categories";
import { formatClock } from "@/lib/format";
import { getCategories, getRawTutorials, getResources } from "@/lib/server/content-store";
import { kinescopeEmbedUrl, parseKinescopeId } from "@/lib/server/kinescope";

/*
 * The lesson editor on the server: a stored lesson as the form shows it, the pickers' options, and
 * the check that turns what was typed into a lesson (every field, every limit: the form is only a
 * convenience, the action is a public endpoint). The sections themselves: categories.server.ts.
 */

const LIMITS = { title: 120, summary: 160, about: 6000, chapters: 80, chapterTitle: 120, resources: 30, files: 20, fileLabel: 100, fileSize: 20, url: 500 };

/** Addresses the panel uses itself: a lesson can't take them. */
const RESERVED = new Set(["new"]);

export function lessonToForm(t: TutorialEntry): LessonForm {
  return {
    slug: t.slug,
    section: t.section,
    title: t.title,
    summary: t.summary,
    about: t.about,
    intro: t.intro === true,
    draft: t.draft === true,
    duration: t.duration ? formatClock(t.duration) : "",
    published: t.published,
    programs: [...t.programs],
    kinescope: t.kinescope ?? "",
    poster: t.poster ?? "",
    chapters: (t.chapters ?? []).map((c) => ({ at: formatClock(c.at), title: c.title })),
    resources: [...(t.resources ?? [])],
    files: (t.files ?? []).map((f) => ({ label: f.label, href: f.href, size: f.size ?? "" })),
  };
}

export function findRawLesson(slug: string): TutorialEntry | undefined {
  return getRawTutorials().find((t) => t.slug === slug);
}

/** Every item of «Ресурсы» a lesson can point to (collections and their items too), and the other pickers. */
export function lessonOptions(): LessonOptions {
  const { programs, addons } = getResources();
  const kind = { plugin: "Плагин", extension: "Расширение" } as const;
  const resources: LessonOptions["resources"] = programs.map((p) => ({ id: p.id, name: p.name, hint: "Программа" }));
  for (const a of addons) {
    if ("items" in a) {
      resources.push({ id: a.id, name: a.name, hint: `Коллекция · ${kind[a.kind]}` });
      for (const i of a.items) resources.push({ id: i.id, name: i.name, hint: `${kind[i.kind]} · ${a.name}` });
    } else resources.push({ id: a.id, name: a.name, hint: a.contents ? `Модуль · ${kind[a.kind]}` : kind[a.kind] });
  }
  return {
    sections: getCategories(),
    programs: (Object.keys(programName) as ProgramId[]).map((id) => ({ id, name: programName[id] })),
    resources,
  };
}

export type CheckResult = { ok: true; entry: TutorialEntry } | { ok: false; message: string };

const text = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\r\n?/g, "\n").trim().slice(0, max + 1) : "");
const list = (v: unknown, max: number): unknown[] => (Array.isArray(v) ? v.slice(0, max + 1) : []);

/** An https link, or a path on this site ("/files/…", not "//host"). */
function isLink(value: string): boolean {
  if (value.startsWith("/")) return !value.startsWith("//") && !/\s/.test(value);
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

/** A poster the site's CSP lets through: its own files, or Kinescope's CDN. */
function isPoster(value: string): boolean {
  if (value.startsWith("/")) return isLink(value);
  try {
    const url = new URL(value);
    return url.protocol === "https:" && /(^|\.)kinescopecdn\.net$/i.test(url.hostname);
  } catch {
    return false;
  }
}

const isDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`)) && new Date(`${v}T00:00:00Z`).toISOString().startsWith(v);

/**
 * What the editor sent → a lesson, or the first thing wrong with it, in words. `previousSlug` — the
 * lesson being edited (absent for a new one): its own address and video don't count as taken.
 * `keep` — the stored lesson, for the fields the editor doesn't show (an own video file).
 */
export function checkLesson(raw: unknown, previousSlug: string | undefined, keep?: TutorialEntry): CheckResult {
  const f = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const fail = (message: string): CheckResult => ({ ok: false, message });
  const lessons = getRawTutorials();

  const title = text(f.title, LIMITS.title);
  if (!title) return fail("Впиши название.");
  if (title.length > LIMITS.title) return fail(`Название длиннее ${LIMITS.title} знаков.`);

  const slug = text(f.slug, 60).toLowerCase();
  if (!SLUG_RE.test(slug) || slug.length < 2 || slug.length > 60) return fail("Адрес: от 2 до 60 латинских букв и цифр через дефис, например deep-glow.");
  if (RESERVED.has(slug)) return fail(`Адрес «${slug}» занят самой админкой.`);
  if (slug !== previousSlug && lessons.some((t) => t.slug === slug)) return fail(`Адрес «${slug}» уже у другого урока.`);

  const section = text(f.section, 30);
  if (!getCategories().some((c) => c.slug === section)) return fail("Выбери раздел.");

  const summary = text(f.summary, LIMITS.summary);
  if (!summary) return fail("Впиши строку для карточки.");
  if (summary.length > LIMITS.summary) return fail(`Строка для карточки длиннее ${LIMITS.summary} знаков.`);

  const about = text(f.about, LIMITS.about);
  if (about.length > LIMITS.about) return fail(`«О разборе» длиннее ${LIMITS.about} знаков.`);

  const duration = parseClock(text(f.duration, 10));
  if (!duration || duration > 10 * 3600) return fail("Длительность: мм:сс или ч:мм:сс, например 12:30.");

  const published = text(f.published, 10);
  if (!isDate(published)) return fail("Дата публикации: ГГГГ-ММ-ДД.");

  const programs = [...new Set(list(f.programs, 10).filter((p): p is ProgramId => typeof p === "string" && p in programName))];

  const kinescopeRaw = text(f.kinescope, LIMITS.url);
  let kinescope: string | undefined;
  if (kinescopeRaw) {
    const id = parseKinescopeId(kinescopeRaw);
    if (!id) return fail("Kinescope: вставь ссылку на видео (https://kinescope.io/…) или его id.");
    const other = lessons.find((t) => t.slug !== previousSlug && t.kinescope && parseKinescopeId(t.kinescope)?.uuid === id.uuid);
    if (other) return fail(`Это видео уже у урока «${other.title}».`);
    kinescope = kinescopeEmbedUrl(id);
  }

  const poster = text(f.poster, LIMITS.url);
  if (poster && !isPoster(poster)) return fail("Обложка: ссылка с kinescopecdn.net или путь к файлу сайта (/…).");

  const chapterRows = list(f.chapters, LIMITS.chapters);
  if (chapterRows.length > LIMITS.chapters) return fail(`Глав больше ${LIMITS.chapters}.`);
  const chapters: { at: number; title: string }[] = [];
  for (const [i, row] of chapterRows.entries()) {
    const r = (row ?? {}) as Record<string, unknown>;
    const at = parseClock(text(r.at, 10));
    const name = text(r.title, LIMITS.chapterTitle);
    if (at === null) return fail(`Глава ${i + 1}: время мм:сс, например 1:05.`);
    if (!name) return fail(`Глава ${i + 1}: впиши название.`);
    if (name.length > LIMITS.chapterTitle) return fail(`Глава ${i + 1}: название длиннее ${LIMITS.chapterTitle} знаков.`);
    if (at >= duration) return fail(`Глава «${name}» начинается после конца урока (${formatClock(duration)}).`);
    chapters.push({ at, title: name });
  }
  chapters.sort((a, b) => a.at - b.at);
  if (chapters.length && chapters[0].at !== 0) return fail("Первая глава начинается с 0:00.");
  const twin = chapters.find((c, i) => i > 0 && c.at === chapters[i - 1].at);
  if (twin) return fail(`Две главы начинаются в ${formatClock(twin.at)}.`);

  const known = new Set(lessonOptions().resources.map((r) => r.id));
  const resourceRows = list(f.resources, LIMITS.resources);
  if (resourceRows.length > LIMITS.resources) return fail(`Ресурсов больше ${LIMITS.resources}.`);
  const resources = [...new Set(resourceRows.filter((id): id is string => typeof id === "string" && known.has(id)))];

  const fileRows = list(f.files, LIMITS.files);
  if (fileRows.length > LIMITS.files) return fail(`Файлов больше ${LIMITS.files}.`);
  const files: { label: string; href: string; size?: string }[] = [];
  for (const [i, row] of fileRows.entries()) {
    const r = (row ?? {}) as Record<string, unknown>;
    const label = text(r.label, LIMITS.fileLabel);
    const href = text(r.href, LIMITS.url);
    const size = text(r.size, LIMITS.fileSize);
    if (!label && !href) continue;
    if (!label || label.length > LIMITS.fileLabel) return fail(`Файл ${i + 1}: впиши название (до ${LIMITS.fileLabel} знаков).`);
    if (!isLink(href) || href.length > LIMITS.url) return fail(`Файл «${label}»: нужна ссылка https://… или путь /….`);
    if (size.length > LIMITS.fileSize) return fail(`Файл «${label}»: размер — коротко, например 120 МБ.`);
    files.push({ label, href, ...(size ? { size } : {}) });
  }

  const entry: TutorialEntry = {
    slug,
    section,
    title,
    summary,
    about,
    ...(f.intro === true ? { intro: true } : {}),
    duration,
    published,
    programs,
    ...(resources.length ? { resources } : {}),
    ...(chapters.length ? { chapters } : {}),
    ...(files.length ? { files } : {}),
    ...(poster ? { poster } : {}),
    ...(kinescope ? { kinescope } : {}),
    ...(keep?.video ? { video: keep.video } : {}),
    ...(f.draft === true ? { draft: true } : {}),
  };
  return { ok: true, entry };
}

/**
 * The lessons for the panel's list: by section, in their order. Lessons whose section is somehow gone
 * (a database edited by hand) come last, so none is ever hidden from the panel.
 */
export function lessonsBySection(): { category: TutorialCategory; lessons: TutorialEntry[] }[] {
  const lessons = getRawTutorials();
  const categories = getCategories();
  const groups = categories.map((c) => ({ category: c, lessons: lessons.filter((t) => t.section === c.slug) }));
  const known = new Set(categories.map((c) => c.slug));
  const orphans = lessons.filter((t) => !known.has(t.section));
  if (orphans.length) groups.push({ category: fallbackCategory(""), lessons: orphans });
  return groups;
}

/** The lesson next to this one in its section (`step` −1 before, +1 after), for moving it. */
export function neighbourInSection(slug: string, step: -1 | 1): string | null {
  const lessons = getRawTutorials();
  const t = lessons.find((x) => x.slug === slug);
  if (!t) return null;
  const section = lessons.filter((x) => x.section === t.section);
  const i = section.findIndex((x) => x.slug === slug);
  return section[i + step]?.slug ?? null;
}
