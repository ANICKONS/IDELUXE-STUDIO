import "server-only";
import { programName } from "@/content/resource-taxonomy";
import { NEW_DAYS, type TutorialEntry } from "@/content/tutorials";
import { catalogFor } from "@/features/resources/catalog.server";
import { itemTint } from "@/features/resources/glyphs";
import type { CatalogItem } from "@/features/resources/types";
import type { Audience, LessonCard, LessonPage, LessonVideo, Material } from "@/features/learn/types";
import { can, canWatchTutorial } from "@/lib/access-rules";
import { findCategory } from "@/features/learn/categories";
import { getCategories, getTutorials } from "@/lib/server/content-store";
import { kinescopeEmbedUrl, parseKinescopeId, playbackToken, type KinescopeId } from "@/lib/server/kinescope";
import type { AccessInfo, Viewer } from "@/types/session";

/*
 * The tutorials as this account may see them (the lessons themselves: lib/server/content-store.ts).
 * Every lesson is listed (a locked one too: what it's about, its chapters, what it uses), but the
 * video and the files go out only with the lessons open to it — the browser never gets a link it
 * isn't entitled to (not even a Kinescope id). A Kinescope video goes out with a playback token
 * signed for this account (lib/server/kinescope.ts). Fields are copied one by one (an allowlist), so
 * whatever is added to a lesson's shape later stays on the server until it's added here.
 */

const DAY = 86_400_000;

type VideoIndex = { ids: Map<string, KinescopeId>; lessons: Map<string, TutorialEntry> };

/** Built once per version of the lessons (getTutorials gives a new array only when they change). */
const videoIndexes = new WeakMap<TutorialEntry[], VideoIndex>();

/**
 * Each lesson's Kinescope video. A link or id that can't be read, or a video another lesson already
 * has, leaves the lesson without a video and says so in the server's log: one broken lesson must
 * not take the catalog down (the lesson editor checks both before saving).
 */
function videoIndex(): VideoIndex {
  const lessons = getTutorials();
  const known = videoIndexes.get(lessons);
  if (known) return known;
  const index: VideoIndex = { ids: new Map(), lessons: new Map() };
  for (const t of lessons) {
    if (!t.kinescope) continue;
    const id = parseKinescopeId(t.kinescope);
    if (!id) {
      console.error(`[learn] «${t.slug}»: kinescope «${t.kinescope}» — не ссылка и не id видео в Kinescope`);
      continue;
    }
    const other = index.lessons.get(id.uuid);
    if (other) {
      console.error(`[learn] у «${other.slug}» и «${t.slug}» одно и то же видео в Kinescope`);
      continue;
    }
    index.ids.set(t.slug, id);
    index.lessons.set(id.uuid, t);
  }
  videoIndexes.set(lessons, index);
  return index;
}

/** The lesson a Kinescope video (its UUID, as the DRM check sends it) belongs to. */
export function findTutorialByVideo(uuid: string): TutorialEntry | undefined {
  return videoIndex().lessons.get(uuid.toLowerCase());
}

export function learnAudience(access: AccessInfo | null): Audience {
  return !access ? "guest" : can(access, "tutorials") ? "full" : "free";
}

/** Every lesson but the drafts, in their order: what the catalog, the sitemap and the stats show. */
export function publishedTutorials(): TutorialEntry[] {
  return getTutorials().filter((t) => !t.draft);
}

/** A lesson this account may know of: a draft only for an admin (anyone else gets a 404 for it). */
export function findTutorial(slug: string, access: AccessInfo | null): TutorialEntry | undefined {
  const t = getTutorials().find((x) => x.slug === slug);
  return t && (!t.draft || access?.admin) ? t : undefined;
}

function card(t: TutorialEntry, access: AccessInfo | null, now: number): LessonCard {
  const published = Date.parse(`${t.published}T00:00:00+03:00`);
  return {
    slug: t.slug,
    section: t.section,
    category: findCategory(getCategories(), t.section),
    title: t.title,
    summary: t.summary,
    duration: t.duration,
    published,
    isNew: now - published < NEW_DAYS * DAY,
    intro: t.intro === true,
    open: canWatchTutorial(access, t),
    programs: t.programs,
    chapterCount: t.chapters?.length ?? 0,
    ...(t.poster ? { poster: t.poster } : {}),
    keywords: [...(t.chapters ?? []).map((c) => c.title), ...t.programs.map((p) => programName[p]), ...(t.resources ?? [])].join(" "),
  };
}

/** Every lesson, in the content's order. */
export function lessonCards(access: AccessInfo | null): LessonCard[] {
  const now = Date.now();
  return publishedTutorials().map((t) => card(t, access, now));
}

function material(item: CatalogItem): Material {
  const note = item.kind === "program" ? item.role : (item.vendor ?? item.summary);
  return item.kind === "program"
    ? { id: item.id, name: item.name, note, open: item.open, code: item.code }
    : { id: item.id, name: item.name, note, open: item.open, mark: item.mark, tint: itemTint(item) };
}

/**
 * The lesson's video for this account. Kinescope: the embed link and a playback token signed for
 * this account and video (DRM checks it, app/api/kinescope/drm). A file of the site's own
 * otherwise (the demo stand-ins).
 */
function lessonVideo(t: TutorialEntry, viewer: Viewer): LessonVideo | undefined {
  const id = videoIndex().ids.get(t.slug);
  if (id) return { source: "kinescope", url: kinescopeEmbedUrl(id), token: playbackToken(viewer.user.id, id) };
  if (!t.video) return undefined;
  return {
    source: "file",
    renditions: t.video.renditions.map((r) => ({ label: r.label, src: r.src, minWidth: r.minWidth })),
    aspect: t.video.aspect ?? 16 / 9,
    demo: t.video.demo === true,
    ...(t.video.length ? { length: t.video.length } : {}),
  };
}

/** A lesson's page and the other lessons of its section (for the list beside it), or null. */
export function lessonPage(slug: string, viewer: Viewer | null): { lesson: LessonPage; section: LessonCard[] } | null {
  const access = viewer?.access ?? null;
  const t = findTutorial(slug, access);
  if (!t) return null;
  const now = Date.now();
  const base = card(t, access, now);
  const video = base.open && viewer ? lessonVideo(t, viewer) : undefined;

  const catalog = catalogFor(access);
  const items = new Map<string, CatalogItem>([...catalog.programs, ...catalog.addons].map((i) => [i.id, i]));
  const materials = (t.resources ?? []).flatMap((id) => {
    const item = items.get(id);
    return item ? [material(item)] : [];
  });

  // A stand-in video (content/tutorials.ts → withDemoVideo): whoever gets it gets the chapters squeezed into its length
  const squeeze = video?.source === "file" && video.demo && video.length ? video.length / t.duration : 1;

  const lesson: LessonPage = {
    ...base,
    about: t.about.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean),
    chapters: (t.chapters ?? []).map((c) => ({ at: Math.round(c.at * squeeze), title: c.title })),
    materials,
    files: base.open ? (t.files ?? []).map((f) => ({ label: f.label, href: f.href, ...(f.size ? { size: f.size } : {}) })) : [],
    ...(video ? { video } : {}),
  };

  // The section's list: its published lessons, and a draft an admin is looking at in its place
  const section = getTutorials().filter((x) => x.section === t.section && (!x.draft || x.slug === t.slug));
  return { lesson, section: section.map((x) => card(x, access, now)) };
}
