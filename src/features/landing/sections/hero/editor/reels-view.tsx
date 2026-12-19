"use client";

import { useCallback, useEffect, useRef } from "react";
import { Volume2 } from "lucide-react";
import { openReel } from "@/features/reel/events";
import { cn } from "@/lib/utils";
import { PanelTitle } from "@/features/landing/sections/hero/editor/editor-parts";
import { FeedAbout, FeedBin, FeedMedia, FeedTimeline, OpenHint, pad2 } from "@/features/landing/sections/hero/editor/feed-parts";
import { feedOffset, feedReel, reelsFeed as feed } from "@/features/landing/sections/hero/editor/feed-sequence";
import { SwipeHint, useSwipeHint } from "@/features/landing/sections/hero/editor/swipe-hint";
import { useFeedPlayer, useSwipe } from "@/features/landing/sections/hero/editor/use-feed-player";

const COUNT = feed.items.length;

/**
 * «Шоурил Reels»: vertical 9:16 videos (content/edits.ts → reels) as a TikTok-style feed.
 * - The cards stand in a row, the current one plays in the middle (muted); the neighbours step back,
 *   turn towards it and dim. Swipe or drag them, use ←/→, a trackpad gesture, click a neighbour,
 *   the project bin or the timeline (the videos stand on it one after another like clips).
 * - A click on the current card opens it with sound in the reel player (features/reel), which flies
 *   out of the card and back into it.
 * - Until the visitor swipes, a fingertip every few seconds pulls the cards a little: «Листай»
 *   (swipe-hint.tsx, like the click hint in «Шоурил VFX»).
 * Covers load once the tab has been pointed at (`primed`), videos once it has been opened (`opened`),
 * and only for the current card and its neighbours.
 */
export function ReelsView({
  active,
  primed,
  opened,
  className,
  ...panel
}: { active: boolean; primed: boolean; opened: boolean; className?: string } & React.HTMLAttributes<HTMLDivElement>) {
  const rootRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const playheadRef = useRef<HTMLDivElement>(null);
  const timecodeRef = useRef<HTMLSpanElement>(null);
  const player = useFeedPlayer(feed, active, { rootRef, progressRef: stageRef, playheadRef, timecodeRef });
  const { index, go, step } = player;
  const cards = useRef(new Map<number, HTMLButtonElement>());
  const item = feed.items[index];

  const bindCard = useCallback((el: HTMLButtonElement | null) => {
    if (!el) return;
    const i = Number(el.dataset.index);
    cards.current.set(i, el);
    return () => {
      if (cards.current.get(i) === el) cards.current.delete(i);
    };
  }, []);

  const open = useCallback((i: number) => {
    const card = cards.current.get(i);
    openReel(feedReel(feed, feed.items[i]), card?.querySelector<HTMLElement>("[data-media]") ?? card ?? null);
  }, []);
  const pick = (i: number) => (i === index ? open(i) : go(i));

  /* Focus follows the current card when the feed is driven from the keyboard */
  useEffect(() => {
    const stage = stageRef.current;
    if (stage?.contains(document.activeElement) && document.activeElement !== cards.current.get(index)) {
      cards.current.get(index)?.focus({ preventScroll: true });
    }
  }, [index, stageRef]);

  /* The cards follow the finger while dragging; a long enough swipe moves by one or two */
  const swipe = useSwipe(stageRef, {
    onDrag: (dx) => stageRef.current?.style.setProperty("--drag", `${dx.toFixed(1)}px`),
    onSwipe: (dx) => {
      const width = cards.current.get(index)?.offsetWidth ?? 160;
      if (Math.abs(dx) < Math.min(56, width * 0.28)) return;
      const steps = Math.max(1, Math.min(2, Math.round(Math.abs(dx) / (width * 0.8))));
      step(dx < 0 ? steps : -steps);
    },
    onStep: step,
  });
  const hintPass = useSwipeHint(stageRef, active && opened);

  return (
    <div ref={rootRef} className={cn("flex flex-col", className)} {...panel}>
      <div className="grid min-h-0 flex-1 grid-cols-1 gap-px bg-white/[0.05] md:grid-cols-[minmax(0,1fr)_190px] lg:grid-cols-[minmax(0,0.82fr)_minmax(0,1.5fr)_minmax(0,0.76fr)]">
        <FeedBin feed={feed} index={index} playing={player.playing} primed={primed} onPick={pick} />

        {/* Program monitor = the feed */}
        <div data-enter className="flex min-h-0 flex-col bg-ink-950/70 p-2 [--d:1] sm:p-3">
          <div className="hidden items-center justify-between gap-3 px-0.5 pb-2 sm:flex">
            <PanelTitle>Программа: {feed.label}</PanelTitle>
            <span aria-hidden className="shrink-0 font-mono text-[10px] whitespace-nowrap text-dim">
              {pad2(index + 1)} / {pad2(COUNT)} · {feed.ratio}
            </span>
          </div>

          <div
            ref={stageRef}
            role="group"
            aria-roledescription="лента"
            aria-label="Reels: листай стрелками или свайпом"
            {...swipe}
            onKeyDown={(e) => {
              if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
              e.preventDefault();
              step(e.key === "ArrowLeft" ? -1 : 1);
            }}
            className="reel-stage group/stage relative min-h-0 flex-1 touch-pan-y overflow-hidden rounded-lg bg-[radial-gradient(60%_70%_at_50%_55%,rgb(var(--rgb-accent)/0.1),transparent_70%)] select-none [mask-image:linear-gradient(90deg,transparent,#000_9%,#000_91%,transparent)]"
            style={{ ["--drag" as string]: "0px" }}
          >
            {feed.items.map((it, i) => {
              const o = feedOffset(i, index, COUNT);
              const a = Math.abs(o);
              const current = o === 0;
              const far = a > 2;
              return (
                <button
                  key={it.id}
                  ref={bindCard}
                  type="button"
                  data-index={i}
                  data-current={current || undefined}
                  data-far={far || undefined}
                  inert={far || undefined}
                  tabIndex={current ? 0 : -1}
                  aria-label={current ? `Смотреть со звуком: «${it.title}», ${it.author}` : `Показать «${it.title}»`}
                  onClick={() => pick(i)}
                  className="reel-card group/card absolute top-0 left-1/2 aspect-[9/16] h-full cursor-pointer rounded-xl focus-visible:outline-offset-4"
                  style={{ ["--o" as string]: o, ["--a" as string]: a }}
                >
                  <span data-media data-reel-tilt="0" className="reel-media relative block size-full overflow-hidden rounded-xl bg-ink-950">
                    <FeedMedia item={it} index={i} offset={o} primed={primed} opened={opened} bindVideo={player.bindVideo} onEnded={player.onEnded} />

                    {/* TikTok-style captions over the current card */}
                    <span aria-hidden className="reel-overlay pointer-events-none absolute inset-0">
                      <span className="absolute inset-x-2 top-2 h-[3px] overflow-hidden rounded-full bg-white/20">
                        <span data-ep className="block h-full origin-left rounded-full bg-white/90 will-change-transform" style={{ transform: "scaleX(0)" }} />
                      </span>
                      <span className="absolute top-4 right-2 inline-flex items-center gap-1 rounded-full bg-black/45 px-1.5 py-0.5 text-[10px] font-semibold text-white/90 backdrop-blur-sm">
                        <Volume2 size={11} />
                        <span className="hidden sm:inline">Со звуком</span>
                      </span>
                      <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent px-2.5 pt-10 pb-2.5 text-left sm:px-3 sm:pb-3">
                        <span className="block truncate text-[10.5px] font-semibold text-white/75">{it.author}</span>
                        <span className="mt-0.5 block truncate text-[12.5px] leading-tight font-semibold text-white sm:text-[13.5px]">{it.title}</span>
                        {it.tags?.length ? <span className="mt-1 block truncate text-[10.5px] text-accent-soft">{it.tags.join(" ")}</span> : null}
                      </span>
                    </span>

                    <OpenHint show={current ? "group-hover/card:opacity-100 group-focus-visible/card:opacity-100" : ""} />
                  </span>
                </button>
              );
            })}
            {hintPass > 0 && <SwipeHint key={hintPass} />}
          </div>
        </div>

        <FeedAbout item={item} onOpen={() => open(index)} />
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
