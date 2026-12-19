import { startFrameLoop, type FrameLoop } from "@/lib/frame-clock";

/**
 * Calls `paint` for every frame a playing video presents (requestVideoFrameCallback — 24–60 a
 * second, not the display's 144; where it's missing, a 30 fps loop of lib/frame-clock.ts), and once
 * on a pause, the end, a jump and new metadata. For a player's progress, timecode and ambient light,
 * written straight to the DOM without React renders (features/learn/player.tsx,
 * features/reel/reel-theatre.tsx). Returns the cleanup.
 */
export function watchVideoFrames(v: HTMLVideoElement, paint: () => void): () => void {
  let handle = 0;
  let loop: FrameLoop | null = null;
  const onFrame = () => {
    paint();
    handle = v.requestVideoFrameCallback(onFrame);
  };
  const start = () => {
    paint();
    if ("requestVideoFrameCallback" in v) {
      if (!handle) handle = v.requestVideoFrameCallback(onFrame);
    } else loop ??= startFrameLoop(paint, () => 30);
  };
  const stop = () => {
    if (handle) v.cancelVideoFrameCallback(handle);
    handle = 0;
    loop?.stop();
    loop = null;
    paint();
  };
  const jumps = ["seeked", "seeking", "loadedmetadata", "durationchange"] as const;
  v.addEventListener("play", start);
  v.addEventListener("pause", stop);
  v.addEventListener("ended", stop);
  for (const e of jumps) v.addEventListener(e, paint);
  if (!v.paused) start();
  else paint();
  return () => {
    stop();
    v.removeEventListener("play", start);
    v.removeEventListener("pause", stop);
    v.removeEventListener("ended", stop);
    for (const e of jumps) v.removeEventListener(e, paint);
  };
}
