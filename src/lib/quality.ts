/*
 * Render quality for the device (README → «Производительность»): `high`, `medium` or `low`, on
 * <html data-quality> for the CSS and here for the JS.
 *
 * The site is heavy on the GPU: a full-screen WebGL planet, star and snow canvases, and glass panels
 * that re-blur that moving backdrop on every frame. A discrete graphics card does it all at the
 * display's rate; integrated graphics and software rendering can't. So:
 *  - a first guess from the GPU's name (WebGL renderer string), the CPU cores and the memory:
 *    software rendering → low, integrated graphics or a small machine → medium, otherwise high;
 *  - then the backdrop's frames are watched (lib/frame-clock.ts → space-scene.tsx reports how late
 *    they come) and so are long main-thread frames; a device that can't keep up steps down a level
 *    (never back up within the visit). The level reached is remembered for two weeks, so the next
 *    visit starts there.
 * What each level changes: QUALITY below (canvas resolution, backdrop frame rates, the planet's
 * map, the editor's scopes), and in CSS (styles/components.css → «Quality»): lighter blur on medium,
 * no backdrop blur and denser glass on low, no film grain below high, no snowfall on low.
 */

export type Quality = "high" | "medium" | "low";

const ORDER: Quality[] = ["high", "medium", "low"];

export const QUALITY: Record<
  Quality,
  {
    /** Backdrop canvases: most device px per CSS px, and most megapixels per canvas. */
    dpr: number;
    megapixels: number;
    /** Backdrop frame rates while something moves / at rest. */
    busyFps: number;
    idleFps: number;
    /** Width of the planet's surface map (power of two), at most. */
    map: number;
    /** Hero editor's live scopes: video frames read back per second (each readback stalls the GPU a little). */
    scopeFps: number;
  }
> = {
  // Moving on a fast GPU: every refresh up to 120 Hz (a 144 Hz screen gets all 144, a 240 Hz one every second)
  high: { dpr: 1.5, megapixels: 3.7, busyFps: 120, idleFps: 30, map: 4096, scopeFps: 15 },
  medium: { dpr: 1, megapixels: 2.1, busyFps: 60, idleFps: 30, map: 2048, scopeFps: 6 },
  low: { dpr: 0.75, megapixels: 1.2, busyFps: 30, idleFps: 24, map: 1024, scopeFps: 3 },
};

/** Where the level is remembered (also read by the boot script before the first paint), and for how long. */
export const QUALITY_KEY = "idx:quality";
const REMEMBER_MS = 14 * 24 * 3600 * 1000;

let current: Quality = "high";
let started = false;
const listeners = new Set<() => void>();

export const readQuality = (): Quality => current;

export function subscribeQuality(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

const lower = (a: Quality, b: Quality): Quality => (ORDER.indexOf(a) >= ORDER.indexOf(b) ? a : b);

function apply(q: Quality, remember: boolean) {
  if (q === current && started) return;
  current = q;
  document.documentElement.dataset.quality = q;
  if (remember) {
    try {
      localStorage.setItem(QUALITY_KEY, JSON.stringify({ q, at: Date.now() }));
    } catch {
      /* private mode: just this visit */
    }
  }
  listeners.forEach((l) => l());
}

/** The level a GPU, CPU and memory suggest before anything has been measured. */
function guess(renderer: string | null): Quality {
  if (renderer === null) return "low"; // no WebGL at all
  if (/swiftshader|llvmpipe|softpipe|software|basic render|microsoft basic/i.test(renderer)) return "low";
  const nav = navigator as Navigator & { deviceMemory?: number };
  let q: Quality = "high";
  // Integrated graphics (Intel's, AMD's in Ryzen, phones' and tablets'); Intel Arc and Apple's own are fast enough
  if (/intel|iris|uhd|hd graphics|mali|adreno|powervr|radeon\(tm\) graphics|radeon vega|vega \d+ graphics/i.test(renderer) && !/\barc\b/i.test(renderer)) q = "medium";
  if ((navigator.hardwareConcurrency || 8) <= 4 || (nav.deviceMemory ?? 8) <= 4) q = lower(q, "medium");
  return q;
}

function remembered(): Quality | null {
  try {
    const raw = JSON.parse(localStorage.getItem(QUALITY_KEY) ?? "null") as { q?: Quality; at?: number } | null;
    if (raw?.q && ORDER.includes(raw.q) && Date.now() - (raw.at ?? 0) < REMEMBER_MS) return raw.q;
  } catch {
    /* nothing remembered */
  }
  return null;
}

/**
 * Sets the level once, from the GPU's WebGL renderer string (null: no WebGL) and what an earlier
 * visit measured; later calls only return it. Called by the backdrop as it creates the planet.
 */
export function initQuality(renderer: string | null): Quality {
  if (started) return current;
  const saved = remembered();
  const q = saved ? lower(guess(renderer), saved) : guess(renderer);
  apply(q, false);
  started = true;
  watchLongFrames();
  return q;
}

/** The renderer string of a WebGL context (unmasked where the browser allows it). */
export function rendererOf(gl: WebGLRenderingContext): string {
  const info = gl.getExtension("WEBGL_debug_renderer_info");
  return String(info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
}

function stepDown() {
  const i = ORDER.indexOf(current);
  if (i < ORDER.length - 1) apply(ORDER[i + 1], true);
  lateness.length = 0;
  strikes = 0;
  calmUntil = performance.now() + COOLDOWN;
}

/* ── Watching the frames ── */

/** Frames measured per verdict; how much later than asked they may come on average; quiet time after a change, ms. */
const WINDOW = 75;
const TOO_SLOW = 1.6;
const COOLDOWN = 5000;
/** After the page comes in (loading, the preloader, the camera's flight down), frames don't count, ms. */
const SETTLE = 2500;

const lateness: number[] = [];
let calmUntil = 0;
/** Slow windows in a row: two (about five seconds of steady slowness) step the level down. */
let strikes = 0;

const booting = () => document.documentElement.hasAttribute("data-boot") || document.visibilityState !== "visible";

/**
 * The backdrop got a frame `gap` ms after the previous one, having asked for one every `expected`
 * ms. A gap far over is a pause (hidden tab, a stall while loading), not a slow device: ignored.
 */
export function reportFrame(gap: number, expected: number) {
  if (!started || current === "low") return;
  const now = performance.now();
  if (booting()) {
    calmUntil = Math.max(calmUntil, now + SETTLE);
    return;
  }
  if (now < calmUntil || gap > 400 || expected <= 0) return;
  lateness.push(gap / expected);
  if (lateness.length < WINDOW) return;
  const sorted = [...lateness].sort((a, b) => a - b);
  lateness.length = 0;
  // The median: one stall doesn't count, steady slowness does
  if (sorted[Math.floor(sorted.length / 2)] <= TOO_SLOW) strikes = 0;
  else if (++strikes >= 2) stepDown();
}

/** Main-thread frames over 80 ms (a slow CPU, not the GPU): 6 in 10 seconds step the level down. */
function watchLongFrames() {
  if (typeof PerformanceObserver === "undefined" || !PerformanceObserver.supportedEntryTypes?.includes("long-animation-frame")) return;
  const hits: number[] = [];
  new PerformanceObserver((list) => {
    const now = performance.now();
    if (current === "low" || booting() || now < calmUntil) return;
    for (const e of list.getEntries()) if (e.duration > 80) hits.push(e.startTime);
    while (hits.length && hits[0] < now - 10_000) hits.shift();
    if (hits.length >= 6) {
      hits.length = 0;
      stepDown();
    }
  }).observe({ type: "long-animation-frame", buffered: false });
}

/**
 * Device px per CSS px for a full-screen backdrop canvas of `width` × `height` CSS px: the screen's
 * own ratio, capped by the level (and by its pixel budget, so a 4K screen doesn't get a 4K canvas).
 * Phones: at most 1.
 */
export function canvasScale(width: number, height: number): number {
  const { dpr, megapixels } = QUALITY[current];
  const budget = Math.sqrt((megapixels * 1e6) / Math.max(1, width * height));
  return Math.max(0.5, Math.min(window.devicePixelRatio || 1, width < 768 ? 1 : dpr, budget));
}
