"use client";

import { ArrowUpRight, Hand, Magnet, MousePointer2, Pause, Play, Scissors, SkipBack, SkipForward, Volume2 } from "lucide-react";
import { AppTile } from "@/components/ui/app-tile";
import { site } from "@/config/site";
import { softwareName } from "@/content/edits";
import { formatClock, pluralRu } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Block, Info, Lane, PanelTitle, Playhead, Row, TransportButton } from "@/features/landing/sections/hero/editor/editor-parts";
import type { Feed, FeedItem } from "@/features/landing/sections/hero/editor/feed-sequence";
import { timecode } from "@/features/landing/sections/hero/editor/showreel-edit";

/** Panels shared by the «Edits» and «Reels» views: the project bin, «О ролике», the timeline. */

export const pad2 = (n: number) => String(n).padStart(2, "0");

/** Project bin: every video of the feed, a click makes it current (on the current one — opens it). */
export function FeedBin({
  feed,
  index,
  playing,
  primed,
  onPick,
  className,
}: {
  feed: Feed;
  index: number;
  playing: boolean;
  primed: boolean;
  onPick: (i: number) => void;
  className?: string;
}) {
  const count = feed.items.length;
  const wide = feed.aspect > 1;
  return (
    <aside data-enter className={cn("hidden min-h-0 flex-col bg-ink-900/60 p-3 lg:flex", className)}>
      <div className="flex items-baseline justify-between gap-2">
        <PanelTitle>Проект · {feed.label}</PanelTitle>
        <span className="shrink-0 font-mono text-[10px] text-dim">
          {count} {pluralRu(count, ["клип", "клипа", "клипов"])}
        </span>
      </div>
      <ul className="mt-2.5 min-h-0 flex-1 space-y-1 overflow-y-auto overscroll-contain pr-1 [scrollbar-width:thin] [mask-image:linear-gradient(to_bottom,#000_88%,transparent)]">
        {feed.items.map((item, i) => {
          const current = i === index;
          return (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => onPick(i)}
                aria-current={current || undefined}
                aria-label={current ? `Смотреть со звуком: «${item.title}»` : `Показать «${item.title}»`}
                className={cn(
                  "flex w-full items-center gap-2.5 rounded-lg border px-1.5 py-1.5 text-left transition",
                  current ? "border-accent/35 bg-accent/[0.12]" : "border-transparent hover:bg-white/[0.04]",
                )}
              >
                <span
                  className={cn(
                    "shrink-0 rounded-[4px] bg-ink-950 bg-cover bg-center shadow-[0_0_0_1px_rgb(255_255_255/0.08)]",
                    wide ? "aspect-video w-12" : "aspect-[9/16] w-6",
                  )}
                  style={primed ? { backgroundImage: `url(${item.poster})` } : undefined}
                />
                <span className="min-w-0 flex-1">
                  <span className={cn("block truncate text-[12px] font-semibold", current ? "text-fg" : "text-fg/80")}>{item.title}</span>
                  <span className="block truncate text-[10.5px] text-dim">
                    {item.author} · {item.software}
                  </span>
                </span>
                {current ? (
                  <span aria-hidden data-paused={!playing || undefined} className="feed-eq flex h-3 shrink-0 items-end gap-[2px]">
                    <span data-loop className="h-full w-[3px] rounded-full bg-accent-soft" />
                    <span data-loop className="h-full w-[3px] rounded-full bg-accent-soft" />
                    <span data-loop className="h-full w-[3px] rounded-full bg-accent-soft" />
                  </span>
                ) : (
                  <span className="shrink-0 font-mono text-[10px] text-dim">{formatClock(item.duration)}</span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </aside>
  );
}

/** «О ролике»: what the current video is, how it was made, and a button to watch it with sound. */
export function FeedAbout({ item, onOpen, className }: { item: FeedItem; onOpen: () => void; className?: string }) {
  return (
    <aside data-enter className={cn("hidden min-h-0 flex-col overflow-hidden bg-ink-900/60 p-3 [--d:2] md:flex", className)}>
      <PanelTitle>О ролике</PanelTitle>
      <div key={item.id} className="feed-about mt-2.5 min-h-0 flex-1 animate-fade-in overflow-hidden">
        <div className="flex items-center gap-2.5">
          <AppTile code={item.software} size={30} className="shrink-0" />
          <div className="min-w-0">
            <p className="truncate font-display text-[14px] leading-tight font-semibold text-fg">{item.title}</p>
            <p className="truncate text-[11px] text-muted">{item.author}</p>
          </div>
        </div>
        <dl className="mt-3 space-y-1.5 text-[10px]">
          <Info label="Программа">{softwareName[item.software]}</Info>
          <Info label="Длительность">{formatClock(item.duration)}</Info>
          <Info label="На таймлайне">{timecode(item.start).slice(3)}</Info>
        </dl>
        {item.used?.length ? (
          <div className="feed-about-more mt-3">
            <PanelTitle>Эффекты</PanelTitle>
            <ul className="mt-1.5 flex flex-wrap gap-1">
              {item.used.map((u) => (
                <li key={u} className="rounded-md border border-accent/25 bg-accent/10 px-1.5 py-0.5 text-[10px] text-accent-soft">
                  {u}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
      <div className="mt-2 space-y-2 border-t border-white/6 pt-2.5">
        <button type="button" onClick={onOpen} className="btn btn-glass h-8 w-full px-3 text-[12px]">
          <Volume2 size={14} /> Смотреть со звуком
        </button>
        {item.link ? (
          <a
            href={item.link}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-1 text-[11px] font-semibold text-muted transition hover:text-fg"
          >
            Оригинал <ArrowUpRight size={12} />
          </a>
        ) : (
          <ClipsLink />
        )}
      </div>
    </aside>
  );
}

/** «More videos» → the clips channel in Telegram (config/site.ts → telegram.clips). */
function ClipsLink() {
  return (
    <a
      href={site.telegram.clips.url}
      target="_blank"
      rel="noopener noreferrer"
      className="flex items-center justify-center gap-1 text-[11px] font-semibold text-muted transition hover:text-fg"
    >
      Ещё эдиты в Telegram <ArrowUpRight size={12} />
    </a>
  );
}

/**
 * The feed's timeline: its videos one after another on V1 (covers) and A1 (audio), the transport
 * in the header. Scrubbing it switches the videos (use-feed-player.ts → onScrub).
 */
export function FeedTimeline({
  feed,
  index,
  primed,
  wantPlay,
  onPrev,
  onNext,
  onToggle,
  onScrub,
  playheadRef,
  timecodeRef,
}: {
  feed: Feed;
  index: number;
  primed: boolean;
  wantPlay: boolean;
  onPrev: () => void;
  onNext: () => void;
  onToggle: () => void;
  onScrub: (e: React.PointerEvent<HTMLDivElement>) => void;
  playheadRef: React.Ref<HTMLDivElement>;
  timecodeRef: React.Ref<HTMLSpanElement>;
}) {
  const count = feed.items.length;
  const pct = (seconds: number) => `${(seconds / feed.total) * 100}%`;
  /** Ruler: a mark every second, a label every 5 s (every 10 s below lg). */
  const rulerSeconds = Array.from({ length: Math.floor(feed.total) + 1 }, (_, s) => s);

  return (
    <div data-enter className="border-t border-white/6 bg-ink-900/70 px-2.5 pt-2 pb-3 [--d:3] sm:px-3">
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
        <div className="flex min-w-0 items-center gap-3">
          <PanelTitle className="hidden sm:block">Таймлайн · {feed.label}</PanelTitle>
          <span aria-hidden className="hidden items-center gap-0.5 lg:flex">
            {[MousePointer2, Scissors, Hand, Magnet].map((Icon, i) => (
              <span key={i} className={cn("inline-flex size-6 items-center justify-center rounded-md", i === 0 ? "bg-accent/20 text-accent-soft" : "text-dim")}>
                <Icon size={12} />
              </span>
            ))}
          </span>
          <span aria-hidden className="font-mono text-[11px] text-fg/70 sm:hidden">
            {pad2(index + 1)} / {pad2(count)}
          </span>
        </div>
        <div className="flex items-center gap-1">
          <TransportButton label="К предыдущему ролику" onClick={onPrev}>
            <SkipBack size={13} />
          </TransportButton>
          <TransportButton label={wantPlay ? "Пауза" : "Воспроизвести"} onClick={onToggle} primary>
            {wantPlay ? <Pause size={14} /> : <Play size={14} className="translate-x-px" />}
          </TransportButton>
          <TransportButton label="К следующему ролику" onClick={onNext}>
            <SkipForward size={13} />
          </TransportButton>
        </div>
        <p aria-hidden className="justify-self-end font-mono text-[12px] whitespace-nowrap tabular-nums">
          <span ref={timecodeRef} className="text-accent-soft">
            {timecode(0)}
          </span>
          <span className="hidden text-dim sm:inline"> / {timecode(feed.total)}</span>
        </p>
      </div>

      <div aria-hidden className="relative mt-2">
        <div className="space-y-1">
          <Row label="" className="hidden sm:grid">
            <div className="relative h-4">
              {rulerSeconds.map((s) => (
                <span key={s} className="absolute bottom-0 flex flex-col items-start" style={{ left: pct(s) }}>
                  <span className={cn("font-mono text-[9px] text-dim", s > 0 && "-translate-x-1/2", s % 5 ? "hidden" : s % 10 ? "hidden lg:block" : "block")}>
                    00:{pad2(s)}
                  </span>
                  <span className={cn("w-px bg-white/15", s % 5 ? "h-1" : "h-1.5")} />
                </span>
              ))}
            </div>
          </Row>
          <Row label="V1">
            <Lane className="h-9 sm:h-11">
              {feed.items.map((item, i) => (
                <Block
                  key={item.id}
                  start={item.start}
                  end={item.end}
                  total={feed.total}
                  active={i === index}
                  className="border-accent/45 bg-ink-950 bg-repeat-x text-white/90"
                  style={primed ? { backgroundImage: `url(${item.poster})`, backgroundSize: "auto 100%" } : undefined}
                >
                  <span className="absolute inset-0 bg-gradient-to-r from-black/75 via-black/30 to-black/10" />
                  <span className="relative hidden truncate px-0.5 sm:block">{item.title}</span>
                </Block>
              ))}
            </Lane>
          </Row>
          <Row label="A1">
            <Lane className="h-5 sm:h-6">
              {feed.items.map((item, i) => (
                <Block key={item.id} start={item.start} end={item.end} total={feed.total} className="border-teal/30 bg-teal/[0.07]">
                  <svg viewBox="0 0 100 20" preserveAspectRatio="none" className="absolute inset-0 size-full">
                    <path d={feed.waveforms[i]} fill="rgb(143 185 174 / 0.55)" />
                  </svg>
                </Block>
              ))}
            </Lane>
          </Row>
        </div>

        {/* Scrub area + playhead, aligned with the lanes (header column is 2.25rem + gap) */}
        <div onPointerDown={onScrub} className="absolute top-0 right-0 bottom-0 left-[calc(2.25rem+0.5rem)] cursor-ew-resize touch-pan-y">
          <Playhead playheadRef={playheadRef} />
        </div>
      </div>
    </div>
  );
}

/**
 * One video of the feed in its card: the cover once the tab has been pointed at (`primed`), the
 * video itself once the tab is open (`opened`) for the current card and its neighbours (`offset`
 * −1…1: the current and the next one load ahead). `bindVideo`, `onEnded`: from useFeedPlayer.
 */
export function FeedMedia({
  item,
  index,
  offset,
  primed,
  opened,
  bindVideo,
  onEnded,
}: {
  item: FeedItem;
  index: number;
  offset: number;
  primed: boolean;
  opened: boolean;
  bindVideo: (el: HTMLVideoElement | null) => void;
  onEnded: (i: number) => void;
}) {
  return (
    <>
      {primed && (
        // eslint-disable-next-line @next/next/no-img-element -- a video cover, sized by CSS
        <img src={item.poster} alt="" decoding="async" draggable={false} className="absolute inset-0 size-full object-cover" />
      )}
      {opened && Math.abs(offset) <= 1 && (
        <video
          ref={bindVideo}
          data-index={index}
          src={item.src}
          poster={item.poster}
          muted
          playsInline
          preload={offset === 0 || offset === 1 ? "auto" : "metadata"}
          disablePictureInPicture
          disableRemotePlayback
          tabIndex={-1}
          onEnded={() => onEnded(index)}
          className="absolute inset-0 size-full object-cover"
        />
      )}
    </>
  );
}

/** Round glass play button shown over a video on hover: it opens with sound. */
export function OpenHint({ show, className }: { show: string; className?: string }) {
  return (
    <span aria-hidden className={cn("pointer-events-none absolute inset-0 z-10 flex items-center justify-center opacity-0 transition duration-300", show, className)}>
      <span className="inline-flex size-12 items-center justify-center rounded-full border border-white/30 bg-white/10 shadow-[0_10px_30px_-10px_rgb(0_0_0/0.7)] backdrop-blur-md">
        <Play size={18} strokeWidth={1.75} className="translate-x-0.5 fill-white/90 text-white/90" />
      </span>
    </span>
  );
}
