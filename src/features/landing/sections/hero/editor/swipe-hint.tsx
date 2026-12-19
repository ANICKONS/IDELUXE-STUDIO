"use client";

import { useEffect, useState } from "react";
import { ChevronsLeftRight, MousePointer2 } from "lucide-react";

/** ms between the starts of two passes. */
const CYCLE = 6500;
/** Passes in all: then the hint rests for good (it's a hint, not a loop to watch). */
const PASSES = 3;
/** ms from the feed coming into view to the first pass. */
const FIRST = 1400;
/** One pass, ms: the keyframes swipe-hint-* in editor.css last as long. */
const RUN = 2600;
/** When the fingertip pulls the cards and lets them go, as shares of the pass (the keyframes' 22% and 56%). */
const PULL = [0.22, 0.56] as const;
/** How far the cards follow the pull, px. */
const PEEK = -26;

/**
 * «Листай» for «Шоурил Reels». While the feed is on screen, every CYCLE ms a fingertip pulls the
 * current card to the left: the cards follow it a little and spring back (through the stage's --drag, so they move
 * with their own transition), and the caption shows up. Fine pointers also get the cursor.
 * The passes skip while the mouse is over the feed, the page is hidden or switching (data-transit),
 * and stop for good once the visitor presses on the feed, scrolls it sideways or uses the arrows.
 * Nothing at all with reduced motion.
 * Returns the pass to show: render <SwipeHint key={pass} /> while it's above zero.
 */
export function useSwipeHint(stageRef: React.RefObject<HTMLElement | null>, enabled: boolean) {
  const [pass, setPass] = useState(0);
  const [done, setDone] = useState(false);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || !enabled || done || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let visible = false;
    let hovered = false;
    let loop = 0;
    let shown = 0;
    let pulls: number[] = [];
    // The visitor's own drag always wins
    const setDrag = (px: number) => {
      if (!("dragging" in stage.dataset)) stage.style.setProperty("--drag", `${px}px`);
    };
    const halt = () => {
      window.clearTimeout(loop);
      pulls.forEach((t) => window.clearTimeout(t));
      pulls = [];
      setDrag(0);
    };
    const run = () => {
      if (shown >= PASSES) return;
      loop = window.setTimeout(run, CYCLE);
      if (!visible || hovered || document.hidden || document.documentElement.hasAttribute("data-transit")) return;
      shown++;
      setPass((p) => p + 1);
      if (shown >= PASSES) window.clearTimeout(loop);
      pulls = [window.setTimeout(() => setDrag(PEEK), RUN * PULL[0]), window.setTimeout(() => setDrag(0), RUN * PULL[1])];
    };

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting === visible) return;
        visible = entry.isIntersecting;
        halt();
        if (visible) loop = window.setTimeout(run, FIRST);
      },
      { threshold: 0.6 },
    );
    observer.observe(stage);

    const stop = () => {
      halt();
      setDone(true);
    };
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) stop();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") stop();
    };
    const onEnter = (e: PointerEvent) => {
      if (e.pointerType === "mouse") hovered = true;
    };
    const onLeave = () => (hovered = false);
    stage.addEventListener("pointerdown", stop);
    stage.addEventListener("wheel", onWheel, { passive: true });
    stage.addEventListener("keydown", onKey);
    stage.addEventListener("pointerenter", onEnter);
    stage.addEventListener("pointerleave", onLeave);
    return () => {
      halt();
      observer.disconnect();
      stage.removeEventListener("pointerdown", stop);
      stage.removeEventListener("wheel", onWheel);
      stage.removeEventListener("keydown", onKey);
      stage.removeEventListener("pointerenter", onEnter);
      stage.removeEventListener("pointerleave", onLeave);
    };
  }, [stageRef, enabled, done]);

  return done ? 0 : pass;
}

/**
 * One pass of the hint, centred over the current card (put it in the stage, which has the
 * `group/stage` class). Re-key it to play it again; it never catches pointer events.
 */
export function SwipeHint() {
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center transition-opacity duration-300 group-hover/stage:opacity-0"
    >
      {/* The pass's starting point: the fingertip and its trail move around it */}
      <span className="relative size-0">
        <span
          data-loop
          className="swipe-hint-trail absolute top-1/2 -right-[38px] h-7 w-[76px] -translate-y-1/2 rounded-full bg-gradient-to-r from-white/30 to-transparent"
        />
        <span data-loop className="swipe-hint-finger absolute top-0 left-0">
          <span
            data-loop
            className="swipe-hint-dot block size-7 -translate-1/2 rounded-full border border-white/70 bg-white/35 shadow-[0_0_0_6px_rgb(255_255_255/0.12),0_6px_18px_rgb(0_0_0/0.45)]"
          />
          <MousePointer2
            size={24}
            strokeWidth={1.5}
            className="absolute top-0 left-0 fill-white text-ink-950 drop-shadow-[0_4px_10px_rgb(0_0_0/0.6)] pointer-coarse:hidden"
          />
        </span>
      </span>
      <span
        data-loop
        className="swipe-hint-caption mt-12 inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-ink-950/80 px-3 py-1 text-xs font-medium whitespace-nowrap text-fg/90"
      >
        <ChevronsLeftRight size={14} className="text-accent-soft" />
        Листай
      </span>
    </span>
  );
}
