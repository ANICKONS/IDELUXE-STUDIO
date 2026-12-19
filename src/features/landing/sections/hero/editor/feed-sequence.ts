/**
 * «Шоурил Edits» and «Шоурил Reels» as sequences: the videos of content/edits.ts stand on the
 * timeline one after another, like clips. The playhead's position on it picks the video and the
 * time inside it, so scrubbing the timeline switches the videos.
 */
import { feedMedia, type Reel } from "@/config/media";
import { edits, reels, softwareName, type Edit } from "@/content/edits";

export type FeedKind = "edits" | "reels";
export type FeedItem = Edit & { start: number; end: number; src: string; poster: string };

export type Feed = {
  kind: FeedKind;
  /** «Edits» / «Reels»: panel titles («Проект · Edits», «Программа: Reels»). */
  label: string;
  items: FeedItem[];
  /** Length of the whole sequence, seconds. */
  total: number;
  /** width / height of every video in it */
  aspect: number;
  ratio: string;
  /** SVG paths (viewBox 0 0 100 20) of each video's audio on A1. */
  waveforms: string[];
};

function buildFeed(kind: FeedKind, label: string, list: Edit[], aspect: number, ratio: string): Feed {
  let start = 0;
  const items = list.map((edit) => {
    const item = { ...edit, start, end: start + edit.duration, ...feedMedia(kind, edit.video) };
    start = item.end;
    return item;
  });
  const seed = kind === "edits" ? 11 : 1;
  return { kind, label, items, total: start, aspect, ratio, waveforms: items.map((_, i) => waveformPath(seed + i)) };
}

export const editsFeed = buildFeed("edits", "Edits", edits, 16 / 9, "16:9");
export const reelsFeed = buildFeed("reels", "Reels", reels, 9 / 16, "9:16");

/** Index of the video under sequence time `t` (clamped to the first / last one). */
export function feedIndexAt(feed: Feed, t: number) {
  for (let i = 0; i < feed.items.length; i++) if (t < feed.items[i].end) return i;
  return Math.max(0, feed.items.length - 1);
}

/**
 * Where item `i` stands relative to the current one in a looped feed: 0 — the current one, ±1 —
 * its neighbours, … The feed wraps around, so after the last video comes the first one.
 */
export function feedOffset(i: number, current: number, count: number) {
  let o = (((i - current) % count) + count) % count;
  if (o > Math.floor(count / 2)) o -= count;
  return o;
}

/** The player window (features/reel) for a video of the feed, with sound. */
export function feedReel(feed: Feed, item: FeedItem): Reel {
  return {
    id: `${feed.kind}:${item.id}`,
    title: item.title,
    subtitle: `${item.author} · ${softwareName[item.software]}`,
    aspect: feed.aspect,
    fps: 24,
    duration: item.duration,
    poster: item.poster,
    renditions: [{ label: "HD", src: item.src, minWidth: 0 }],
  };
}

/** Deterministic noise (the same on the server and in the browser). */
function hash(n: number) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

/** A video's audio on A1: beats with a few accents of its own. */
function waveformPath(seed: number, samples = 72) {
  const top: string[] = [];
  const bottom: string[] = [];
  for (let i = 0; i <= samples; i++) {
    const beat = Math.exp(-((i % 9) / 9) * 4) * 0.5;
    let amp = 0.2 + 0.22 * hash(seed * 31 + i) + beat;
    if (hash(seed * 7 + Math.floor(i / 9)) > 0.72 && i % 9 < 2) amp += 0.25;
    amp = Math.min(0.95, amp);
    const x = ((i / samples) * 100).toFixed(2);
    top.push(`${x},${(10 - amp * 9.5).toFixed(2)}`);
    bottom.unshift(`${x},${(10 + amp * 9.5).toFixed(2)}`);
  }
  return `M${top.join(" L")} L${bottom.join(" L")} Z`;
}
