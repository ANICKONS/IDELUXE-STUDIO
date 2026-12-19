/*
 * A shared frame clock for the site's JS animation loops (the backdrop, the hero editor's playheads).
 *
 * requestAnimationFrame on every display refresh wakes the page's main thread 60–144 times a
 * second — a full style/layout/paint pass each time — even when a loop then decides to draw
 * nothing. Here a loop asks for a rate (30 fps at rest, the display's rate while things move) and
 * between frames far apart the clock sleeps on one timer, waking with one requestAnimationFrame
 * on the refresh the next loop is due on (frames close together: see arm()). Due frames sit on one grid of display refreshes, and every loop due on a
 * refresh runs in that same frame: loops at the same rate cost one main-thread frame, not one
 * each, and their steps stay even (on 144 Hz, 30 fps is every 5th refresh, 60 fps every 2nd; on
 * 60 Hz every 2nd / every one).
 */

/** `step`: time between its frames as last planned, ms. */
type Loop = { frame: (now: number) => void; fps: () => number; due: number; step: number };

const loops = new Set<Loop>();
/** Display refresh period, ms (measured), and a recent refresh time the grid is counted from. */
let period = 1000 / 60;
let anchor = 0;
let measuredAt = -Infinity;
let measuring = false;
let timer = 0;
let raf = 0;

/** Measures the refresh period from a short burst of consecutive frames (again after a while: the window may move to another screen). */
function measure() {
  if (measuring || typeof window === "undefined") return;
  measuring = true;
  const stamps: number[] = [];
  const step = (now: number) => {
    stamps.push(now);
    if (stamps.length < 12) return void requestAnimationFrame(step);
    const gaps = stamps
      .slice(1)
      .map((t, i) => t - stamps[i])
      .filter((g) => g > 3 && g < 60)
      .sort((a, b) => a - b);
    if (gaps.length >= 4) period = gaps[Math.floor(gaps.length / 2)];
    anchor = now;
    measuredAt = now;
    measuring = false;
  };
  requestAnimationFrame(step);
}

/** Refreshes per frame for a rate (a little slack for a display slightly faster than its nominal rate). */
const refreshesFor = (fps: number) => Math.max(1, Math.floor(1000 / fps / period + 0.2));

/** The real time between frames a loop gets when it asks for `fps`, ms (whole display refreshes). */
export const frameStep = (fps: number) => refreshesFor(fps) * period;

/**
 * The loop's next grid point, at least one of its steps after `from`. Loops at the same rate share
 * one phase: a loop that started (or woke) on another refresh joins the others' grid, otherwise
 * three 30 fps loops on three phases woke the page on three refreshes out of five.
 */
function plan(loop: Loop, from: number) {
  const step = refreshesFor(loop.fps()) * period;
  loop.step = step;
  const n = Math.max(1, Math.ceil((from - anchor + period * 0.25) / step));
  loop.due = anchor + n * step;
  for (const other of loops) {
    if (other === loop || other.due <= from || Math.abs(other.step - step) > 0.5) continue;
    // The first point of its grid at least half a step from now (this one step comes a bit early or late)
    loop.due = other.due + Math.ceil((from + step * 0.5 - other.due) / step) * step;
    return;
  }
}

const frameNow = () => {
  window.clearTimeout(timer);
  timer = 0;
  if (!raf) raf = requestAnimationFrame(run);
};

/**
 * Waits for the earliest due loop. A frame due within the next two refreshes (a loop at the display
 * rate or half of it: something moves) is waited for with requestAnimationFrame itself — a refresh
 * that isn't due just passes — because a timer can't promise to wake inside the half refresh it
 * has: under load it woke a refresh late, every few frames came a refresh late, and a camera
 * flight at 72 fps on a 144 Hz screen stepped 7 / 14 / 7 ms, a visible judder.
 * A longer rest (30 fps at rest) sleeps on one timer that wakes half a refresh early (see `woken`).
 */
function arm() {
  window.clearTimeout(timer);
  timer = 0;
  if (raf || !loops.size) return;
  let next = Infinity;
  for (const l of loops) next = Math.min(next, l.due);
  // Refreshes from the last one to the due frame
  const ahead = (next - anchor) / period;
  const wait = next - performance.now() - period * 0.5;
  if (ahead <= 2.25 || wait <= 1) raf = requestAnimationFrame(run);
  else timer = window.setTimeout(wakeUp, wait);
}

/**
 * The first frame after a rest timer. A frame asked for while nothing else animates comes at once,
 * stamped with the refresh that has just passed (measured: 59 of 60 times in Chrome and Edge) —
 * here the one before the due refresh. It is the frame shown on the due refresh, so it runs with
 * that refresh's time. Checked against its stamp alone, nothing was due: it took a second
 * requestAnimationFrame, and every rest step cost two main-thread frames instead of one (each
 * restyling every looping CSS animation on the page). While the page animates anyway, the frame
 * comes on the due refresh itself, with its stamp.
 */
let woken = false;
const wakeUp = () => {
  woken = true;
  frameNow();
};

function run(stamp: number) {
  raf = 0;
  let now = stamp;
  if (woken) {
    woken = false;
    let next = Infinity;
    for (const l of loops) next = Math.min(next, l.due);
    if (next > now + period * 0.5 && next <= now + period * 1.5) now += period;
  }
  // Refresh times keep the grid exact (timers drift, display refreshes don't)
  anchor = now;
  if (now - measuredAt > 20_000) measure();
  for (const l of [...loops]) {
    if (l.due > now + period * 0.5) continue;
    l.frame(now);
    if (loops.has(l)) plan(l, now);
  }
  arm();
}

export type FrameLoop = {
  stop(): void;
  /** Something started moving: the next frame now rather than at the end of a long rest step. */
  wake(): void;
};

/**
 * Calls `frame(now)` about `fps()` times a second (asked again after every frame) until stopped.
 * `now` is the frame's timestamp, as in requestAnimationFrame. The first frame comes at once.
 */
export function startFrameLoop(frame: (now: number) => void, fps: () => number): FrameLoop {
  const loop: Loop = { frame, fps, due: 0, step: 0 };
  loops.add(loop);
  measure();
  frameNow();
  return {
    stop() {
      loops.delete(loop);
      if (!loops.size) {
        window.clearTimeout(timer);
        cancelAnimationFrame(raf);
        timer = 0;
        raf = 0;
      }
    },
    wake() {
      if (!loops.has(loop) || loop.due - performance.now() <= period * 2.5) return;
      loop.due = 0;
      frameNow();
    },
  };
}
