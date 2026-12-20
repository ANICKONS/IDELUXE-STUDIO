/*
 * The device's render level (README → «Производительность»): `high`, `medium` or `low`, on
 * <html data-quality> for the CSS and here for the JS. Guessed once from the GPU's name (WebGL
 * renderer string), the CPU cores and the memory: software rendering → low, integrated graphics or
 * a small machine → medium, otherwise high. It doesn't change during a visit and nothing measures
 * frames to lower it: the space backdrop renders only while it moves (features/backdrop), so a
 * busy moment can't make the site blurry for days. The guess is remembered so the next visit's
 * first paint already has it (features/preloader/boot-script.tsx).
 *
 * What a level changes: the backdrop's shader and resolution (features/backdrop/scene-config.ts →
 * PROFILES; `low` gets the static frames), the hero editor's live scopes (scopeFps below), and in CSS
 * (styles/components.css → «Quality»): lighter blur on medium, no backdrop blur and denser glass on low.
 */

export type Quality = "high" | "medium" | "low";

export const QUALITY: Record<Quality, { /** Hero editor's live scopes: video frames read back per second. */ scopeFps: number }> = {
  high: { scopeFps: 15 },
  medium: { scopeFps: 6 },
  low: { scopeFps: 3 },
};

/** Where the guess is remembered (read by the boot script before the first paint). */
export const QUALITY_KEY = "idx:quality";

let current: Quality = "high";
let started = false;
const listeners = new Set<() => void>();

export const readQuality = (): Quality => current;

export function subscribeQuality(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

const lower = (a: Quality, b: Quality): Quality => (["high", "medium", "low"].indexOf(a) >= ["high", "medium", "low"].indexOf(b) ? a : b);

/** The level a GPU, CPU and memory suggest. */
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

/** Sets the level once from the GPU's WebGL renderer string (null: no WebGL); later calls only return it. */
export function initQuality(renderer: string | null): Quality {
  if (started) return current;
  started = true;
  const q = guess(renderer);
  current = q;
  document.documentElement.dataset.quality = q;
  try {
    localStorage.setItem(QUALITY_KEY, q);
  } catch {
    /* private mode: just this visit */
  }
  listeners.forEach((l) => l());
  return q;
}

/** The renderer string of a WebGL context (unmasked where the browser allows it). */
export function rendererOf(gl: WebGLRenderingContext | WebGL2RenderingContext): string {
  const info = gl.getExtension("WEBGL_debug_renderer_info");
  return String(info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
}
