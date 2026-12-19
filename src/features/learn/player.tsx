"use client";

import "@/features/learn/player.css";
import { useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import { Check, Gauge, LoaderCircle, Maximize, Minimize, Pause, PictureInPicture2, Play, Undo2, Redo2, Volume2, VolumeX } from "lucide-react";
import { EndScreen, StartCover, type NextLesson } from "@/features/learn/player-overlays";
import { RATES, usePipSupport, useRate, useScreenPx, type Rate } from "@/features/learn/player-prefs";
import type { Chapter, FileVideo } from "@/features/learn/types";
import { useReportOnLeave } from "@/features/learn/use-report-on-leave";
import { formatClock } from "@/lib/format";
import { watchVideoFrames } from "@/lib/video-frames";
import { cn } from "@/lib/utils";

/** How often the position is saved while playing, s of video. */
const REPORT_EVERY = 15;
const SEEK_STEP = 5;
const JUMP_STEP = 10;

export type PlayerHandle = {
  /** Jumps to `t` (s) and plays: a chapter, «Продолжить с…». */
  seek: (t: number) => void;
};

type Flash = { id: number; icon: "play" | "pause" | "back" | "fwd" | "rate"; text?: string };

/** The chapter playing at `t`. */
export function chapterAt(chapters: Chapter[], t: number): number {
  let index = -1;
  for (let i = 0; i < chapters.length; i++) if (chapters[i].at <= t + 0.25) index = i;
  return index;
}

/**
 * The lesson's player, styled like an editor's program monitor: the video with its own light
 * spilling around it, under it the transport — a timeline with the chapters as keyframe diamonds
 * (hover shows the time and the chapter), the time, −10 / +10 s, sound, speed, quality,
 * picture-in-picture, full screen.
 *
 * Before the first play the lesson's cover lies over it, with «Продолжить с 4:12» when the account
 * has stopped somewhere. Where it is gets reported (`onReport`) every 15 s of watching, on pause,
 * after a jump, at the end and when the tab is hidden or closed. Keys (any layout — physical keys):
 * Space / K, J / L ±10 s, ← / → ±5 s, ↑ / ↓ volume (in the player), M, F, 0–9, Shift + < / >.
 */
export function LessonPlayer({
  ref,
  title,
  video,
  chapters,
  cover,
  fallbackDuration,
  resumeAt,
  next,
  onReport,
  onTime,
  variant = "lesson",
  endTitle,
  onVideo,
}: {
  ref?: React.Ref<PlayerHandle>;
  title: string;
  video: FileVideo;
  chapters: Chapter[];
  /** Lies over the video until it's played. */
  cover: React.ReactNode;
  /** The lesson's length before the video's own is known, s. */
  fallbackDuration: number;
  /** Where the account stopped, s; null — start from the beginning. */
  resumeAt: number | null;
  next?: NextLesson | null;
  onReport?: (report: { position: number; duration: number }) => void;
  /** About once a second while the time moves (the chapters list follows it). */
  onTime?: (t: number) => void;
  /**
   * `embed`: inside another frame (the landing's editor window) — no glass of its own and no light
   * around it, and the keys work only while the focus is inside the player (the page keeps Space
   * and the arrows for scrolling).
   */
  variant?: "lesson" | "embed";
  /** The end screen's line («Разбор просмотрен» by default). */
  endTitle?: string;
  /** The <video> element, for those who follow it (the editor window's panels). */
  onVideo?: (el: HTMLVideoElement | null) => void;
}) {
  const embed = variant === "embed";
  const screenPx = useScreenPx();
  const pip = usePipSupport();
  const [rate, setRate] = useRate();
  const [override, setOverride] = useState<number | null>(null);
  const [started, setStarted] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [ended, setEnded] = useState(false);
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(1);
  const [duration, setDuration] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);
  const [rateMenu, setRateMenu] = useState(false);
  const [flash, setFlash] = useState<Flash | null>(null);

  const rootRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const ambientRef = useRef<HTMLCanvasElement>(null);
  const rangeRef = useRef<HTMLInputElement>(null);
  const timeRef = useRef<HTMLSpanElement>(null);
  /** The timeline's played and buffered parts and the playhead: moved straight from the video's frames. */
  const fillRef = useRef<HTMLDivElement>(null);
  const bufferRef = useRef<HTMLDivElement>(null);
  const headRef = useRef<HTMLDivElement>(null);
  const timelineRef = useRef<HTMLDivElement>(null);
  const tipRef = useRef<HTMLSpanElement>(null);
  const tipTimeRef = useRef<HTMLSpanElement>(null);
  const tipTitleRef = useRef<HTMLSpanElement>(null);
  const playBtnRef = useRef<HTMLButtonElement>(null);
  const startedRef = useRef(false);
  /** A jump asked for before the video could take it (no metadata yet). */
  const pendingRef = useRef<number | null>(null);
  /** Where a quality switch picks up. */
  const resumeRef = useRef<{ t: number; play: boolean } | null>(null);
  const lastReportRef = useRef(-1);
  const lastKnownRef = useRef<{ t: number; d: number } | null>(null);
  const lastSecondRef = useRef(-1);
  const seekTimerRef = useRef(0);
  const scrubbingRef = useRef(false);
  const callbacks = useRef({ onReport, onTime });
  const flashId = useRef(0);

  useEffect(() => {
    callbacks.current = { onReport, onTime };
  });

  // The element for whoever follows the picture (mounted once, like the player)
  const onVideoRef = useRef(onVideo);
  useEffect(() => {
    const notify = onVideoRef.current;
    notify?.(videoRef.current);
    return () => notify?.(null);
  }, []);

  // The rendition by screen width (highest quality first); a pick by hand wins. No source on the
  // server: the browser chooses after hydration, so it never loads a file only to switch it.
  const auto = video.renditions.findIndex((r) => screenPx >= r.minWidth);
  const quality = override ?? (auto === -1 ? video.renditions.length - 1 : auto);
  const rendition = video.renditions[quality] ?? video.renditions[0];
  const src = screenPx ? rendition.src : undefined;
  const length = duration || fallbackDuration;

  const showFlash = useCallback((icon: Flash["icon"], text?: string) => {
    flashId.current += 1;
    setFlash({ id: flashId.current, icon, text });
  }, []);

  /**
   * Tells the page where the video is (skipped while nothing new happened). Reads the element while
   * it's there and the last known time after it's gone (unmounting detaches refs first).
   */
  const report = useCallback((force = false) => {
    const v = videoRef.current;
    if (v && v.duration && Number.isFinite(v.duration)) lastKnownRef.current = { t: v.ended ? v.duration : v.currentTime, d: v.duration };
    const known = lastKnownRef.current;
    if (!startedRef.current || !known) return;
    if (!force && Math.abs(known.t - lastReportRef.current) < 0.5) return;
    if (force && known.t === lastReportRef.current) return;
    lastReportRef.current = known.t;
    callbacks.current.onReport?.({ position: known.t, duration: known.d });
  }, []);

  const begin = useCallback((t: number) => {
    const v = videoRef.current;
    if (!v) return;
    startedRef.current = true;
    setStarted(true);
    setEnded(false);
    if (v.readyState >= 1) v.currentTime = t;
    else pendingRef.current = t;
    v.play().catch(() => {});
    requestAnimationFrame(() => playBtnRef.current?.focus({ preventScroll: true }));
  }, []);

  const togglePlay = useCallback(() => {
    const v = videoRef.current;
    if (!v) return;
    if (!startedRef.current) return begin(resumeAt ?? 0);
    if (v.paused || v.ended) {
      v.play().catch(() => {});
      showFlash("play");
    } else {
      v.pause();
      showFlash("pause");
    }
  }, [begin, resumeAt, showFlash]);

  const seekTo = useCallback(
    (t: number) => {
      const v = videoRef.current;
      if (!v) return;
      if (!startedRef.current) return begin(t);
      const d = v.duration || fallbackDuration;
      v.currentTime = Math.min(Math.max(0, t), Math.max(0, d - 0.05));
      if (v.paused) v.play().catch(() => {});
    },
    [begin, fallbackDuration],
  );

  const seekBy = useCallback(
    (delta: number) => {
      const v = videoRef.current;
      if (!v?.duration || !startedRef.current) return;
      v.currentTime = Math.min(v.duration, Math.max(0, v.currentTime + delta));
      showFlash(delta < 0 ? "back" : "fwd", `${delta > 0 ? "+" : "−"}${Math.abs(delta)} с`);
    },
    [showFlash],
  );

  useImperativeHandle(ref, () => ({ seek: seekTo }), [seekTo]);

  const toggleMute = useCallback(() => {
    const v = videoRef.current;
    if (!v) return;
    v.muted = !v.muted;
    if (!v.muted && v.volume === 0) v.volume = 0.6;
  }, []);

  const nudgeVolume = useCallback((delta: number) => {
    const v = videoRef.current;
    if (!v) return;
    v.muted = false;
    v.volume = Math.min(1, Math.max(0, Math.round((v.volume + delta) * 10) / 10));
  }, []);

  const toggleFullscreen = useCallback(() => {
    const root = rootRef.current;
    const v = videoRef.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null;
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else if (root?.requestFullscreen && document.fullscreenEnabled) root.requestFullscreen().catch(() => {});
    else v?.webkitEnterFullscreen?.(); // iOS Safari: its own player
  }, []);

  const togglePip = useCallback(() => {
    const v = videoRef.current;
    if (!v) return;
    if (document.pictureInPictureElement) document.exitPictureInPicture().catch(() => {});
    else v.requestPictureInPicture().catch(() => {});
  }, []);

  const pickRate = useCallback(
    (r: Rate) => {
      setRate(r);
      showFlash("rate", `${r}×`);
    },
    [setRate, showFlash],
  );
  const stepRate = useCallback(
    (dir: 1 | -1) => {
      const i = RATES.indexOf(rate);
      const nextRate = RATES[Math.min(RATES.length - 1, Math.max(0, i + dir))];
      if (nextRate !== rate) pickRate(nextRate);
    },
    [rate, pickRate],
  );

  const cycleQuality = useCallback(() => {
    const v = videoRef.current;
    if (!v) return;
    resumeRef.current = { t: v.currentTime, play: !v.paused };
    setOverride((quality + 1) % video.renditions.length);
  }, [quality, video.renditions.length]);

  // Speed survives a change of source (a new source resets it)
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    v.defaultPlaybackRate = rate;
    v.playbackRate = rate;
  }, [rate, src]);

  /*
   * Playhead, time and the ambient light, without React renders. While the video plays: once per
   * video frame it presents (requestVideoFrameCallback — 24–60 a second, not the display's 144), or
   * a 30 fps loop where that's missing. Paused: once per jump. Each write only when its value
   * changed, and straight on the two elements that move (a custom property on the player restyled
   * its whole subtree): a paused lesson page used to restyle and relayout the player on every
   * display refresh.
   */
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    let shownP = -1;
    let shownSecond = -1;
    let lastLight = 0;

    const paint = () => {
      if (!v.duration || !Number.isFinite(v.duration)) return;
      const t = v.currentTime;
      const p = Math.min(1, t / v.duration);
      // A tenth of a pixel on a 1000 px timeline is still no change
      if (Math.abs(p - shownP) > 1e-4) {
        shownP = p;
        const pct = `${(p * 100).toFixed(3)}%`;
        if (fillRef.current) fillRef.current.style.width = pct;
        if (headRef.current) headRef.current.style.left = pct;
      }
      if (rangeRef.current && !scrubbingRef.current) rangeRef.current.value = String(t);
      const s = Math.floor(t);
      if (s !== shownSecond && timeRef.current) {
        shownSecond = s;
        timeRef.current.textContent = formatClock(s);
      }
      // The light changes slowly: 8 times a second is plenty for a 40 px picture
      const canvas = ambientRef.current;
      const now = performance.now();
      if (canvas && !v.paused && v.readyState >= 2 && now - lastLight > 125) {
        lastLight = now;
        try {
          canvas.getContext("2d")?.drawImage(v, 0, 0, canvas.width, canvas.height);
        } catch {
          // A video from another origin without CORS: no ambient light, the rest works
        }
      }
    };

    return watchVideoFrames(v, paint);
  }, []);

  useEffect(() => {
    const onChange = () => setFullscreen(document.fullscreenElement === rootRef.current && rootRef.current !== null);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  // Leaving: the position is saved when the tab is hidden or the page closes, and when the lesson
  // changes (a pending seek report goes out at once)
  useReportOnLeave(report);
  useEffect(
    () => () => {
      window.clearTimeout(seekTimerRef.current);
      report(true);
    },
    [report],
  );

  // The rate menu closes on a click elsewhere and on Escape
  useEffect(() => {
    if (!rateMenu) return;
    const onPointer = (e: PointerEvent) => {
      if (!(e.target as Element | null)?.closest("[data-rate-menu]")) setRateMenu(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        setRateMenu(false);
      }
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey, true);
    };
  }, [rateMenu]);

  // Keys: physical ones (e.code), so they work in the Russian layout too
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const el = e.target instanceof HTMLElement ? e.target : null;
      const typing = el && (el.isContentEditable || /^(TEXTAREA|SELECT)$/.test(el.tagName) || (el.tagName === "INPUT" && el !== rangeRef.current));
      if (typing) return;
      if (document.querySelector('[role="dialog"][aria-modal="true"]')) return;
      // Menus and option groups use the arrows themselves
      if (el?.closest('[role="menu"], [role="radiogroup"], [role="tablist"]')) return;
      const inside = Boolean(el && rootRef.current?.contains(el));
      if (embed && !inside) return;
      const onControl = Boolean(el?.closest("button, a"));
      const v = videoRef.current;
      let handled = true;
      switch (e.code) {
        case "Space":
          if (onControl) return;
          togglePlay();
          break;
        case "KeyK":
          togglePlay();
          break;
        case "KeyJ":
          seekBy(-JUMP_STEP);
          break;
        case "KeyL":
          seekBy(JUMP_STEP);
          break;
        case "ArrowLeft":
          seekBy(-SEEK_STEP);
          break;
        case "ArrowRight":
          seekBy(SEEK_STEP);
          break;
        case "ArrowUp":
        case "ArrowDown":
          if (!inside) return;
          nudgeVolume(e.code === "ArrowUp" ? 0.1 : -0.1);
          break;
        case "KeyM":
          toggleMute();
          break;
        case "KeyF":
          toggleFullscreen();
          break;
        case "Comma":
        case "Period":
          if (!e.shiftKey) return;
          stepRate(e.code === "Period" ? 1 : -1);
          break;
        default:
          if (/^Digit\d$/.test(e.code) && v?.duration && startedRef.current) {
            v.currentTime = (Number(e.code.slice(5)) / 10) * v.duration;
          } else handled = false;
      }
      if (handled) e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [embed, togglePlay, seekBy, nudgeVolume, toggleMute, toggleFullscreen, stepRate]);

  /* ── Timeline hover: the time and the chapter under the pointer ── */
  const onTimelineMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const box = timelineRef.current?.getBoundingClientRect();
    if (!box || !length) return;
    const x = Math.min(box.width, Math.max(0, e.clientX - box.left));
    const t = (x / box.width) * length;
    if (tipRef.current) tipRef.current.style.left = `${Math.min(box.width - 40, Math.max(40, x))}px`;
    if (tipTimeRef.current) tipTimeRef.current.textContent = formatClock(t);
    if (tipTitleRef.current) {
      const c = chapters[chapterAt(chapters, t)];
      tipTitleRef.current.textContent = c?.title ?? "";
    }
  };

  const markers = length > 0 ? chapters.filter((c) => c.at > 0 && c.at < length) : [];

  return (
    <div className="relative isolate">
      {/* The video's own light spilling around the player */}
      {!fullscreen && !embed && (
        <canvas
          ref={ambientRef}
          width={40}
          height={Math.round(40 / video.aspect)}
          aria-hidden
          className={cn(
            "pointer-events-none absolute -top-[8%] -left-[6%] -z-10 h-[90%] w-[112%] blur-[60px] saturate-150 transition-opacity duration-1000",
            playing ? "opacity-50" : "opacity-0",
          )}
        />
      )}

      <div
        ref={rootRef}
        className={cn(
          embed ? "overflow-hidden rounded-lg" : "glass overflow-hidden rounded-[1.6rem] p-1.5 sm:p-2",
          fullscreen && "flex size-full flex-col rounded-none border-0 bg-black p-3 sm:p-4",
        )}
      >
        <div
          className={cn("relative overflow-hidden bg-black", fullscreen ? "min-h-0 flex-1" : embed ? "rounded-lg" : "rounded-[1.15rem]")}
          style={fullscreen ? undefined : { aspectRatio: String(video.aspect) }}
        >
          <video
            ref={videoRef}
            src={src}
            playsInline
            preload="metadata"
            aria-label={title}
            onClick={togglePlay}
            onDoubleClick={toggleFullscreen}
            onPlay={() => {
              setPlaying(true);
              setEnded(false);
            }}
            onPause={() => {
              setPlaying(false);
              report();
            }}
            onWaiting={() => setWaiting(true)}
            onPlaying={() => setWaiting(false)}
            onCanPlay={() => setWaiting(false)}
            onSeeked={() => {
              window.clearTimeout(seekTimerRef.current);
              seekTimerRef.current = window.setTimeout(() => report(), 1200);
            }}
            onTimeUpdate={(e) => {
              const v = e.currentTarget;
              if (v.duration && Number.isFinite(v.duration)) lastKnownRef.current = { t: v.currentTime, d: v.duration };
              if (!v.paused && Math.abs(v.currentTime - lastReportRef.current) >= REPORT_EVERY) report();
              const s = Math.floor(v.currentTime);
              if (s !== lastSecondRef.current) {
                lastSecondRef.current = s;
                callbacks.current.onTime?.(v.currentTime);
                rangeRef.current?.setAttribute("aria-valuetext", `${formatClock(s)} из ${formatClock(v.duration || length)}`);
              }
            }}
            onEnded={() => {
              setPlaying(false);
              setEnded(true);
              report(true);
              if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
            }}
            onVolumeChange={(e) => {
              setMuted(e.currentTarget.muted);
              setVolume(e.currentTarget.volume);
            }}
            onLoadedMetadata={(e) => {
              const v = e.currentTarget;
              if (Number.isFinite(v.duration)) setDuration(v.duration);
              v.defaultPlaybackRate = rate;
              v.playbackRate = rate;
              const pending = pendingRef.current;
              const resume = resumeRef.current;
              if (pending !== null) {
                pendingRef.current = null;
                v.currentTime = pending;
              } else if (resume) {
                resumeRef.current = null;
                v.currentTime = resume.t;
                if (resume.play) v.play().catch(() => {});
              }
            }}
            onProgress={(e) => {
              const v = e.currentTarget;
              const b = v.buffered;
              if (v.duration && b.length && bufferRef.current) bufferRef.current.style.width = `${((b.end(b.length - 1) / v.duration) * 100).toFixed(2)}%`;
            }}
            className={cn("size-full cursor-pointer", fullscreen ? "object-contain" : "object-cover")}
          />

          {video.demo && (
            <span className="pointer-events-none absolute top-3 left-3 z-[5] rounded-full border border-white/14 bg-ink-950/65 px-2.5 py-1 text-xs font-semibold text-fg/85 backdrop-blur-md">
              Демо-ролик вместо разбора
            </span>
          )}

          {waiting && started && !ended && (
            <span className="pointer-events-none absolute inset-0 flex items-center justify-center" role="status" aria-label="Загрузка видео">
              <LoaderCircle size={34} className="animate-spin text-fg/80" />
            </span>
          )}

          {flash && (
            <span key={flash.id} aria-hidden className="pointer-events-none absolute inset-0 z-[2] flex items-center justify-center">
              <span className="player-flash inline-flex h-16 min-w-16 items-center justify-center gap-1.5 rounded-full bg-ink-950/55 px-4 text-fg backdrop-blur-md">
                {flash.icon === "play" && <Play size={26} className="translate-x-0.5" fill="currentColor" />}
                {flash.icon === "pause" && <Pause size={26} fill="currentColor" />}
                {flash.icon === "back" && <Undo2 size={22} />}
                {flash.icon === "fwd" && <Redo2 size={22} />}
                {flash.icon === "rate" && <Gauge size={22} />}
                {flash.text && <span className="font-mono text-[15px] font-semibold tabular-nums">{flash.text}</span>}
              </span>
            </span>
          )}

          {/* Before the first play: the cover, «Смотреть» or «Продолжить с…» */}
          {!started && <StartCover cover={cover} title={title} resumeAt={resumeAt} onStart={begin} />}

          {/* The end: seen, what's next */}
          {ended && <EndScreen title={endTitle} next={next} onReplay={() => begin(0)} />}

        </div>

        {/* Transport */}
        <div className={cn(embed ? "px-0.5 pt-2" : "px-2 pt-2.5 pb-1.5 sm:px-3", !started && "pointer-events-none opacity-60")} inert={!started}>
          <div
            ref={timelineRef}
            onPointerMove={onTimelineMove}
            className="player-timeline relative h-7 rounded-lg has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-accent-soft"
          >
            {/* Ruler */}
            <div aria-hidden className="absolute inset-x-0 top-0 flex justify-between">
              {Array.from({ length: 31 }, (_, i) => (
                <span key={i} className={cn("w-px bg-white/14", i % 5 === 0 ? "h-2" : "h-1")} />
              ))}
            </div>
            {/* Chapters: a keyframe diamond on the ruler and a gap in the bar */}
            {markers.map((c) => (
              <span key={c.at} aria-hidden className="absolute top-0 -translate-x-1/2" style={{ left: `${(c.at / length) * 100}%` }}>
                <span className="block size-[7px] rotate-45 rounded-[1.5px] border border-accent/60 bg-ink-950" />
              </span>
            ))}
            <div aria-hidden className="player-track absolute inset-x-0 top-1/2 mt-1 h-1.5 -translate-y-1/2 overflow-hidden rounded-full bg-white/10">
              <div ref={bufferRef} className="absolute inset-y-0 left-0 w-0 bg-white/15" />
              <div ref={fillRef} className="absolute inset-y-0 left-0 w-0 rounded-full bg-gradient-to-r from-accent-strong/60 via-accent to-accent-soft" />
              {markers.map((c) => (
                <span key={c.at} className="absolute inset-y-0 w-[3px] -translate-x-1/2 bg-ink-950" style={{ left: `${(c.at / length) * 100}%` }} />
              ))}
            </div>
            <div
              ref={headRef}
              aria-hidden
              className="absolute top-0 bottom-0 left-0 w-px -translate-x-1/2 bg-accent-soft shadow-[0_0_8px_rgb(var(--rgb-accent)/0.8)]"
            >
              <span className="absolute -top-0.5 left-1/2 h-2.5 w-3 -translate-x-1/2 rounded-b-[4px] bg-accent-soft" />
            </div>
            <span ref={tipRef} aria-hidden className="player-tip pointer-events-none absolute bottom-[calc(100%+0.4rem)] z-10 flex max-w-56 flex-col items-center rounded-xl border border-white/10 bg-ink-950/90 px-2.5 py-1.5 text-center shadow-[0_10px_30px_-10px_rgb(0_0_0/0.9)] backdrop-blur-md">
              <span ref={tipTimeRef} className="font-mono text-[11px] text-accent-soft tabular-nums" />
              <span ref={tipTitleRef} className="mt-0.5 max-w-full truncate text-[11.5px] text-fg/85 empty:hidden" />
            </span>
            <input
              ref={rangeRef}
              type="range"
              min={0}
              max={length || 1}
              step="any"
              defaultValue={0}
              aria-label="Перемотка"
              onPointerDown={() => {
                scrubbingRef.current = true;
                timelineRef.current?.setAttribute("data-scrub", "");
              }}
              onPointerUp={() => {
                scrubbingRef.current = false;
                timelineRef.current?.removeAttribute("data-scrub");
              }}
              onInput={(e) => {
                const v = videoRef.current;
                if (v) v.currentTime = Number(e.currentTarget.value);
              }}
              onKeyDown={(e) => {
                // Arrows are handled above (±5 s); no native tiny step
                if (e.key.startsWith("Arrow")) e.preventDefault();
              }}
              className="absolute inset-0 size-full cursor-pointer appearance-none opacity-0"
            />
          </div>

          <div className="mt-1 flex items-center gap-1 sm:gap-1.5">
            <ControlButton ref={playBtnRef} onClick={togglePlay} label={playing ? "Пауза (K)" : "Смотреть (K)"}>
              {playing ? <Pause size={16} /> : <Play size={16} />}
            </ControlButton>
            <ControlButton onClick={() => seekBy(-JUMP_STEP)} label="Назад на 10 секунд (J)">
              <Undo2 size={16} />
            </ControlButton>
            <ControlButton onClick={() => seekBy(JUMP_STEP)} label="Вперёд на 10 секунд (L)">
              <Redo2 size={16} />
            </ControlButton>
            <p className="ml-1.5 font-mono text-[11.5px] whitespace-nowrap text-accent-soft tabular-nums sm:text-[12px]">
              <span ref={timeRef}>0:00</span>
              <span className="text-dim"> / {formatClock(length)}</span>
            </p>
            <span className="flex-1" />
            <span className="group/vol hidden items-center sm:flex">
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={muted ? 0 : volume}
                onChange={(e) => {
                  const v = videoRef.current;
                  if (!v) return;
                  v.volume = Number(e.currentTarget.value);
                  v.muted = v.volume === 0;
                }}
                aria-label="Громкость"
                className="mr-1 h-1 w-0 cursor-pointer accent-[var(--color-accent)] opacity-0 transition-[width,opacity] duration-300 group-focus-within/vol:w-20 group-focus-within/vol:opacity-100 group-hover/vol:w-20 group-hover/vol:opacity-100"
              />
              <ControlButton onClick={toggleMute} label={muted ? "Включить звук (M)" : "Выключить звук (M)"}>
                {muted || volume === 0 ? <VolumeX size={16} /> : <Volume2 size={16} />}
              </ControlButton>
            </span>
            <span className="sm:hidden">
              <ControlButton onClick={toggleMute} label={muted ? "Включить звук" : "Выключить звук"}>
                {muted || volume === 0 ? <VolumeX size={16} /> : <Volume2 size={16} />}
              </ControlButton>
            </span>

            {/* Speed */}
            <div data-rate-menu className="relative">
              <button
                type="button"
                onClick={() => setRateMenu((o) => !o)}
                aria-haspopup="menu"
                aria-expanded={rateMenu}
                aria-label={`Скорость: ${rate}×`}
                title="Скорость (Shift + < / >)"
                className={cn(
                  "inline-flex h-8 min-w-11 items-center justify-center rounded-xl border px-2 font-mono text-[11.5px] transition sm:h-9",
                  rate !== 1 ? "border-accent/35 bg-accent/10 text-accent-soft" : "border-white/10 bg-white/[0.05] text-fg/80 hover:bg-white/10",
                )}
              >
                {rate}×
              </button>
              <div
                role="menu"
                aria-label="Скорость"
                data-open={rateMenu || undefined}
                inert={!rateMenu}
                className="menu-pop glass glass-strong absolute right-0 bottom-[calc(100%+0.5rem)] z-20 w-36 origin-bottom-right rounded-[1.1rem] p-1.5"
              >
                {RATES.map((r) => (
                  <button
                    key={r}
                    type="button"
                    role="menuitemradio"
                    aria-checked={r === rate}
                    onClick={() => {
                      pickRate(r);
                      setRateMenu(false);
                    }}
                    className={cn(
                      "flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left font-mono text-[12.5px] transition",
                      r === rate ? "bg-white/[0.07] text-fg" : "text-fg/70 hover:bg-white/[0.05] hover:text-fg",
                    )}
                  >
                    {r === 1 ? "1× обычная" : `${r}×`}
                    <Check size={13} aria-hidden className={cn("text-accent", r === rate ? "opacity-100" : "opacity-0")} />
                  </button>
                ))}
              </div>
            </div>

            {video.renditions.length > 1 && (
              <button
                type="button"
                onClick={cycleQuality}
                aria-label={`Качество: ${rendition.label}. Переключить`}
                title="Качество видео"
                className="hidden h-9 items-center rounded-xl border border-white/10 bg-white/[0.05] px-2.5 font-mono text-[11px] text-fg/80 transition hover:bg-white/10 sm:inline-flex"
              >
                {rendition.label}
              </button>
            )}
            {pip && (
              <span className="hidden sm:inline-flex">
                <ControlButton onClick={togglePip} label="Картинка в картинке">
                  <PictureInPicture2 size={16} />
                </ControlButton>
              </span>
            )}
            <ControlButton onClick={toggleFullscreen} label={fullscreen ? "Выйти из полноэкранного режима (F)" : "Во весь экран (F)"}>
              {fullscreen ? <Minimize size={16} /> : <Maximize size={16} />}
            </ControlButton>
          </div>
        </div>
      </div>
    </div>
  );
}

function ControlButton({ label, onClick, children, ref }: { label: string; onClick: () => void; children: React.ReactNode; ref?: React.Ref<HTMLButtonElement> }) {
  return (
    <button
      ref={ref}
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className="inline-flex size-8 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.05] text-fg/80 transition hover:bg-white/10 hover:text-fg sm:size-9"
    >
      {children}
    </button>
  );
}
