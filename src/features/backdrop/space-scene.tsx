"use client";

import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { PROFILES, scenePresets, STILLS_VERSION, type PresetName, type SceneProfile } from "@/features/backdrop/scene-config";
import { createSceneController, flightTravel, routePreset, type SceneController } from "@/features/backdrop/scene-controller";
import { markBackdropReady, readBootPhase, subscribeBoot } from "@/lib/boot";
import { waitForGpu } from "@/lib/gpu-gate";
import { subscribeLeave } from "@/lib/page-leave";
import { initQuality, rendererOf } from "@/lib/quality";
import { subscribeSceneJump } from "@/lib/scene-jump";
import { holdArrival } from "@/lib/transit-hold";
import { readVideoHold, subscribeVideoHold } from "@/lib/video-hold";

/*
 * «Space» behind the whole site (SpaceScene): one WebGL 2 canvas with the stars, the planet and its
 * atmosphere (scene-renderer.ts), one camera for the whole visit (scene-controller.ts). This file
 * wires it to the site: the first appearance after the preloader, page switches (the flight starts
 * on the click, PageTransitions), menu jumps to landing blocks, videos with sound (no frames
 * meanwhile), and times the new page's entrance (`.arrive`) to the flight.
 *
 * Until the first WebGL frame — and for good without WebGL 2 or on the lowest level — a static
 * frame of the same composition is shown (public/backdrop/still-*.webp, rendered by this scene:
 * tools/scene-stills.mjs); the live canvas fades in over it.
 */

/** Share of a flight when the new page's blocks start coming in, and when they've landed. */
const ARRIVE_START = 0.28;
const ARRIVE_END = 0.9;
/** Shortest entrance, ms (a late page still eases in instead of popping). */
const ARRIVE_MIN = 500;
/** After the entrance, ms: the stagger of the first blocks; then the new page's videos and loops start (lib/transit-hold.ts). */
const ARRIVE_TAIL = 240;

/** The static frame for a preset: the closest of the rendered ones. */
const STILL_OF: Record<PresetName, string> = {
  hero: "hero",
  showcase: "showcase",
  pack: "showcase",
  base: "base",
  reviews: "showcase",
  faq: "faq",
  cta: "showcase",
  pricing: "pricing",
  learn: "pricing",
  resources: "base",
  packPage: "base",
  studio: "showcase",
  space: "faq",
};
const stillUrl = (name: PresetName) => `/backdrop/still-${STILL_OF[name]}.webp?v=${STILLS_VERSION}`;

/** Dev only: the tuning panel (Ctrl + Alt + S), never in the production bundle. */
const ScenePanel = process.env.NODE_ENV === "development" ? dynamic(() => import("@/features/backdrop/scene-panel").then((m) => m.ScenePanel), { ssr: false }) : null;

function pickProfile(level: "high" | "medium" | "low"): SceneProfile | null {
  if (level === "low") return null;
  const coarse = window.matchMedia("(pointer: coarse)").matches;
  if (coarse && Math.min(window.screen.width, window.screen.height) < 820) return PROFILES.mobile;
  return level === "high" ? PROFILES.high : PROFILES.medium;
}

export function SpaceScene() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stillRef = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const pathRef = useRef(pathname);
  const ctlRef = useRef<SceneController | null>(null);
  const arriveRef = useRef<(() => void) | null>(null);
  const [controller, setController] = useState<SceneController | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const still = stillRef.current;
    if (!canvas || !still) return;
    let cancelled = false;
    let stop: (() => void) | undefined;

    /** The static frame of the page's composition (and the canvas hidden), or the live canvas. */
    const showStill = (on: boolean) => {
      // "/" is the landing (its first screen) for most visitors
      if (on) still.style.backgroundImage = `url(${stillUrl(pathRef.current === "/" ? "hero" : routePreset(pathRef.current))})`;
      still.style.opacity = on ? "1" : "0";
      canvas.style.opacity = on ? "0" : "1";
    };
    showStill(true);

    const run = (renderer: string | null) => {
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const coarse = window.matchMedia("(pointer: coarse)").matches;
      // The level from the GPU's name; without the worker's answer, from this canvas's own context
      const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, stencil: false, premultipliedAlpha: false });
      const level = initQuality(renderer ?? (gl ? rendererOf(gl) : null));
      const profile = gl ? pickProfile(level) : null;
      const ctl = profile
        ? createSceneController(canvas, profile, {
            reduced,
            coarse,
            introPending: !reduced && readBootPhase() === "loading",
            onFirstFrame: () => {
              showStill(false);
              markBackdropReady();
            },
            onStatus: (s) => {
              if (s === "failed" || s === "lost") {
                showStill(true);
                if (s === "failed") markBackdropReady();
              }
            },
            onFlying: (on) => document.documentElement.toggleAttribute("data-flying", on),
          })
        : null;

      if (!ctl) {
        // Static frames only: swap them with the pages
        markBackdropReady();
        const unsubscribeLeave = subscribeLeave((path) => {
          pathRef.current = path;
          showStill(true);
        });
        arriveRef.current = () => showStill(true);
        return () => {
          unsubscribeLeave();
          arriveRef.current = null;
        };
      }

      ctlRef.current = ctl;
      setController(ctl);
      // Dev: the checks read the frame counter and the camera from the console
      if (process.env.NODE_ENV === "development") (window as Window & { __idxScene?: SceneController }).__idxScene = ctl;
      ctl.route(pathRef.current, false);

      /**
       * Times the new page's entrance (`.arrive`, styles/components.css) to the flight: its blocks
       * start coming in once the camera is under way and land as it settles, drifting the way the
       * planet moves. Called when the new page mounts — the flight may have started earlier, on the
       * click. No flight → the defaults (they come in at once).
       * The timing goes into its own tiny stylesheet aimed at the entering blocks only: setting or
       * dropping it restyles those few elements, not the whole page.
       */
      const timing = document.createElement("style");
      timing.dataset.arriveTiming = "";
      document.head.append(timing);
      let arriveTimer = 0;
      const clearArrive = () => {
        if (timing.textContent) timing.textContent = "";
      };
      arriveRef.current = () => {
        window.clearTimeout(arriveTimer);
        const f = ctl.flight;
        const now = performance.now();
        if (!f || now > f.start + f.duration * ARRIVE_END) {
          holdArrival(0);
          return clearArrive();
        }
        const delay = Math.max(0, f.start + f.duration * ARRIVE_START - now);
        const duration = Math.max(ARRIVE_MIN, f.start + f.duration * ARRIVE_END - now - delay);
        // Heavy page work (hero editor, videos) waits until the blocks have landed
        holdArrival(delay + duration + ARRIVE_TAIL);
        const { w, h } = ctl.size;
        const k = 0.4 + 0.6 * flightTravel(f, w, h);
        const x = -Math.sign(Math.round(f.to.x - f.from.x)) * 44 * k;
        const y = -Math.sign(Math.round(f.to.y - f.from.y)) * 28 * k;
        timing.textContent = `.arrive,.decor-in{--arrive-delay:${Math.round(delay)}ms;--arrive-duration:${Math.round(duration)}ms;--arrive-x:${Math.round(x)}px;--arrive-y:${Math.round(y)}px}`;
        arriveTimer = window.setTimeout(clearArrive, delay + duration + 900);
      };

      // A link was clicked: start flying while the old page is still easing away
      const unsubscribeLeave = subscribeLeave((path) => {
        pathRef.current = path;
        ctl.route(path, true);
      });
      const unsubscribeJump = subscribeSceneJump((anchor) => ctl.jump(anchor));

      // First load: the camera waits under the preloader, then settles onto the page
      const onBoot = () => {
        if (readBootPhase() !== "loading") ctl.intro();
      };
      const unsubscribeBoot = subscribeBoot(onBoot);
      onBoot();

      // No frames while a video with sound plays, or the reel theatre is open (lib/video-hold.ts)
      const playing = new Set<HTMLMediaElement>();
      const updateHold = () => ctl.hold(readVideoHold() || playing.size > 0);
      const onMedia = (e: Event) => {
        const v = e.target;
        if (!(v instanceof HTMLVideoElement)) return;
        if (e.type === "play" || e.type === "playing" || e.type === "volumechange") {
          if (!v.paused && !v.muted && v.volume > 0) playing.add(v);
          else playing.delete(v);
        } else playing.delete(v);
        updateHold();
      };
      const mediaEvents = ["play", "playing", "pause", "ended", "emptied", "volumechange"];
      for (const type of mediaEvents) document.addEventListener(type, onMedia, true);
      const unsubscribeHold = subscribeVideoHold(updateHold);

      return () => {
        ctl.dispose();
        ctlRef.current = null;
        arriveRef.current = null;
        setController(null);
        window.clearTimeout(arriveTimer);
        timing.remove();
        holdArrival(0);
        document.documentElement.removeAttribute("data-flying");
        unsubscribeLeave();
        unsubscribeJump();
        unsubscribeBoot();
        unsubscribeHold();
        for (const type of mediaEvents) document.removeEventListener(type, onMedia, true);
      };
    };

    // The scene (and its WebGL context) starts once the GPU process can take a context without
    // freezing the page (lib/gpu-gate.ts); under the preloader nothing of it shows yet
    void waitForGpu().then((renderer) => {
      if (!cancelled) stop = run(renderer);
    });
    return () => {
      cancelled = true;
      stop?.();
    };
  }, []);

  // Page switches move the camera. A layout effect: the new page is already in the DOM but not yet
  // painted, so its entrance gets the flight's timing from its very first frame
  useLayoutEffect(() => {
    pathRef.current = pathname;
    ctlRef.current?.route(pathname, true);
    arriveRef.current?.();
  }, [pathname]);

  return (
    <>
      {/* The static frame: until the first live frame, and for good without WebGL 2 */}
      <div ref={stillRef} className="absolute inset-0 bg-cover bg-center bg-no-repeat transition-opacity duration-700 ease-out" />
      <canvas ref={canvasRef} className="absolute inset-0 size-full opacity-0 transition-opacity duration-[900ms] ease-out" />
      {ScenePanel && controller && <ScenePanel controller={controller} presets={scenePresets} />}
    </>
  );
}
