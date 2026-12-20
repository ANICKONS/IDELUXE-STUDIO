import { routes } from "@/config/routes";
import { MOTION, scenePresets, type PresetEntry, type PresetName, type SceneProfile } from "@/features/backdrop/scene-config";
import { createRenderer, type RendererStatus } from "@/features/backdrop/scene-renderer";
import { difference, flightDuration, mixState, resolve, travel, transition, type Flight, type SceneState } from "@/features/backdrop/scene-state";
import { createScrollGoal } from "@/features/backdrop/scroll-goal";

/*
 * The camera and the frames (CameraController + RenderScheduler).
 *
 * Two ways the camera moves:
 *  - follow: on the landing the goal comes from the scroll (scroll-goal.ts) and the camera eases
 *    onto it (MOTION.follow); on other pages the goal is the page's preset;
 *  - flight: a direct move of 1.25–1.6 s — a page switch, a menu jump to a landing block, the
 *    intro after the preloader. It starts from where the camera actually is (a new flight mid-way
 *    simply turns), dims the planet mid-way, and hands back to the follow once it lands.
 *
 * Frames only while something changes: a flight, the follow catching up, a resize. At rest the
 * loop stops (no requestAnimationFrame at all) and the last frame stays on the canvas. While
 * moving, frames are capped (profile.fps) and drawn at a lower resolution (profile.moving, lowered
 * further for this visit if they come late); once it settles, one frame at full resolution.
 * Paused while the tab is hidden or a video with sound plays (`hold`).
 */

const DEFAULT_PAGE: PresetName = "studio";
/** Closer than this to its goal (px, scene-state.ts → difference), the camera simply lands: the last sub-pixel steps would only cost frames. */
const SETTLED = 0.75;

/** The page's preset (the landing's blocks have their own, scroll-goal.ts). */
export function routePreset(pathname: string): PresetName {
  if (pathname.startsWith(routes.pricing)) return "pricing";
  if (pathname.startsWith(routes.learn)) return "learn";
  if (pathname.startsWith(routes.resources)) return "resources";
  if (pathname.startsWith(routes.pack)) return "packPage";
  if (pathname.startsWith(routes.login) || pathname.startsWith(routes.admin.overview)) return "space";
  if (Object.values(routes.legal).some((p) => pathname.startsWith(p))) return "space";
  return DEFAULT_PAGE;
}

/** Landing anchors (config/routes → landingAnchors) → their blocks' presets. */
const ANCHOR_SCENES: Record<string, PresetName> = { top: "hero", showcase: "showcase", pack: "pack", base: "base", reviews: "reviews", faq: "faq" };

export type SceneController = {
  readonly status: RendererStatus;
  /** The page switched (or is about to: a link was clicked). `fly`: a direct flight, else a cut. */
  route(pathname: string, fly: boolean): void;
  /** A menu link to a block of this page. */
  jump(anchor: string): void;
  /** The first appearance after the preloader. */
  intro(): void;
  /** Videos with sound: no frames meanwhile. */
  hold(on: boolean): void;
  /** Something the goal depends on changed (scroll, layout). */
  invalidate(): void;
  /** The flight under way (for the new page's entrance), or null. */
  readonly flight: (Flight & { to: SceneState }) | null;
  /** Viewport the scene draws for, CSS px. */
  readonly size: { w: number; h: number };
  /** Dev panel: the preset on screen, and live edits of it. */
  readonly presetOnScreen: PresetName;
  override(name: PresetName, entry: PresetEntry | null): void;
  /** Frames sent to the GPU so far (the dev panel and the checks read it). */
  readonly frames: number;
  dispose(): void;
};

export function createSceneController(
  canvas: HTMLCanvasElement,
  profile: SceneProfile,
  opts: { reduced: boolean; coarse: boolean; introPending: boolean; onFirstFrame: () => void; onStatus: (s: RendererStatus) => void; onFlying: (on: boolean) => void },
): SceneController | null {
  // Scheduler state first: the callbacks below may run while this function is still setting up
  let firstDrawn = false;
  let held = false;
  let raf = 0;
  let last = 0;
  let lastDraw = 0;
  /** The last frame was a low-resolution moving one: a sharp one is owed once it settles. */
  let owesSharp = false;
  let dirty = true;
  let frames = 0;
  let movingScale = profile.moving;
  let late = 0;

  const renderer = createRenderer(canvas, profile.shader, (s) => {
    opts.onStatus(s);
    // After a lost context, the first frame again hands over from the static one
    if (s === "lost") firstDrawn = false;
    if (s === "ready") {
      dirty = true;
      invalidate();
    }
  });
  if (!renderer) return null;

  // Dev: ?scene=<preset> shows that preset on any page (tuning, the static frames: tools/scene-stills.mjs)
  const asked = process.env.NODE_ENV === "development" ? new URLSearchParams(window.location.search).get("scene") : null;
  const forced = asked && asked in scenePresets ? (asked as PresetName) : null;
  if (forced) opts.introPending = false;

  const overrides = new Map<PresetName, PresetEntry>();
  const entry = (name: PresetName): PresetEntry => overrides.get(name) ?? scenePresets[name];

  let w = window.innerWidth;
  let h = window.innerHeight;
  let page: PresetName = DEFAULT_PAGE;
  let pathname = "";
  /** Resolved presets for the current viewport. */
  const cache = new Map<PresetName, SceneState>();
  const presetState = (name: PresetName): SceneState => {
    let s = cache.get(name);
    if (!s) cache.set(name, (s = resolve(entry(name), w, h)));
    return s;
  };

  const scroll = createScrollGoal(() => invalidate());
  const goalState = resolve(entry(DEFAULT_PAGE), w, h);
  /** The camera's goal right now: the landing block(s) by the scroll, or the page's preset. */
  const goal = (): SceneState => {
    if (forced) return Object.assign(goalState, presetState(forced));
    // The landing's blocks count only on "/" (a click away from the landing already heads for the next page)
    const landing = pathname === routes.home && scroll.goal(window.scrollY, w, h, presetState, goalState, opts.reduced);
    if (!landing) Object.assign(goalState, presetState(page));
    return goalState;
  };

  let state: SceneState = { ...goal() };
  let flight: (Flight & { target: () => SceneState; to: SceneState }) | null = null;
  let introPending = opts.introPending && !opts.reduced;
  /** Where the intro starts from: the first page's frame, lower and dark. */
  const introFrom = (): SceneState => {
    const g = goal();
    return { ...g, y: g.y + h * 0.2, r: g.r * 1.04, surface: 0, atmosphere: g.atmosphere * 0.15, rim: 0, stars: g.stars * 0.4 };
  };
  if (introPending) state = introFrom();

  const stillScale = () => {
    const budget = Math.sqrt((profile.megapixels * 1e6) / Math.max(1, w * h));
    return Math.max(0.5, Math.min(window.devicePixelRatio || 1, profile.dpr, budget));
  };

  const paused = () => held || document.hidden || renderer.status !== "ready";

  const startFlight = (target: () => SceneState, duration?: number) => {
    const to = target();
    const d = duration ?? flightDuration(state, to, w, h);
    flight = { from: { ...state }, start: performance.now(), duration: d, target, to: { ...to } };
    opts.onFlying(true);
    invalidate();
  };
  const endFlight = () => {
    if (!flight) return;
    flight = null;
    opts.onFlying(false);
  };

  /** Moves the camera to `now`; true while it is still on its way. */
  const advance = (now: number): boolean => {
    // The first step after rest: one nominal frame (no jump over the time spent at rest)
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
    last = now;
    if (introPending) return false;
    if (flight) {
      const target = flight.target();
      flight.to = target;
      const t = (now - flight.start) / flight.duration;
      if (t >= 1) {
        state = { ...target };
        endFlight();
        return difference(state, goal()) > SETTLED;
      }
      state = transition(flight.from, target, t, w, h, state);
      return true;
    }
    const g = goal();
    if (difference(state, g) <= SETTLED) {
      if (difference(state, g) > 0) {
        Object.assign(state, g);
        dirty = true;
      }
      return false;
    }
    if (opts.reduced) {
      Object.assign(state, g);
      dirty = true;
      return false;
    }
    mixState(state, g, 1 - Math.exp(-dt / MOTION.follow), state);
    return true;
  };

  const draw = (scale: number) => {
    if (!renderer.draw(state, w, h, scale, profile.starDensity)) return;
    frames++;
    if (!firstDrawn) {
      firstDrawn = true;
      opts.onFirstFrame();
    }
  };

  const tick = (now: number) => {
    raf = 0;
    if (paused()) return;
    const moving = advance(now);
    if (moving) {
      // Capped while moving (a 144 Hz screen doesn't get 144 renders)
      if (lastDraw && now - lastDraw < 1000 / profile.fps - 1.5) {
        raf = requestAnimationFrame(tick);
        return;
      }
      // Frames coming much later than asked: a lower moving resolution for the rest of the visit
      if (lastDraw && now - lastDraw > (1000 / profile.fps) * 1.8 && now - lastDraw < 250) {
        if (++late > 12 && movingScale > 0.42) {
          movingScale *= 0.85;
          late = 0;
        }
      } else late = Math.max(0, late - 1);
      lastDraw = now;
      draw(stillScale() * movingScale);
      owesSharp = true;
      raf = requestAnimationFrame(tick);
      return;
    }
    lastDraw = 0;
    last = 0;
    if (dirty || owesSharp) {
      draw(stillScale());
      dirty = false;
      owesSharp = false;
    }
  };

  function invalidate() {
    if (!raf && !paused()) raf = requestAnimationFrame(tick);
  }

  // Only the landing's camera depends on the scroll: elsewhere scrolling costs no frames
  const onScroll = () => {
    if (pathname === routes.home && scroll.active) invalidate();
  };
  let resizeFrame = 0;
  const onResize = () => {
    cancelAnimationFrame(resizeFrame);
    resizeFrame = requestAnimationFrame(() => {
      const nw = window.innerWidth;
      const nh = window.innerHeight;
      // Phones: the URL bar showing/hiding changes the height while scrolling — the canvas simply
      // stretches a little instead of a new frame mid-scroll
      if (nw === w && (nh === h || (opts.coarse && Math.abs(nh - h) < 160))) return;
      w = nw;
      h = nh;
      cache.clear();
      // A resize never animates: the frame for the new size at once
      if (flight) endFlight();
      if (!introPending) state = { ...goal() };
      dirty = true;
      invalidate();
    });
  };
  const onVisibility = () => {
    if (document.hidden) {
      // Back later: no half-done flight to resume
      if (flight) {
        state = { ...flight.target() };
        endFlight();
      }
      cancelAnimationFrame(raf);
      raf = 0;
    } else invalidate();
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onResize);
  document.addEventListener("visibilitychange", onVisibility);

  return {
    get status() {
      return renderer.status;
    },
    get flight() {
      return flight;
    },
    get size() {
      return { w, h };
    },
    get frames() {
      return frames;
    },
    get presetOnScreen() {
      if (forced) return forced;
      return pathname === routes.home && scroll.active ? (scroll.current ?? "hero") : page;
    },

    route(next, fly) {
      const nextPage = routePreset(next);
      const same = next === pathname;
      pathname = next;
      page = nextPage;
      // The new page's blocks are in the DOM now (a layout effect) or soon (a click)
      scroll.refresh();
      if (same) return;
      if (introPending) {
        // Under the preloader: the intro will start from this page's frame
        state = introFrom();
        dirty = true;
        return invalidate();
      }
      if (!fly || opts.reduced || paused()) {
        endFlight();
        state = { ...goal() };
        dirty = true;
        invalidate();
        return;
      }
      startFlight(goal);
    },

    jump(anchor) {
      const scene = ANCHOR_SCENES[anchor];
      if (!scene || pathname !== routes.home || !scroll.active || introPending) return;
      if (opts.reduced || paused()) {
        dirty = true;
        return invalidate();
      }
      startFlight(() => presetState(scene));
    },

    intro() {
      if (!introPending) return;
      introPending = false;
      if (opts.reduced) {
        state = { ...goal() };
        dirty = true;
        return invalidate();
      }
      state = introFrom();
      startFlight(goal, MOTION.intro);
    },

    hold(on) {
      if (held === on) return;
      held = on;
      if (on) {
        if (flight) {
          state = { ...flight.target() };
          endFlight();
        }
        cancelAnimationFrame(raf);
        raf = 0;
      } else {
        dirty = true;
        invalidate();
      }
    },

    invalidate,

    override(name, value) {
      if (value) overrides.set(name, value);
      else overrides.delete(name);
      cache.clear();
      dirty = true;
      invalidate();
    },

    dispose() {
      cancelAnimationFrame(raf);
      cancelAnimationFrame(resizeFrame);
      endFlight();
      scroll.dispose();
      renderer.dispose();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      document.removeEventListener("visibilitychange", onVisibility);
    },
  };
}

/** How big a move a flight is, 0–1 (the page entrance's drift scales with it). */
export const flightTravel = (f: Flight & { to: SceneState }, w: number, h: number) => travel(f.from, f.to, w, h);
