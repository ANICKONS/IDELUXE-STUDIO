import { MOTION, PORTRAIT_ASPECT, type DiscSpec, type MaskSpec, type PresetEntry, type ScenePreset } from "@/features/backdrop/scene-config";

/*
 * Camera presets → the numbers the renderer draws (SceneState), and the moves between them:
 * a plain mix (the scroll's follow), a transition with the mid-move dimming (from block to block,
 * and the direct flights of page switches and menu jumps).
 */

export type SceneState = {
  /** Planet disc: centre and radius, viewport CSS px. */
  x: number;
  y: number;
  r: number;
  /** Surface orientation, rad. */
  yaw: number;
  pitch: number;
  roll: number;
  /** Lit limb direction on screen, rad, and how far behind the planet the light is. */
  sunAngle: number;
  sunBehind: number;
  surface: number;
  atmosphere: number;
  rim: number;
  stars: number;
  relief: number;
  parallax: number;
  micro: number;
  warmth: number;
  warmSide: number;
  nebula: number;
  /** Content darkening: centre and radii, viewport shares; strength 0–1. */
  maskX: number;
  maskY: number;
  maskRx: number;
  maskRy: number;
  maskStrength: number;
};

const DEG = Math.PI / 180;

export const isPortrait = (w: number, h: number) => w / Math.max(1, h) < PORTRAIT_ASPECT;

/** The preset for this screen: portrait screens take its `mobile` overrides. */
export function presetFor(entry: PresetEntry, w: number, h: number): ScenePreset {
  if (!entry.mobile || !isPortrait(w, h)) return entry;
  return { ...entry, ...entry.mobile, disc: entry.mobile.disc ?? entry.disc, mask: entry.mobile.mask ?? entry.mask };
}

export function placeDisc(d: DiscSpec, w: number, h: number): { x: number; y: number; r: number } {
  let r = Math.max(d.rw !== undefined ? d.rw * w : 0, d.rh !== undefined ? d.rh * h : 0);
  // A disc given by its centre and its left edge
  if (!r && d.left !== undefined && d.x !== undefined) r = (d.x - d.left) * w;
  if (!r && d.top !== undefined && d.y !== undefined) r = (d.y - d.top) * h;
  r = Math.max(r, d.rmin ?? 0, 1);
  const x = d.x !== undefined ? d.x * w : (d.left ?? 0) * w + r;
  const y = d.y !== undefined ? d.y * h : (d.top ?? 0) * h + r;
  return { x, y, r };
}

export function resolve(entry: PresetEntry, w: number, h: number): SceneState {
  const p = presetFor(entry, w, h);
  const disc = placeDisc(p.disc, w, h);
  const m: MaskSpec = p.mask;
  return {
    ...disc,
    yaw: p.yaw * DEG,
    pitch: p.pitch * DEG,
    roll: p.roll * DEG,
    sunAngle: p.sunAngle * DEG,
    sunBehind: p.sunBehind,
    surface: p.surface,
    atmosphere: p.atmosphere,
    rim: p.rim,
    stars: p.stars,
    relief: p.relief,
    parallax: p.parallax,
    micro: p.micro,
    warmth: p.warmth,
    warmSide: p.warmSide,
    nebula: p.nebula,
    maskX: m.x,
    maskY: m.y,
    maskRx: m.rx,
    maskRy: m.ry,
    maskStrength: m.strength,
  };
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** Shortest way round between two angles. */
const lerpAngle = (a: number, b: number, t: number) => {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
};

const KEYS = Object.keys({
  x: 0, y: 0, r: 0, yaw: 0, pitch: 0, roll: 0, sunAngle: 0, sunBehind: 0, surface: 0, atmosphere: 0, rim: 0, stars: 0, relief: 0, parallax: 0, micro: 0,
  warmth: 0, warmSide: 0, nebula: 0, maskX: 0, maskY: 0, maskRx: 0, maskRy: 0, maskStrength: 0,
} satisfies SceneState) as (keyof SceneState)[];

/** Plain mix (the radius in log space, so a zoom reads even); into `out` when given. */
export function mixState(a: SceneState, b: SceneState, t: number, out: SceneState = { ...a }): SceneState {
  // Read before writing: `out` may be `a` itself
  const sunAngle = lerpAngle(a.sunAngle, b.sunAngle, t);
  const r = Math.exp(lerp(Math.log(a.r), Math.log(b.r), t));
  for (const k of KEYS) out[k] = lerp(a[k], b[k], t);
  out.sunAngle = sunAngle;
  out.r = r;
  return out;
}

/** How big a move is, 0 (nothing) to 1 (across the screen): the dimming and the duration scale with it. */
export function travel(a: SceneState, b: SceneState, w: number, h: number): number {
  return Math.min(1, Math.hypot((b.x - a.x) / w, (b.y - a.y) / h) * 0.8 + Math.abs(Math.log(b.r / a.r)) * 0.35 + Math.abs(b.yaw - a.yaw) * 0.12);
}

/** Smootherstep. */
export const ease = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);

/**
 * A move from `a` to `b` at progress `t` (0–1, eased here): the camera's path, and mid-way the
 * planet and its glow dim (MOTION.fade × the size of the move), so the moving object draws less
 * attention than the page.
 */
export function transition(a: SceneState, b: SceneState, t: number, w: number, h: number, out?: SceneState): SceneState {
  const e = ease(Math.min(1, Math.max(0, t)));
  const s = mixState(a, b, e, out);
  const gain = 1 - MOTION.fade * travel(a, b, w, h) * Math.sin(Math.PI * e);
  s.surface *= gain;
  s.atmosphere *= gain;
  s.rim *= gain;
  s.stars *= 1 - (1 - gain) * 0.4;
  return s;
}

/** Largest difference between two states that would show (px, rad, levels): below ~0.15 nothing moves. */
export function difference(a: SceneState, b: SceneState): number {
  return Math.max(
    Math.abs(a.x - b.x),
    Math.abs(a.y - b.y),
    Math.abs(a.r - b.r),
    (Math.abs(a.yaw - b.yaw) + Math.abs(a.pitch - b.pitch) + Math.abs(a.roll - b.roll)) * a.r,
    Math.abs(a.sunAngle - b.sunAngle) * 200,
    (Math.abs(a.surface - b.surface) + Math.abs(a.atmosphere - b.atmosphere) + Math.abs(a.rim - b.rim) + Math.abs(a.stars - b.stars)) * 120,
    Math.abs(a.maskStrength - b.maskStrength) * 120,
  );
}

export type Flight = {
  from: SceneState;
  start: number;
  duration: number;
};

/** A direct flight's duration, ms: longer for a longer way. */
export function flightDuration(a: SceneState, b: SceneState, w: number, h: number): number {
  return Math.round(lerp(MOTION.flightMin, MOTION.flightMax, travel(a, b, w, h)));
}
