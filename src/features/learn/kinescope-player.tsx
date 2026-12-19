"use client";

import { load } from "@kinescope/player-iframe-api-loader";
import { useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import { LoaderCircle, RotateCw, TriangleAlert } from "lucide-react";
import type { PlayerHandle } from "@/features/learn/player";
import { EndScreen, StartCover, type NextLesson } from "@/features/learn/player-overlays";
import type { Chapter, KinescopeVideo } from "@/features/learn/types";
import { useReportOnLeave } from "@/features/learn/use-report-on-leave";

type Player = Kinescope.IframePlayer.Player;

/** How often the position is saved while playing, s of video (as in player.tsx). */
const REPORT_EVERY = 15;
/** The site's accent (styles/tokens.css → --color-accent): the player's progress bar and buttons. */
const ACCENT = "#d6b583";

/**
 * A lesson streamed from Kinescope. Inside the site's frame sits Kinescope's own player (its
 * controls, adaptive quality, DRM, full screen), driven through its iframe API
 * (@kinescope/player-iframe-api-loader): the cover with «Продолжить с…» and the end screen are the
 * site's own (player-overlays.tsx), the chapters beside it jump through `seek`, and where it is gets
 * reported like in player.tsx — every 15 s of watching, on pause, after a jump, at the end, when the
 * tab is hidden or closed.
 *
 * The playback token goes in the link as `drmauthtoken`: with DRM on (Kinescope encrypts the
 * project), Kinescope hands it to /api/kinescope/drm before giving out the key, and on
 * hardware-backed sessions screenshots and screen recordings of the picture come out black. No
 * watermark over the picture. Kinescope's own memory of the position is off: the account's
 * progress on the server decides where to resume.
 */
export function KinescopePlayer({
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
}: {
  ref?: React.Ref<PlayerHandle>;
  title: string;
  video: KinescopeVideo;
  chapters: Chapter[];
  cover: React.ReactNode;
  fallbackDuration: number;
  resumeAt: number | null;
  next?: NextLesson | null;
  onReport: (report: { position: number; duration: number }) => void;
  onTime?: (t: number) => void;
}) {
  const [started, setStarted] = useState(false);
  /**
   * The picture has moved once, or the start was given its time (the browser may refuse a play
   * with sound: Kinescope's own play button is then right under it). Until then — a spinner.
   */
  const [settled, setSettled] = useState(false);
  const [ended, setEnded] = useState(false);
  const [failed, setFailed] = useState(false);

  const wrapRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<Player | null>(null);
  const startedRef = useRef(false);
  const playingRef = useRef(false);
  /** A start asked for before the player was created (its script still loading). */
  const pendingRef = useRef<number | null>(null);
  const lastKnownRef = useRef<{ t: number; d: number }>({ t: 0, d: 0 });
  const lastReportRef = useRef(-1);
  const lastSecondRef = useRef(-1);
  const seekTimerRef = useRef(0);
  const settleTimerRef = useRef(0);
  const callbacks = useRef({ onReport, onTime });
  /**
   * Read once, when the player is created: a fresh token from a later render of the page must not
   * tear down a video that is playing (a new player only for another video).
   */
  const setupRef = useRef({ title, chapters, fallbackDuration, token: video.token });

  useEffect(() => {
    callbacks.current = { onReport, onTime };
  });

  /** Tells the page where the video is (skipped while nothing new happened). */
  const report = useCallback((force = false) => {
    const known = lastKnownRef.current;
    if (!startedRef.current || !known.d) return;
    if (!force && Math.abs(known.t - lastReportRef.current) < 0.5) return;
    if (force && known.t === lastReportRef.current) return;
    lastReportRef.current = known.t;
    callbacks.current.onReport({ position: known.t, duration: known.d });
  }, []);

  const run = useCallback(async (t: number) => {
    const player = playerRef.current;
    if (!player) return;
    try {
      // Play first: a jump into a video that hasn't started loading yet may be dropped
      await player.play();
      if (t > 0) await player.seekTo(t);
    } catch {
      // The player shows what went wrong itself (its own error screen)
    }
    // Keys (space, arrows, F) go to Kinescope's player from now on
    wrapRef.current?.querySelector("iframe")?.focus({ preventScroll: true });
  }, []);

  const start = useCallback(
    (t: number) => {
      startedRef.current = true;
      setStarted(true);
      setEnded(false);
      window.clearTimeout(settleTimerRef.current);
      settleTimerRef.current = window.setTimeout(() => setSettled(true), 6000);
      // Kinescope takes commands as soon as the player exists; its own «Loaded» only comes once
      // the video starts loading, i.e. after the first play
      if (playerRef.current) void run(t);
      else pendingRef.current = t;
    },
    [run],
  );

  const seek = useCallback(
    (t: number) => {
      if (!startedRef.current) return start(t);
      setEnded(false);
      void run(t);
    },
    [start, run],
  );

  useImperativeHandle(ref, () => ({ seek }), [seek]);

  /* ── The player: created for this video and account, destroyed on leaving ── */
  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    let cancelled = false;
    // Kinescope replaces the element it's given with its iframe: give it one React doesn't own
    const host = document.createElement("div");
    wrap.replaceChildren(host);

    const { title: name, chapters: marks, fallbackDuration: length, token } = setupRef.current;
    const url = new URL(video.url);
    if (token) url.searchParams.set("drmauthtoken", token);
    lastKnownRef.current = { t: 0, d: length };

    // The current player script (it always loads the latest one) takes more than the loader's
    // older types list (`ui.title`; `theme` without a watermark), hence the cast
    const options = {
      url: url.toString(),
      size: { width: "100%", height: "100%" },
      // A lesson never loops, whatever its player template in Kinescope says
      behavior: { autoPlay: false, loop: false, playsInline: true, localStorage: { time: false } },
      ui: { language: "ru", title: false },
      theme: { colors: { primary: ACCENT } },
      playlist: [{ title: name, chapters: marks.map((c) => ({ position: c.at, title: c.title })) }],
    } as unknown as Kinescope.IframePlayer.CreateOptions;

    const attach = (player: Player) => {
      const E = player.Events;
      player.on(E.Loaded, ({ data }) => {
        if (data.duration) lastKnownRef.current.d = data.duration;
      });
      player.on(E.DurationChange, ({ data }) => {
        if (data.duration) lastKnownRef.current.d = data.duration;
      });
      player.on(E.TimeUpdate, ({ data }) => {
        const t = data.currentTime;
        lastKnownRef.current.t = t;
        if (playingRef.current && Math.abs(t - lastReportRef.current) >= REPORT_EVERY) report();
        const s = Math.floor(t);
        if (s !== lastSecondRef.current) {
          lastSecondRef.current = s;
          callbacks.current.onTime?.(t);
        }
      });
      player.on(E.Playing, () => {
        playingRef.current = true;
        window.clearTimeout(settleTimerRef.current);
        setSettled(true);
        setEnded(false);
      });
      player.on(E.Pause, () => {
        playingRef.current = false;
        report();
      });
      player.on(E.Seeked, () => {
        window.clearTimeout(seekTimerRef.current);
        seekTimerRef.current = window.setTimeout(() => report(), 1200);
      });
      player.on(E.Ended, () => {
        playingRef.current = false;
        lastKnownRef.current.t = lastKnownRef.current.d;
        report(true);
        setEnded(true);
        player.setFullscreen(false).catch(() => {});
      });
    };

    load()
      .then((factory) => (cancelled ? null : factory.create(host, options)))
      .then((player) => {
        if (!player) return;
        if (cancelled) return void player.destroy().catch(() => {});
        playerRef.current = player;
        const iframe = wrap.querySelector("iframe");
        if (iframe) iframe.title = name;
        attach(player);
        const pending = pendingRef.current;
        if (pending !== null) {
          pendingRef.current = null;
          void run(pending);
        }
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });

    return () => {
      cancelled = true;
      report(true);
      window.clearTimeout(seekTimerRef.current);
      window.clearTimeout(settleTimerRef.current);
      const player = playerRef.current;
      playerRef.current = null;
      pendingRef.current = null;
      playingRef.current = false;
      player?.destroy().catch(() => {});
      wrap.replaceChildren();
    };
  }, [video.url, report, run]);

  // Leaving: the position is saved when the tab is hidden or the page closes
  useReportOnLeave(report);

  return (
    <div className="glass overflow-hidden rounded-[1.6rem] p-1.5 sm:p-2">
      <div className="relative aspect-video overflow-hidden rounded-[1.15rem] bg-black">
        {/* Kinescope's iframe goes in here; it can't be reached (focus, clicks) under the cover */}
        <div ref={wrapRef} aria-label={title} className="absolute inset-0 [&_iframe]:block [&_iframe]:size-full [&_iframe]:border-0" inert={!started || ended || failed} />

        {started && !settled && !failed && (
          <span className="pointer-events-none absolute inset-0 z-[2] flex items-center justify-center" role="status" aria-label="Загрузка видео">
            <LoaderCircle size={34} className="animate-spin text-fg/80" />
          </span>
        )}

        {failed && (
          <div className="absolute inset-0 z-[5] flex flex-col items-center justify-center gap-3 bg-ink-950/80 p-6 text-center backdrop-blur-sm" role="alert">
            <TriangleAlert size={26} aria-hidden className="text-accent-soft" />
            <p className="font-display text-lg font-semibold">Плеер не загрузился</p>
            <p className="max-w-sm text-[13.5px] leading-relaxed text-muted">Проверь подключение или отключи блокировщик для этого сайта.</p>
            <button type="button" onClick={() => window.location.reload()} className="btn btn-glass btn-sm">
              <RotateCw size={14} /> Обновить страницу
            </button>
          </div>
        )}

        {!started && !failed && <StartCover cover={cover} title={title} resumeAt={resumeAt} onStart={start} />}
        {ended && <EndScreen next={next} onReplay={() => seek(0)} />}
      </div>
    </div>
  );
}
