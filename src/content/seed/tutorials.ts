import "server-only";
import type { TutorialEntry } from "@/content/tutorials";

/*
 * The tutorials a new database starts with (lib/server/content-store.ts copies them in once): none.
 * The demo lessons the site was built with are gone; the real ones are added in /admin → «Уроки»
 * with their videos in Kinescope. Field notes: content/tutorials.ts.
 */
export const seedTutorials: TutorialEntry[] = [];
