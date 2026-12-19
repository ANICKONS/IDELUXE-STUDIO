"use client";

import { useAfterArrival } from "@/features/transitions/use-after-arrival";
import { readLeaveTarget } from "@/lib/page-leave";
import { readTransitHold } from "@/lib/transit-hold";

/** Hashes that land in the hero: the blocks below aren't needed for the jump. */
const HERO_HASHES = new Set(["", "#top"]);

/**
 * Should this render wait? Only on a page switch to the landing that the camera flies (the old page
 * is easing away, lib/transit-hold.ts) and that lands in the hero. Never on the server, the first
 * load or a reload (the server HTML has everything), back/forward, or a jump to a block below
 * («Обо мне» from another page: the block must exist to scroll to it).
 */
function shouldWait() {
  return typeof window !== "undefined" && readTransitHold() && HERO_HASHES.has(readLeaveTarget().hash);
}

/**
 * The landing below its first screen. On a page switch these blocks — most of the page — are built
 * once the hero has come in with the camera: building them in the middle of the flight was the
 * longest stall of the whole switch. They don't make anyone wait, though: the moment the visitor
 * heads for them they're built right away (features/transitions/use-after-arrival.ts). Until then
 * a screen-high spacer keeps the footer away.
 */
export function AfterArrival({ children }: { children: React.ReactNode }) {
  const ready = useAfterArrival(shouldWait);
  return ready ? children : <div aria-hidden className="min-h-svh" />;
}
