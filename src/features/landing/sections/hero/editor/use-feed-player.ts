"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useMediaQuery } from "@/lib/hooks/use-media-query";
import { readTransitHold, subscribeTransitHold } from "@/lib/transit-hold";
import { readVideoHold, subscribeVideoHold } from "@/lib/video-hold";
import { startScrub } from "@/features/landing/sections/hero/editor/editor-parts";
import { feedIndexAt, type Feed } from "@/features/landing/sections/hero/editor/feed-sequence";
import { timecode } from "@/features/landing/sections/hero/editor/showreel-edit";
import { startFrameLoop } from "@/lib/frame-clock";

export type FeedRefs = {
  rootRef: React.RefObject<HTMLElement | null>;
  progressRef: React.RefObject<HTMLElement | null>;
  playheadRef: React.RefObject<HTMLElement | null>;
  timecodeRef: React.RefObject<HTMLElement | null>;
};

/**
 * Playback of a feed (edits-view.tsx, reels-view.tsx): which video is current, the transport, the
 * timeline (playhead, timecode, scrubbing across the whole sequence) and the current video's
 * progress (the `data-ep` bar inside `progressRef`). Only the current video plays, muted; one that becomes current
 * starts from the top, or from where the timeline was scrubbed to; when it ends, the next one comes.
 * Paused while the tab is hidden, off-screen, under the reel player and during page switches.
 * The view owns the elements (`refs`: the view's root, the element holding the progress bar(s), the
 * timeline's playhead and timecode) and renders <video data-index={i} ref={bindVideo}
 * onEnded={() => onEnded(i)}> for the videos it keeps loaded.
 */
export function useFeedPlayer(feed: Feed, active: boolean, refs: FeedRefs) {
  const count = feed.items.length;
  const { rootRef, progressRef, playheadRef, timecodeRef } = refs;
  const videos = useRef(new Map<number, HTMLVideoElement>());

  const [index, setIndex] = useState(0);
  const indexRef = useRef(0);
  /** Where to start the video that is about to become current (the timeline was scrubbed onto it). */
  const pendingRef = useRef<{ index: number; t: number } | null>(null);
  const lastIndexRef = useRef(-1);
  /** null = as the page decides (plays, unless the OS asks for less motion); then the user's choice. */
  const [playIntent, setPlayIntent] = useState<boolean | null>(null);
  const [inView, setInView] = useState(false);

  const held = useSyncExternalStore(subscribeVideoHold, readVideoHold, () => false);
  const transit = useSyncExternalStore(subscribeTransitHold, readTransitHold, () => false);
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const wantPlay = playIntent ?? !reducedMotion;
  const canPlay = active && inView && !held && !transit;

  const go = useCallback(
    (i: number, t?: number) => {
      const next = ((i % count) + count) % count;
      pendingRef.current = t === undefined ? null : { index: next, t };
      indexRef.current = next;
      setIndex(next);
    },
    [count],
  );
  const step = useCallback((dir: number) => go(indexRef.current + dir), [go]);

  const bindVideo = useCallback((el: HTMLVideoElement | null) => {
    if (!el) return;
    const i = Number(el.dataset.index);
    videos.current.set(i, el);
    return () => {
      if (videos.current.get(i) === el) videos.current.delete(i);
    };
  }, []);

  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { rootMargin: "100px 0px" });
    observer.observe(el);
    return () => observer.disconnect();
  }, [rootRef]);

  /* ── Only the current video plays ── */
  useEffect(() => {
    const changed = lastIndexRef.current !== index;
    lastIndexRef.current = index;
    videos.current.forEach((el, i) => {
      if (i !== index && !el.paused) el.pause();
    });
    const v = videos.current.get(index);
    if (!v) return;
    const pending = pendingRef.current;
    if (pending?.index === index) {
      pendingRef.current = null;
      v.currentTime = pending.t;
    } else if (changed && v.currentTime > 0.05) {
      v.currentTime = 0;
    }
    if (canPlay && wantPlay) v.play().catch(() => {});
    else v.pause();
  }, [index, canPlay, wantPlay]);

  /* ── One loop (30 fps, lib/frame-clock.ts): playhead across the sequence, timecode, the current video's progress ── */
  useEffect(() => {
    if (!active || !inView) return;
    let lastCode = "";
    let lastG = -1;
    let lastBar: HTMLElement | null = null;
    const tick = () => {
      if (readVideoHold() || readTransitHold()) return;
      const i = indexRef.current;
      const item = feed.items[i];
      const v = videos.current.get(i);
      const pending = pendingRef.current;
      const local = pending?.index === i ? pending.t : v && v.readyState >= 1 ? Math.min(v.currentTime, item.duration) : 0;
      const g = item.start + local;
      if (g === lastG) return;
      lastG = g;
      if (playheadRef.current) playheadRef.current.style.transform = `translateX(${((g / feed.total) * 100).toFixed(3)}%)`;
      // The current video's progress bar (`data-ep`: one per card in Reels, one for the screen in
      // Edits), by transform; a custom property on the stage restyled every card each frame
      const stage = progressRef.current;
      const bar = stage?.querySelector<HTMLElement>("[data-current] [data-ep]") ?? stage?.querySelector<HTMLElement>("[data-ep]") ?? null;
      if (lastBar && lastBar !== bar) lastBar.style.transform = "scaleX(0)";
      lastBar = bar;
      if (bar) bar.style.transform = `scaleX(${(local / item.duration).toFixed(4)})`;
      const code = timecode(g);
      if (code !== lastCode && timecodeRef.current) timecodeRef.current.textContent = lastCode = code;
    };
    const loop = startFrameLoop(tick, () => 30);
    return () => loop.stop();
  }, [active, inView, feed, playheadRef, progressRef, timecodeRef]);

  const onEnded = useCallback(
    (i: number) => {
      if (i !== indexRef.current) return;
      if (count > 1) return step(1);
      const v = videos.current.get(i);
      if (v) {
        v.currentTime = 0;
        v.play().catch(() => {});
      }
    },
    [count, step],
  );

  /** Like a player: back to the start of this video first, then to the previous one. */
  const prev = useCallback(() => {
    const v = videos.current.get(indexRef.current);
    if (v && v.currentTime > 1.2) v.currentTime = 0;
    else step(-1);
  }, [step]);

  const togglePlay = useCallback(() => setPlayIntent(!wantPlay), [wantPlay]);

  /** Scrub the sequence: the video under the pointer becomes current, at the time under the pointer. */
  const onScrub = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) =>
      startScrub(e, (k) => {
        const g = Math.min(k * feed.total, feed.total - 0.02);
        const i = feedIndexAt(feed, g);
        const t = Math.max(0, g - feed.items[i].start);
        const v = videos.current.get(i);
        if (i !== indexRef.current) go(i, t);
        else if (v) v.currentTime = t;
      }),
    [feed, go],
  );

  return {
    index,
    go,
    step,
    prev,
    wantPlay,
    togglePlay,
    playing: wantPlay && canPlay,
    bindVideo,
    onEnded,
    onScrub,
  };
}

/**
 * Horizontal swipes over `ref` (touch, pen, mouse drag) and horizontal trackpad gestures. Vertical
 * moves are left to the page (the element should have `touch-pan-y`). While dragging the element
 * gets [data-dragging] and `onDrag(dx)`; on release — `onSwipe(dx)`; a trackpad gesture — one
 * `onStep(±1)`. The click that ends a drag is swallowed (put `onClickCapture` on the element).
 */
export function useSwipe(
  ref: React.RefObject<HTMLElement | null>,
  handlers: { onDrag?: (dx: number) => void; onSwipe: (dx: number) => void; onStep: (dir: 1 | -1) => void },
) {
  const handlersRef = useRef(handlers);
  useEffect(() => {
    handlersRef.current = handlers;
  });
  const dragRef = useRef<{ x: number; y: number; id: number; dragging: boolean } | null>(null);
  const suppressClickRef = useRef(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let lastEvent = 0;
    let acc = 0;
    let fired = false;
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      e.preventDefault();
      const now = performance.now();
      if (now - lastEvent > 260) {
        acc = 0;
        fired = false;
      }
      lastEvent = now;
      if (fired) return;
      acc += e.deltaX;
      if (Math.abs(acc) > 40) {
        fired = true;
        handlersRef.current.onStep(acc > 0 ? 1 : -1);
      }
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [ref]);

  const onPointerDown = (e: React.PointerEvent<HTMLElement>) => {
    if (e.button !== 0) return;
    dragRef.current = { x: e.clientX, y: e.clientY, id: e.pointerId, dragging: false };
  };
  const onPointerMove = (e: React.PointerEvent<HTMLElement>) => {
    const d = dragRef.current;
    const el = ref.current;
    if (!d || d.id !== e.pointerId || !el) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (!d.dragging) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      if (Math.abs(dy) > Math.abs(dx)) {
        dragRef.current = null;
        return;
      }
      d.dragging = true;
      el.setPointerCapture(e.pointerId);
      el.dataset.dragging = "";
    }
    handlersRef.current.onDrag?.(dx);
  };
  const onPointerUp = (e: React.PointerEvent<HTMLElement>) => {
    const d = dragRef.current;
    const el = ref.current;
    dragRef.current = null;
    if (!d?.dragging || !el) return;
    delete el.dataset.dragging;
    handlersRef.current.onDrag?.(0);
    // The click that follows a drag must not open or pick anything
    suppressClickRef.current = true;
    window.setTimeout(() => (suppressClickRef.current = false), 0);
    if (e.type !== "pointercancel") handlersRef.current.onSwipe(e.clientX - d.x);
  };
  const onClickCapture = (e: React.MouseEvent) => {
    if (!suppressClickRef.current) return;
    suppressClickRef.current = false;
    e.preventDefault();
    e.stopPropagation();
  };

  return { onPointerDown, onPointerMove, onPointerUp, onPointerCancel: onPointerUp, onClickCapture };
}
