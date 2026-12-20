import { SpaceScene } from "@/features/backdrop/space-scene";

/**
 * Fixed backdrop behind every page: deep space with a dark planet lit from behind (SpaceScene).
 * The colour underneath is the space's own, so nothing flashes before the first frame.
 */
export function Backdrop() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[#040508]">
      <SpaceScene />
    </div>
  );
}
