import { MAIN_ID } from "@/components/layout/layout-ids";
import { LANDING_SCENES, MOTION, type LandingScene } from "@/features/backdrop/scene-config";
import { transition, type SceneState } from "@/features/backdrop/scene-state";

/*
 * Scroll → the camera on the landing (ScrollController). Each block carries `data-scene`
 * (its preset in scene-config.ts). The camera looks at the block under the middle of the screen and
 * holds still while it is read; the move to the next block happens only while that block's top
 * passes the middle (± MOTION.scrollBand of the viewport). So scrolling inside a block renders no
 * frames at all, and the camera's state is a pure function of the scroll position: back up and it
 * comes back the same way, a fast fling just crosses more bands.
 * Block positions are re-measured whenever the page's height changes (a FAQ answer opens, the lower
 * blocks get built after a page switch): a block's own height change never moves the camera
 * unless the visitor is right at a boundary, and then only smoothly (the follow in the controller).
 */

type Block = { scene: LandingScene; top: number };

const isScene = (v: string | undefined): v is LandingScene => !!v && (LANDING_SCENES as readonly string[]).includes(v);

export type ScrollGoal = {
  /** The page has landing blocks (the guest's "/"); otherwise the route's own preset applies. */
  readonly active: boolean;
  /** The landing block nearest the middle of the screen (the dev panel edits its preset). */
  readonly current: LandingScene | null;
  /** Re-measures the blocks now (a page switch has just put new ones in). */
  refresh(): void;
  /** Writes the camera's goal for the scroll position into `out`; false when there are no blocks. */
  goal(scrollY: number, w: number, h: number, presetState: (name: LandingScene) => SceneState, out: SceneState, instant: boolean): boolean;
  dispose(): void;
};

export function createScrollGoal(onLayout: () => void): ScrollGoal {
  let blocks: Block[] = [];
  let current: LandingScene | null = null;
  let frame = 0;

  const measure = (notify = true) => {
    frame = 0;
    const y = window.scrollY;
    const next: Block[] = [];
    for (const el of document.querySelectorAll<HTMLElement>("[data-scene]")) {
      const scene = el.dataset.scene;
      if (isScene(scene)) next.push({ scene, top: el.getBoundingClientRect().top + y });
    }
    next.sort((a, b) => a.top - b.top);
    const changed = next.length !== blocks.length || next.some((b, i) => b.scene !== blocks[i].scene || Math.abs(b.top - blocks[i].top) > 0.5);
    blocks = next;
    if (changed && notify) onLayout();
  };
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(() => measure());
  };

  // The page's height changes when blocks are added, removed or resized
  const sizes = new ResizeObserver(schedule);
  const watch = () => {
    sizes.disconnect();
    const main = document.getElementById(MAIN_ID);
    if (main) sizes.observe(main);
  };
  // A page switch replaces <main>'s content (and the landing's lower blocks arrive later)
  const tree = new MutationObserver(() => {
    watch();
    schedule();
  });
  const main = document.getElementById(MAIN_ID);
  if (main) tree.observe(main, { childList: true, subtree: false });
  watch();
  // The first measure tells no one: the caller reads the goal right after creating this
  measure(false);
  window.addEventListener("resize", schedule);

  return {
    get active() {
      return blocks.length > 0;
    },
    get current() {
      return current;
    },
    refresh() {
      cancelAnimationFrame(frame);
      watch();
      measure();
    },
    goal(scrollY, w, h, presetState, out, instant) {
      if (!blocks.length) {
        current = null;
        return false;
      }
      const anchor = scrollY + h * 0.5;
      const band = instant ? 0 : h * MOTION.scrollBand;
      // The block under the middle of the screen
      let i = 0;
      while (i + 1 < blocks.length && blocks[i + 1].top <= anchor) i++;
      // Near a boundary (the next block's top, or this one's own), the move between the two
      const next = blocks[i + 1];
      const own = blocks[i];
      let from = own.scene;
      let to = own.scene;
      let t = 0;
      if (band > 0 && next && anchor > next.top - band) {
        to = next.scene;
        t = (anchor - (next.top - band)) / (2 * band);
      } else if (band > 0 && i > 0 && anchor < own.top + band) {
        from = blocks[i - 1].scene;
        t = (anchor - (own.top - band)) / (2 * band);
      }
      current = t < 0.5 ? from : to;
      if (from === to) Object.assign(out, presetState(from));
      else transition(presetState(from), presetState(to), t, w, h, out);
      return true;
    },
    dispose() {
      cancelAnimationFrame(frame);
      sizes.disconnect();
      tree.disconnect();
      window.removeEventListener("resize", schedule);
    },
  };
}
