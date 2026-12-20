/**
 * "A menu link jumps to a block on this page" signal (components/layout/hash-link.tsx → the space
 * backdrop): the camera flies straight to that block's frame instead of sweeping through every
 * block the page scrolls past on the way. The id is the block's anchor (config/routes → landingAnchors).
 *
 * A tiny pub/sub like lib/video-hold.ts. No "use client": only client code imports it.
 */
type Listener = (anchor: string) => void;
const listeners = new Set<Listener>();

export function announceSceneJump(anchor: string): void {
  for (const listener of listeners) listener(anchor);
}

/** Returns the unsubscribe function. */
export function subscribeSceneJump(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
