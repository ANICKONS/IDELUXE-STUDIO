"use client";

import { useCallback, useRef } from "react";
import { Volume2 } from "lucide-react";
import { openReel } from "@/features/reel/events";
import { formatClock } from "@/lib/format";
import { cn } from "@/lib/utils";
import { PanelTitle } from "@/features/landing/sections/hero/editor/editor-parts";
import { FeedAbout, FeedBin, FeedMedia, FeedTimeline, OpenHint, pad2 } from "@/features/landing/sections/hero/editor/feed-parts";
import { editsFeed as feed, feedOffset, feedReel } from "@/features/landing/sections/hero/editor/feed-sequence";
import { useFeedPlayer, useSwipe } from "@/features/landing/sections/hero/editor/use-feed-player";

const COUNT = feed.items.length;

/**
 * «Шоурил Edits»: horizontal 16:9 edits (content/edits.ts → edits) in the program monitor, laid
 * out like the «Шоурил VFX» view (the same columns, so the monitor is just as big).
 * - One edit plays at a time (muted); the next one comes in with a zoom dissolve and a flash, like a
 *   cut in an edit, and its title slides in at the bottom for a moment.
 * - Switch with the timeline (the edits stand on it one after another like clips, scrubbing switches
 *   them), the transport, the project bin, ←/→, a swipe or a trackpad gesture over the monitor.
 * - A click on the monitor opens the edit with sound in the reel player, which flies out of it.
 * Covers load once the tab has been pointed at (`primed`), videos once it has been opened (`opened`),
 * and only for the current edit and its neighbours.
 */
export function EditsView({
  active,
  primed,
  opened,
  className,
  ...panel
}: { active: boolean; primed: boolean; opened: boolean; className?: string } & React.HTMLAttributes<HTMLDivElement>) {
  const rootRef = useRef<HTMLDivElement>(null);
  const screenRef = useRef<HTMLDivElement>(null);
  const playheadRef = useRef<HTMLDivElement>(null);
  const timecodeRef = useRef<HTMLSpanElement>(null);
  const player = useFeedPlayer(feed, active, { rootRef, progressRef: screenRef, playheadRef, timecodeRef });
  const { index, go, step } = player;
  const item = feed.items[index];

  const open = useCallback(() => {
    const shot = screenRef.current?.querySelector<HTMLElement>("[data-shot][data-current]") ?? screenRef.current;
    openReel(feedReel(feed, feed.items[index]), shot ?? null);
  }, [index, screenRef]);
  const pick = (i: number) => (i === index ? open() : go(i));

  const swipe = useSwipe(screenRef, {
    onDrag: (dx) => screenRef.current?.style.setProperty("--drag", `${dx.toFixed(1)}px`),
    onSwipe: (dx) => {
      if (Math.abs(dx) >= 40) step(dx < 0 ? 1 : -1);
    },
    onStep: step,
  });

  return (
    <div ref={rootRef} className={cn("flex flex-col", className)} {...panel}>
      {/* Like «Шоурил VFX» (vfx-view.tsx): bin | program monitor | about. The monitor column is at
          least as wide as there and at least half the window: the 16:9 screen inside fits the room
          by width or by height, whichever runs out first */}
      <div className="grid min-h-0 flex-1 grid-cols-1 gap-px bg-white/[0.05] md:grid-cols-[minmax(0,1fr)_190px] lg:grid-cols-[minmax(0,1fr)_max(var(--editor-monitor,calc(100%_-_442px)),50%)_minmax(0,0.76fr)]">
        <FeedBin feed={feed} index={index} playing={player.playing} primed={primed} onPick={pick} />

        {/* Program monitor */}
        <div data-enter className="flex min-h-0 flex-col bg-ink-950/70 p-2.5 [--d:1] sm:p-3">
          <div className="hidden items-center justify-between gap-3 px-0.5 pb-2 sm:flex">
            <PanelTitle>Программа: {feed.label}</PanelTitle>
            <span aria-hidden className="shrink-0 font-mono text-[10px] whitespace-nowrap text-dim">
              {pad2(index + 1)} / {pad2(COUNT)} · {feed.ratio}
            </span>
          </div>

          {/* The screen is as big as fits the room, at 16:9 */}
          <div className="edit-fit relative min-h-0 flex-1">
            <div
              ref={screenRef}
              {...swipe}
              onKeyDown={(e) => {
                if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
                e.preventDefault();
                step(e.key === "ArrowLeft" ? -1 : 1);
              }}
              className="edit-screen absolute top-1/2 left-1/2 -translate-1/2 touch-pan-y overflow-hidden rounded-lg bg-black select-none"
              style={{ ["--drag" as string]: "0px" }}
            >
              {feed.items.map((it, i) => {
                const o = feedOffset(i, index, COUNT);
                const a = Math.abs(o);
                return (
                  <div key={it.id} data-shot data-reel-tilt="0" data-current={a === 0 || undefined} className="edit-shot absolute inset-0 overflow-hidden">
                    <FeedMedia item={it} index={i} offset={o} primed={primed} opened={opened} bindVideo={player.bindVideo} onEnded={player.onEnded} />
                  </div>
                );
              })}

              {/* A flash on every cut, and the edit's title slides in at the bottom for a moment */}
              <span key={`flash:${index}`} aria-hidden className="edit-flash" />
              <span
                key={`title:${active}:${index}`}
                aria-hidden
                className="edit-title pointer-events-none absolute bottom-4 left-4 z-10 max-w-[70%] rounded-lg bg-black/50 px-2.5 py-1.5 backdrop-blur-md max-md:hidden"
              >
                <span className="block truncate text-[12px] font-semibold text-white sm:text-[13px]">{item.title}</span>
                <span className="block truncate text-[10.5px] text-white/70">
                  {item.author}
                  {item.tags?.length ? <span className="text-accent-soft"> · {item.tags.join(" ")}</span> : null}
                </span>
              </span>

              {/* Action-safe guide and the current edit's progress, like a program monitor */}
              <span aria-hidden className="pointer-events-none absolute inset-[5%] z-10 rounded-[2px] border border-dashed border-white/[0.1]" />
              <span aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-[3px] bg-white/10">
                <span data-ep className="block h-full origin-left bg-gradient-to-r from-accent-strong to-accent-soft will-change-transform" style={{ transform: "scaleX(0)" }} />
              </span>

              <button
                type="button"
                onClick={open}
                aria-label={`Смотреть со звуком: «${item.title}», ${item.author}, ${formatClock(item.duration)}. Стрелки — другой эдит`}
                className="group/shot absolute inset-0 z-20 cursor-pointer rounded-lg focus-visible:-outline-offset-2"
              >
                <OpenHint show="group-hover/shot:opacity-100 group-focus-visible/shot:opacity-100" />
              </button>
            </div>
          </div>

          {/* Phones (no «О ролике» panel beside): what is playing, and the way to hear it */}
          <div className="mt-2 flex items-center gap-2 px-0.5 md:hidden">
            <p key={item.id} className="min-w-0 flex-1 animate-fade-in truncate text-[12px]">
              <span className="font-semibold text-fg">{item.title}</span>
              <span className="text-dim"> · {item.author}</span>
            </p>
            <button type="button" onClick={open} className="btn btn-glass h-7 shrink-0 gap-1.5 px-2.5 text-[11px]">
              <Volume2 size={13} /> Со звуком
            </button>
          </div>
        </div>

        <FeedAbout item={item} onOpen={open} />
      </div>

      <FeedTimeline
        feed={feed}
        index={index}
        primed={primed}
        wantPlay={player.wantPlay}
        onPrev={player.prev}
        onNext={() => step(1)}
        onToggle={player.togglePlay}
        onScrub={player.onScrub}
        playheadRef={playheadRef}
        timecodeRef={timecodeRef}
      />
    </div>
  );
}
