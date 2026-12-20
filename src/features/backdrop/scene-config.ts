/*
 * Art settings of the space backdrop: one file to tune the planet, its light and the stars per
 * page and per landing block, without touching the shaders or the camera logic.
 *
 * The planet is an analytic sphere under an orthographic camera (scene-shaders.ts): a "camera
 * preset" says where its disc lands on screen (centre and radius — the camera's position and
 * distance), which part of the surface faces us (yaw / pitch / roll — the orbit around it) and how
 * it is lit. Positions are shares of the viewport, so a preset keeps its composition on any screen.
 * Portrait screens (phones, tablets held upright) take the `mobile` overrides.
 *
 * Dev: Ctrl + Alt + S opens a panel with sliders for the preset on screen (scene-panel.tsx).
 */

export type DiscSpec = {
  /** Centre, share of the viewport width (may lie off screen: 1.2 = 20 % past the right edge). */
  x?: number;
  /** Or the left edge of the disc, share of the width (then x = left + radius). */
  left?: number;
  /** Centre, share of the viewport height. */
  y?: number;
  /** Or the top of the disc (its horizon), share of the height (then y = top + radius). */
  top?: number;
  /** Radius, share of the width or of the height (the larger wins), at least `rmin` CSS px. */
  rw?: number;
  rh?: number;
  rmin?: number;
};

/** The content's darkening: a soft ellipse of the background behind the page's main blocks. */
export type MaskSpec = { x: number; y: number; rx: number; ry: number; strength: number };

export type ScenePreset = {
  disc: DiscSpec;
  /** Surface orientation, degrees: turn about the vertical axis, tilt towards us, roll in the screen plane. */
  yaw: number;
  pitch: number;
  roll: number;
  /** Where the light comes from: screen direction of the lit limb, degrees (0 right, 90 up), and how far behind the planet (larger = thinner crescent). */
  sunAngle: number;
  sunBehind: number;
  /** Brightness of the lit rock, 0–1. */
  surface: number;
  /** The glow over the limb, 0–1. */
  atmosphere: number;
  /** The thin bright line of the limb, 0–1. */
  rim: number;
  /** Stars, 0–1. */
  stars: number;
  /** Relief strength (bump), height parallax and fine detail, 0–1 each (about 1 = as designed). */
  relief: number;
  parallax: number;
  micro: number;
  /** Colour of the light: −1 cold silver-blue, 0 neutral, 1 warm gold. */
  warmth: number;
  /** Which flank of the limb turns warm: 1 the counter-clockwise one, −1 the other. */
  warmSide: number;
  /** Faint nebula tint of deep space, 0–1. */
  nebula: number;
  mask: MaskSpec;
};

export type PresetEntry = ScenePreset & { mobile?: Partial<Omit<ScenePreset, "disc" | "mask">> & { disc?: DiscSpec; mask?: MaskSpec } };

const BASE: Omit<ScenePreset, "disc" | "mask"> = {
  yaw: 0,
  pitch: 12,
  roll: 0,
  sunAngle: 100,
  sunBehind: 1.4,
  surface: 0.25,
  atmosphere: 0.45,
  rim: 0.55,
  stars: 0.16,
  relief: 1,
  parallax: 0.55,
  micro: 1,
  warmth: 0.1,
  warmSide: 1,
  nebula: 0.5,
};

const CENTRE: MaskSpec = { x: 0.5, y: 0.5, rx: 0.48, ry: 0.42, strength: 0.32 };

/**
 * The landing's blocks (data-scene on each section) and the pages. The landing follows the scroll
 * from block to block (scroll-goal.ts); a page keeps its one preset.
 */
export const scenePresets = {
  // Landing: the strongest frame. A huge planet rises behind the editor, its horizon lit from behind
  hero: {
    ...BASE,
    disc: { x: 0.5, top: 0.57, rw: 1.0, rmin: 560 },
    yaw: 4,
    pitch: 16,
    roll: -6,
    sunAngle: 104,
    sunBehind: 2.4,
    surface: 0.34,
    atmosphere: 0.7,
    rim: 0.8,
    stars: 0.26,
    parallax: 0.65,
    warmth: 0.15,
    mask: { x: 0.5, y: 0.5, rx: 0.42, ry: 0.4, strength: 0.3 },
    mobile: { disc: { x: 0.5, top: 0.76, rw: 1.5 }, atmosphere: 0.5, stars: 0.2, parallax: 0.35 },
  },
  // «Что такое IDELUXE»: calm; a thin arc low on the screen, the video and the text in the dark above it
  showcase: {
    ...BASE,
    disc: { x: 0.5, top: 0.875, rh: 2.1 },
    yaw: 22,
    pitch: 10,
    sunAngle: 93,
    sunBehind: 1.55,
    surface: 0.21,
    atmosphere: 0.43,
    rim: 0.5,
    stars: 0.16,
    parallax: 0.55,
    warmth: -0.05,
    mask: CENTRE,
    mobile: { disc: { x: 0.5, top: 0.9, rw: 1.8 }, atmosphere: 0.36, parallax: 0.3 },
  },
  // IDX PACK: the camera comes closer over the surface, the lit limb at the right edge
  pack: {
    ...BASE,
    disc: { x: 0.82, top: 0.78, rw: 0.72 },
    yaw: 48,
    pitch: 4,
    roll: 10,
    sunAngle: 78,
    sunBehind: 1.7,
    surface: 0.26,
    atmosphere: 0.45,
    rim: 0.55,
    stars: 0.16,
    relief: 1.1,
    parallax: 0.6,
    warmth: 0.25,
    mask: CENTRE,
    mobile: { disc: { x: 0.78, top: 0.87, rw: 1.15 }, atmosphere: 0.36, parallax: 0.3 },
  },
  // IDX BASE: the planet on the left, a diagonal limb, colder light; the middle stays free
  base: {
    ...BASE,
    disc: { x: -0.16, y: 0.62, rw: 0.4 },
    yaw: -52,
    pitch: 10,
    roll: 14,
    sunAngle: 56,
    sunBehind: 1.25,
    surface: 0.2,
    atmosphere: 0.38,
    rim: 0.5,
    stars: 0.15,
    parallax: 0.45,
    warmth: -0.55,
    warmSide: -1,
    mask: CENTRE,
    mobile: { disc: { x: -0.32, y: 0.86, rw: 0.7 }, atmosphere: 0.3, parallax: 0.25 },
  },
  // Reviews: on the way down, the planet sinks into the bottom left corner
  reviews: {
    ...BASE,
    disc: { x: 0.1, top: 0.9, rw: 0.62 },
    yaw: -30,
    pitch: 14,
    roll: 6,
    sunAngle: 78,
    sunBehind: 1.45,
    surface: 0.14,
    atmosphere: 0.28,
    rim: 0.4,
    stars: 0.12,
    parallax: 0.3,
    warmth: -0.25,
    mask: CENTRE,
    mobile: { disc: { x: 0.2, top: 0.94, rw: 1.1 }, atmosphere: 0.22 },
  },
  // FAQ: the calmest frame; the planet has gone under the screen, a faint glow at its bottom edge
  faq: {
    ...BASE,
    disc: { x: 0.5, top: 1.035, rw: 1.1 },
    yaw: -10,
    pitch: 20,
    sunAngle: 90,
    sunBehind: 1.6,
    surface: 0.05,
    atmosphere: 0.1,
    rim: 0.12,
    stars: 0.08,
    parallax: 0.1,
    warmth: 0,
    nebula: 0.25,
    mask: { x: 0.5, y: 0.5, rx: 0.55, ry: 0.5, strength: 0.4 },
    mobile: { disc: { x: 0.5, top: 1.04, rw: 1.6 } },
  },
  // The final call: the horizon comes back at the bottom
  cta: {
    ...BASE,
    disc: { x: 0.5, top: 0.97, rw: 1.1 },
    yaw: -4,
    pitch: 18,
    sunAngle: 92,
    sunBehind: 1.5,
    surface: 0.12,
    atmosphere: 0.3,
    rim: 0.36,
    stars: 0.12,
    parallax: 0.3,
    warmth: 0.2,
    mask: CENTRE,
    mobile: { disc: { x: 0.5, top: 0.97, rw: 1.6 }, atmosphere: 0.24 },
  },

  // Pages
  // «Тарифы»: a big dark planet past the right edge, a lit bend of the horizon top right, fading down
  pricing: {
    ...BASE,
    disc: { x: 1.2, left: 0.78, y: 0.7 },
    yaw: -36,
    pitch: 8,
    roll: 0,
    sunAngle: 122,
    sunBehind: 1.2,
    surface: 0.22,
    atmosphere: 0.62,
    rim: 0.8,
    stars: 0.14,
    parallax: 0.4,
    warmth: 0.1,
    mask: { x: 0.42, y: 0.55, rx: 0.5, ry: 0.5, strength: 0.34 },
    mobile: { disc: { x: 1.18, y: 0.96, rw: 0.56 }, sunAngle: 118, atmosphere: 0.42, stars: 0.11, parallax: 0.2 },
  },
  // «Туториалы»: the same side as the plans, quieter (lists and video)
  learn: {
    ...BASE,
    disc: { x: 1.22, left: 0.8, y: 0.7 },
    yaw: -28,
    pitch: 12,
    sunAngle: 130,
    sunBehind: 1.3,
    surface: 0.16,
    atmosphere: 0.42,
    rim: 0.5,
    stars: 0.13,
    parallax: 0.35,
    warmth: 0,
    mask: CENTRE,
    mobile: { disc: { x: 1.18, y: 0.97, rw: 0.56 }, atmosphere: 0.34, parallax: 0.2 },
  },
  // «Ресурсы»: mirrored, the planet past the left edge
  resources: {
    ...BASE,
    disc: { x: -0.22, y: 0.64, rw: 0.44 },
    yaw: 40,
    pitch: 10,
    roll: -8,
    sunAngle: 52,
    sunBehind: 1.3,
    surface: 0.17,
    atmosphere: 0.42,
    rim: 0.5,
    stars: 0.13,
    parallax: 0.35,
    warmth: -0.3,
    warmSide: -1,
    mask: CENTRE,
    mobile: { disc: { x: -0.2, y: 0.97, rw: 0.56 }, atmosphere: 0.34, parallax: 0.2 },
  },
  // The pack's page: left, lower
  packPage: {
    ...BASE,
    disc: { x: -0.18, y: 0.8, rw: 0.44 },
    yaw: 60,
    pitch: 6,
    roll: -4,
    sunAngle: 60,
    sunBehind: 1.3,
    surface: 0.18,
    atmosphere: 0.42,
    rim: 0.5,
    stars: 0.13,
    parallax: 0.35,
    warmth: 0.25,
    warmSide: -1,
    mask: CENTRE,
    mobile: { disc: { x: -0.2, y: 0.98, rw: 0.56 }, atmosphere: 0.34, parallax: 0.2 },
  },
  // «Мой IDX», the profile: a low arc like Showcase, calmer
  studio: {
    ...BASE,
    disc: { x: 0.5, top: 0.9, rh: 2.2 },
    yaw: 30,
    pitch: 14,
    sunAngle: 96,
    sunBehind: 1.6,
    surface: 0.16,
    atmosphere: 0.36,
    rim: 0.42,
    stars: 0.14,
    parallax: 0.4,
    warmth: 0.05,
    mask: CENTRE,
    mobile: { disc: { x: 0.5, top: 0.93, rw: 1.8 }, atmosphere: 0.3 },
  },
  // Sign-in, the panel, the legal documents: open space, the planet below the screen
  space: {
    ...BASE,
    disc: { x: 0.5, top: 1.12, rw: 1.1 },
    yaw: -20,
    pitch: 24,
    sunAngle: 90,
    sunBehind: 1.6,
    surface: 0.04,
    atmosphere: 0.08,
    rim: 0.1,
    stars: 0.12,
    parallax: 0.1,
    warmth: 0,
    nebula: 0.4,
    mask: CENTRE,
    mobile: { disc: { x: 0.5, top: 1.1, rw: 1.6 } },
  },
} satisfies Record<string, PresetEntry>;

export type PresetName = keyof typeof scenePresets;

/** The landing blocks in page order (data-scene on their <section>). */
export const LANDING_SCENES = ["hero", "showcase", "pack", "base", "reviews", "faq", "cta"] as const satisfies readonly PresetName[];
export type LandingScene = (typeof LANDING_SCENES)[number];

/** Screens narrower than tall take the presets' `mobile` overrides. */
export const PORTRAIT_ASPECT = 0.9;

/* ── Motion ── */
export const MOTION = {
  /** A direct move: a page switch or a menu jump to a block, ms (between them by distance). */
  flightMin: 1250,
  flightMax: 1600,
  /** The first frame after the preloader: the camera settles onto the first page, ms. */
  intro: 2400,
  /** Scroll: the camera follows the block under the middle of the screen with this lag, s. */
  follow: 0.18,
  /**
   * Scroll: where the move from a block to the next happens — while the next block's top passes
   * this far around the middle of the screen, share of the viewport height. Elsewhere the camera holds.
   */
  scrollBand: 0.18,
  /** Mid-move dimming of the planet and its glow: at most this share, for the biggest moves. */
  fade: 0.55,
} as const;

/* ── Quality profiles (lib/quality.ts → the device's level) ── */
export type SceneProfile = {
  /** Shader variant: 2 — full relief, parallax and three detail levels; 1 — two levels, no parallax. */
  shader: 1 | 2;
  /** Most device px per CSS px, at rest. */
  dpr: number;
  /** Most megapixels at rest; while moving the canvas renders at `moving` of that linear size. */
  megapixels: number;
  moving: number;
  /** Frames per second while moving, at most. */
  fps: number;
  /** Share of the stars kept. */
  starDensity: number;
};

export const PROFILES: Record<"high" | "medium" | "mobile", SceneProfile> = {
  high: { shader: 2, dpr: 1.5, megapixels: 4.2, moving: 0.72, fps: 60, starDensity: 1 },
  medium: { shader: 1, dpr: 1.25, megapixels: 2.4, moving: 0.62, fps: 45, starDensity: 0.85 },
  mobile: { shader: 1, dpr: 1.25, megapixels: 1.6, moving: 0.6, fps: 30, starDensity: 0.6 },
};

/** The surface's height map (IDX ORBIT KIT → mineral.webp, 1024², tileable), and the static frames. */
export const ROCK_MAP = "/backdrop/rock-height.webp?v=1";
export const STILLS_VERSION = 1;
