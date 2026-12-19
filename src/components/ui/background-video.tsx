"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { VideoAsset } from "@/config/media";
import { readBootPhase, subscribeBoot } from "@/lib/boot";
import { useMediaQuery } from "@/lib/hooks/use-media-query";
import { readTransitHold, subscribeTransitHold } from "@/lib/transit-hold";
import { readVideoHold, subscribeVideoHold } from "@/lib/video-hold";
import { cn } from "@/lib/utils";

/** Slow connections and «data saver» get the poster only. */
function isLowData() {
  const c = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  return Boolean(c?.saveData) || c?.effectiveType === "slow-2g" || c?.effectiveType === "2g";
}

/**
 * Decorative looping video for backgrounds.
 * - Sources are attached only once the preloader has opened (the page itself loads first) and the
 *   block approaches the viewport; off-screen ones don't even preload (`preload="none"`) until
 *   they come into view and start playing.
 * - Plays only while visible, pauses off-screen, while the reel player is open and during page
 *   switches (stops when the page starts leaving, starts once the new page has come in).
 * - prefers-reduced-motion / data saver → static poster (no motion for those who asked the OS for it).
 * - `tone="duotone"` recolours any footage into the site palette (graphite → champagne).
 */
export function BackgroundVideo({
  video,
  priority = false,
  tone = "natural",
  paused = false,
  onVideo,
  className,
  mediaClassName,
  videoClassName,
  children,
}: {
  video: VideoAsset;
  /** Above the fold: start loading right away. */
  priority?: boolean;
  tone?: "natural" | "duotone";
  /** Pause this video (e.g. the editor's own play/pause button). */
  paused?: boolean;
  /** Receives the <video> element when it mounts (null when it unmounts), e.g. to sync a timeline. */
  onVideo?: (video: HTMLVideoElement | null) => void;
  /** Positioning of the whole layer (usually `absolute inset-0 -z-10`). */
  className?: string;
  /** Mask / opacity for video + overlays. */
  mediaClassName?: string;
  /** Extra classes for poster + video (object-position, scale…). */
  videoClassName?: string;
  /** Overlays (tints, gradients) rendered above the video, inside the mask. */
  children?: React.ReactNode;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const held = useSyncExternalStore(subscribeVideoHold, readVideoHold, () => false);
  const booted = useSyncExternalStore(subscribeBoot, () => readBootPhase() !== "loading", () => false);
  const transit = useSyncExternalStore(subscribeTransitHold, readTransitHold, () => false);

  const [near, setNear] = useState(false);
  const [visible, setVisible] = useState(false);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  const active = near && booted && !reducedMotion && !failed;
  const duotone = tone === "duotone";

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const loadObserver = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        loadObserver.disconnect();
        if (!isLowData()) setNear(true);
      },
      { rootMargin: "200px 0px" },
    );
    const playObserver = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: 0.01 });
    loadObserver.observe(el);
    playObserver.observe(el);
    return () => {
      loadObserver.disconnect();
      playObserver.disconnect();
    };
  }, []);

  useEffect(() => {
    const v = videoRef.current;
    if (!v || !active) return;
    if (visible && !held && !transit && !paused) {
      v.play().catch(() => {
        /* Autoplay blocked (e.g. iOS low-power mode): the poster stays visible. */
      });
    } else {
      v.pause();
    }
  }, [active, visible, held, transit, paused]);

  const footageClass = cn("absolute inset-0 size-full object-cover", duotone && "grayscale contrast-125 brightness-90", videoClassName);

  // overflow-clip (not hidden): hidden creates a scroll container and breaks scroll-driven animations.
  return (
    <div ref={wrapRef} className={cn("pointer-events-none overflow-clip", className)}>
      <div aria-hidden className={cn("absolute inset-0 isolate", mediaClassName)}>
        {/* Below the fold the poster waits until the block comes near (as the video does) */}
        {/* eslint-disable-next-line @next/next/no-img-element -- decorative poster, sized by CSS */}
        <img src={video.poster} alt="" decoding="async" loading={priority ? "eager" : "lazy"} fetchPriority={priority ? "high" : "auto"} className={footageClass} />
        {active && (
          <video
            ref={(el) => {
              videoRef.current = el;
              onVideo?.(el);
            }}
            muted
            loop
            playsInline
            disablePictureInPicture
            disableRemotePlayback
            preload={priority ? "auto" : "none"}
            poster={video.poster}
            tabIndex={-1}
            onPlaying={() => setReady(true)}
            className={cn(footageClass, "transition-opacity duration-1000", ready ? "opacity-100" : "opacity-0")}
          >
            {video.sources.map((s, i) => (
              <source
                key={s.src}
                src={s.src}
                type={s.type}
                // All sources failed → keep the poster.
                onError={i === video.sources.length - 1 ? () => setFailed(true) : undefined}
              />
            ))}
          </video>
        )}
        {duotone && (
          <>
            {/* Shadows → graphite, highlights → cool steel fading into warm champagne: any footage
                matches the palette, like a black-and-white print toned by hand */}
            <div className="absolute inset-0 bg-[linear-gradient(135deg,#3a414e_0%,#9aa6b8_55%,#e2cba2_100%)] mix-blend-multiply" />
            <div className="absolute inset-0 bg-[#0e0f12] mix-blend-screen" />
          </>
        )}
        {children}
      </div>
    </div>
  );
}
