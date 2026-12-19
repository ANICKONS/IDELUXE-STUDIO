"use client";

import { useEffect, useState } from "react";
import { subscribeDeferredBlocks } from "@/lib/deferred-blocks";
import { readTransitHold, subscribeTransitHold } from "@/lib/transit-hold";

/** Keys that scroll the page down. */
const SCROLL_KEYS = new Set(["ArrowDown", "PageDown", "End", " ", "Spacebar"]);

/** Wait only while a page switch is under way (the camera flies, lib/transit-hold.ts). Never on the server. */
const duringSwitch = () => typeof window !== "undefined" && readTransitHold();

/**
 * False while the parts of a page below its first screen should wait: on a page switch the camera
 * flies, and building them in the middle of the flight (their render, then the style and layout of
 * a whole page at once) stalled it. True once the page's blocks have come in, or the moment the
 * visitor heads down (the wheel, a swipe, a scroll key, a menu link to a block below:
 * lib/deferred-blocks.ts). Always true on the server, on the first load and on a reload: the
 * server HTML has everything.
 * `shouldWait`: when to wait at all (read once, on the first render).
 */
export function useAfterArrival(shouldWait: () => boolean = duringSwitch): boolean {
  const [ready, setReady] = useState(() => !shouldWait());
  useEffect(() => {
    if (ready) return;
    let idle = 0;
    const now = () => setReady(true);
    const onKey = (e: KeyboardEvent) => {
      if (SCROLL_KEYS.has(e.key)) now();
    };
    const afterHold = () => {
      if (readTransitHold()) return;
      unsubscribeHold();
      // A quiet moment after the entrance (the page's videos and counters have just started)
      idle = window.requestIdleCallback ? window.requestIdleCallback(now, { timeout: 300 }) : window.setTimeout(now, 50);
    };
    const unsubscribeHold = subscribeTransitHold(afterHold);
    const unsubscribeAsk = subscribeDeferredBlocks(now);
    const intent = { passive: true } as const;
    window.addEventListener("wheel", now, intent);
    window.addEventListener("touchmove", now, intent);
    window.addEventListener("keydown", onKey);
    afterHold();
    return () => {
      unsubscribeHold();
      unsubscribeAsk();
      window.removeEventListener("wheel", now);
      window.removeEventListener("touchmove", now);
      window.removeEventListener("keydown", onKey);
      if (window.cancelIdleCallback) window.cancelIdleCallback(idle);
      else window.clearTimeout(idle);
    };
  }, [ready]);
  return ready;
}
