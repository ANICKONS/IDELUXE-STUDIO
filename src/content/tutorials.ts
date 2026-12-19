import "server-only";
import { mediaUrl } from "@/config/media";
import type { ProgramId } from "@/content/resource-taxonomy";

/*
 * The tutorials: breakdowns of individual effects, grouped by section (features/learn/categories.ts,
 * stored in the database next to them).
 * The lessons themselves live in the database (lib/server/content-store.ts, edited in /admin; the
 * first ones came from content/seed/tutorials.ts); this file is their shape. Server-only on purpose: `kinescope`, `video` and `files` are the links, and the pages hand them out
 * only to the accounts a lesson is open for (features/learn/catalog.server.ts, rules in
 * lib/access-rules.ts → canWatchTutorial). Everything else (title, description, chapters, what it
 * uses) is public: a locked lesson still shows what's inside. Copy protection (DRM, allowed
 * domains) comes with Kinescope (README → «Туториалы» → «Kinescope»).
 *
 *  - `slug` — the lesson's address (/learn/<slug>) and its key in the progress table: don't rename
 *    a published lesson, or everyone's progress on it is lost.
 *  - `intro: true` — an intro lesson, open with a free account; the rest are IDX BASE.
 *  - `duration` — seconds, shown on the card before the video loads.
 *  - `published` — "YYYY-MM-DD": the «Новые» order and the «Новое» badge (NEW_DAYS).
 *  - `chapters` — `at` in seconds from the start; the first one at 0.
 *  - `resources` — ids from content/resources.ts: «Что понадобится» links into «Ресурсы».
 *  - `poster` — the card's cover and the player's first frame (16:9 image); without it the cover is
 *    drawn from the section's tint and 3D object.
 *  - `kinescope` — the lesson's video in Kinescope: its link from «Поделиться» or the embed code
 *    (https://kinescope.io/<id>), or the id alone. The player then streams it from there.
 *  - `video` — a file of the site's own instead (the demo stand-ins, withDemoVideo below):
 *    `renditions` highest quality first, the player picks by screen width. `kinescope` wins when
 *    both are set.
 * Their order (`position` in the database) = the «По порядку» order (and the order inside a section's list).
 */

export type Chapter = { at: number; title: string };

export type TutorialVideo = {
  renditions: { label: string; src: string; minWidth: number }[];
  /** width / height; 16:9 by default. */
  aspect?: number;
  /**
   * A stand-in until the real lesson is uploaded: the page says so, and the chapters are squeezed
   * into the stand-in's own `length` (s) for whoever gets the video.
   */
  demo?: boolean;
  length?: number;
};

/** Project files, presets, footage for the lesson: open only with the lesson itself. */
export type TutorialFile = { label: string; href: string; size?: string };

export type TutorialEntry = {
  slug: string;
  /** The section's slug (lib/server/content-store.ts → getCategories). */
  section: string;
  title: string;
  /** One line on the card. */
  summary: string;
  /** «О разборе» on the lesson's page; paragraphs separated by an empty line. */
  about: string;
  intro?: boolean;
  duration: number;
  published: string;
  programs: ProgramId[];
  resources?: string[];
  chapters?: Chapter[];
  files?: TutorialFile[];
  poster?: string;
  /** Link or id of the video in Kinescope. */
  kinescope?: string;
  video?: TutorialVideo;
  /** A draft: only admins see it (in /admin and by its link); the catalog, the sitemap and the stats skip it. */
  draft?: boolean;
};

/** How long a lesson wears the «Новое» badge, days. */
export const NEW_DAYS = 21;

/*
 * ЗАГЛУШКА до настоящих уроков: урок без своего видео получает вместо него шоурил (57 с), на странице
 * урока это подписано. Урок с `kinescope` заглушку не получает. Когда все уроки будут в Kinescope —
 * удали примеры в /admin и убери withDemoVideo и DEMO_VIDEO (их зовёт lib/server/content-store.ts).
 */
const DEMO_VIDEO: TutorialVideo = {
  renditions: [
    { label: "1080p", src: mediaUrl("showreel-1080.mp4"), minWidth: 1400 },
    { label: "720p", src: mediaUrl("showreel-720.mp4"), minWidth: 0 },
  ],
  aspect: 16 / 9,
  demo: true,
  length: 57,
};
export const withDemoVideo = (lesson: TutorialEntry): TutorialEntry => (lesson.video || lesson.kinescope ? lesson : { ...lesson, video: DEMO_VIDEO });
