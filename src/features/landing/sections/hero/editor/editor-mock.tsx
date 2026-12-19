"use client";

import "@/features/landing/sections/hero/editor/editor.css";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { readBootPhase, subscribeBoot } from "@/lib/boot";
import { Clapperboard, Film, Smartphone } from "lucide-react";
import { useMediaQuery } from "@/lib/hooks/use-media-query";
import { cn } from "@/lib/utils";
import { EditsView } from "@/features/landing/sections/hero/editor/edits-view";
import { editsFeed, reelsFeed } from "@/features/landing/sections/hero/editor/feed-sequence";
import { ReelsView } from "@/features/landing/sections/hero/editor/reels-view";
import { VfxView } from "@/features/landing/sections/hero/editor/vfx-view";

type ViewId = "vfx" | "edits" | "reels";
type FeedViewId = Exclude<ViewId, "vfx">;

/** The window's views, in the order of their tabs (the first one opens with the page). */
const views: { id: ViewId; label: string; short: string; Icon: typeof Clapperboard; file: string; format: string; count?: number }[] = [
  { id: "vfx", label: "Шоурил VFX", short: "VFX", Icon: Clapperboard, file: "showreel_2026.prproj", format: "1920×1080 · 23,976 fps" },
  { id: "edits", label: "Шоурил Edits", short: "Edits", Icon: Film, file: "edits_2026.prproj", format: "1920×1080 · 16:9", count: editsFeed.items.length },
  { id: "reels", label: "Шоурил Reels", short: "Reels", Icon: Smartphone, file: "reels_2026.prproj", format: "1080×1920 · 9:16", count: reelsFeed.items.length },
];

/**
 * Tabs the visitor has opened on this device (localStorage, "edits,reels"): the first one not yet
 * opened gets a pulsing ring around its counter, one at a time, so the eye goes tab by tab.
 */
const SEEN_KEY = "idx:editor-seen";
const noSubscribe = () => () => {};
function readSeen() {
  try {
    return localStorage.getItem(SEEN_KEY) ?? "";
  } catch {
    return "edits,reels";
  }
}

/**
 * The editor window of the first screen. Three tabs sit on its top edge:
 * «Шоурил VFX» (the showreel in the program monitor with its timeline, vfx-view.tsx), «Шоурил Edits»
 * (horizontal edits one after another in the monitor, edits-view.tsx) and «Шоурил Reels» (a feed of
 * vertical videos, reels-view.tsx); the last two are switched by their own timelines. A switch
 * cross-fades the views with a slide towards the side of the tab while a band of light runs across
 * the window (editor.css).
 * `className` goes on the glass window itself and on the box of its tabs (e.g. its entrance:
 * `arrive` must sit on the glass, not on a wrapper).
 */
export function EditorMock({ className }: { className?: string }) {
  const [view, setView] = useState<ViewId>("vfx");
  /** The first switch has happened: from now on the incoming panels rise one by one. */
  const [switched, setSwitched] = useState(false);
  /** A feed's tab has been pointed at or focused: its covers may load… */
  const [primed, setPrimed] = useState<Record<FeedViewId, boolean>>({ edits: false, reels: false });
  /** …and opened at least once: from now on its videos may load too. */
  const [opened, setOpened] = useState<Record<FeedViewId, boolean>>({ edits: false, reels: false });
  /**
   * The two feed tabs are built (≈750 elements) only once the page has opened and the browser is
   * idle, or as soon as one is pointed at: the first load hydrates just the «Шоурил VFX» view.
   * Built ahead of the first click, so the switch still slides between two live views.
   */
  const [built, setBuilt] = useState(false);
  useEffect(() => {
    if (built) return;
    let idle = 0;
    let timer = 0;
    const later = () => {
      if (readBootPhase() === "loading" || idle || timer) return;
      const run = () => setBuilt(true);
      if (typeof window.requestIdleCallback === "function") idle = window.requestIdleCallback(run, { timeout: 4000 });
      else timer = setTimeout(run, 1500) as unknown as number;
    };
    const unsubscribe = subscribeBoot(later);
    later();
    return () => {
      unsubscribe();
      if (idle) window.cancelIdleCallback(idle);
      clearTimeout(timer);
    };
  }, [built]);
  const seen = useSyncExternalStore(noSubscribe, readSeen, () => "edits,reels");
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const sweepRef = useRef<HTMLSpanElement>(null);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const currentIndex = Math.max(0, views.findIndex((v) => v.id === view));
  const current = views[currentIndex];
  const seenList = seen.split(",");
  const nudge = views.find((v) => v.id !== "vfx" && !seenList.includes(v.id))?.id;

  const prime = (id: ViewId) => {
    if (id !== "vfx" && !primed[id]) setPrimed((p) => ({ ...p, [id]: true }));
    if (id !== "vfx" && !built) setBuilt(true);
  };

  const runSweep = (forward: boolean) => {
    const box = sweepRef.current;
    const band = box?.firstElementChild as HTMLElement | null;
    if (!box || !band || reducedMotion) return;
    const w = box.offsetWidth;
    const b = band.offsetWidth;
    const [from, to] = forward ? [-b, w] : [w, -b];
    band.animate(
      [
        { transform: `translate3d(${from}px, 0, 0) skewX(-14deg)`, opacity: 0 },
        { opacity: 1, offset: 0.3 },
        { opacity: 1, offset: 0.7 },
        { transform: `translate3d(${to}px, 0, 0) skewX(-14deg)`, opacity: 0 },
      ],
      { duration: 900, easing: "cubic-bezier(0.45, 0, 0.2, 1)" },
    );
  };

  const select = (next: ViewId) => {
    prime(next);
    if (next === view) return;
    const forward = views.findIndex((v) => v.id === next) > currentIndex;
    setView(next);
    setSwitched(true);
    if (next !== "vfx") {
      if (!opened[next]) setOpened((o) => ({ ...o, [next]: true }));
      if (!seenList.includes(next)) {
        try {
          localStorage.setItem(SEEN_KEY, [...seenList.filter(Boolean), next].join(","));
        } catch {
          /* private mode: the ring simply pulses again next time */
        }
      }
    }
    runSweep(forward);
  };

  const onTabsKeyDown = (e: React.KeyboardEvent) => {
    const n = views.length;
    const target =
      e.key === "ArrowRight" ? (currentIndex + 1) % n : e.key === "ArrowLeft" ? (currentIndex - 1 + n) % n : e.key === "Home" ? 0 : e.key === "End" ? n - 1 : -1;
    if (target < 0) return;
    e.preventDefault();
    select(views[target].id);
    tabRefs.current[target]?.focus();
  };

  /** What a view needs: active or not, the side it waits on, its tab panel attributes. */
  const viewProps = (id: ViewId, i: number) => ({
    active: view === id,
    id: `editor-panel-${id}`,
    role: "tabpanel",
    "aria-labelledby": `editor-tab-${id}`,
    "data-side": i < currentIndex ? "start" : i > currentIndex ? "end" : undefined,
    "data-active": view === id || undefined,
    inert: view !== id || undefined,
  });

  return (
    <div role="group" aria-label="Окно редактора: шоурилы IDELUXE" className="relative">
      {/* The tabs sit on the window's top edge, half over it: the first thing the eye finds. Outside
          the glass (it clips its overflow), in a box of the window's size that gets the same
          entrance (`className`), so they come in exactly with the window */}
      <div className={cn("pointer-events-none absolute inset-0 z-20", className)}>
        {/* Part of the window: the same dark glass and rim, the window's top edge lit on both sides of
            it (the rails), so the tabs read as the frame's own, not a pill laid over it */}
        <div className="pointer-events-auto absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2">
          <span aria-hidden className="absolute top-1/2 right-[calc(100%-1px)] hidden h-px w-48 -translate-y-1/2 bg-gradient-to-l from-accent/50 via-white/15 to-transparent sm:block" />
          <span aria-hidden className="absolute top-1/2 left-[calc(100%-1px)] hidden h-px w-48 -translate-y-1/2 bg-gradient-to-r from-accent/50 via-white/15 to-transparent sm:block" />
          <div
            role="tablist"
            aria-label="Что показать в окне"
            onKeyDown={onTabsKeyDown}
            className="editor-tabs relative grid grid-cols-3 rounded-[15px] p-1"
          >
            {/* The selected tab: a raised key with a lit line under it, like a workspace tab in the program */}
            <span
              aria-hidden
              className="absolute inset-y-1 left-1 w-[calc((100%-8px)/3)] rounded-[11px] bg-white/[0.07] shadow-[inset_0_0_0_1px_rgb(255_255_255/0.08),inset_0_1px_0_rgb(255_255_255/0.08)] transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
              style={{ transform: `translateX(${currentIndex * 100}%)` }}
            >
              <span className="absolute inset-x-4 bottom-0 h-px bg-gradient-to-r from-transparent via-accent-soft to-transparent shadow-[0_0_10px_rgb(var(--rgb-accent)/0.8)]" />
            </span>
            {views.map((v, i) => {
              const selected = v.id === view;
              return (
                <button
                  key={v.id}
                  ref={(el) => {
                    tabRefs.current[i] = el;
                  }}
                  type="button"
                  role="tab"
                  id={`editor-tab-${v.id}`}
                  aria-selected={selected}
                  aria-controls={`editor-panel-${v.id}`}
                  tabIndex={selected ? 0 : -1}
                  onClick={() => select(v.id)}
                  onPointerEnter={() => prime(v.id)}
                  onFocus={() => prime(v.id)}
                  className={cn(
                    "relative z-10 inline-flex h-8 items-center justify-center gap-1.5 rounded-[11px] px-3 text-[13px] font-semibold whitespace-nowrap transition-colors duration-300 sm:h-9 sm:gap-2 sm:px-4 sm:text-[13.5px]",
                    selected ? "text-fg" : "text-fg/60 hover:text-fg",
                  )}
                >
                  <v.Icon size={15} className={cn("shrink-0 transition-colors", selected && "text-accent-soft")} />
                  <span className="lg:hidden">{v.short}</span>
                  <span className="hidden lg:inline">{v.label}</span>
                  {v.count ? (
                    <span className="relative hidden h-[18px] min-w-[18px] items-center justify-center rounded-full bg-white/10 px-1 font-mono text-[10px] leading-none text-fg/85 sm:inline-flex">
                      {v.count}
                      {nudge === v.id && <span aria-hidden data-loop className="absolute -inset-0.5 animate-ping-soft rounded-full border border-accent/80" />}
                    </span>
                  ) : null}
                  {/* Phones: no counter, the ring sits on the tab itself */}
                  {nudge === v.id && <span aria-hidden data-loop className="absolute inset-0 animate-ping-soft rounded-full border border-accent/60 sm:hidden" />}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className={cn("glass glass-strong overflow-hidden rounded-[1.6rem] p-0 text-left", className)} data-no-spot>
        {/* Title bar: window buttons and file name | (the tabs over its middle) | sequence format.
            The file name only from lg, where the tabs leave it room */}
        <div className="flex h-11 items-center justify-between gap-3 border-b border-white/6 px-3 sm:h-12 sm:px-4">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex shrink-0 gap-1.5" aria-hidden>
              <span className="size-2.5 rounded-full bg-[#ff5f57]/80" />
              <span className="size-2.5 rounded-full bg-[#febc2e]/80" />
              <span className="size-2.5 rounded-full bg-[#28c840]/80" />
            </div>
            <span key={current.id} aria-hidden className="hidden min-w-0 animate-fade-in truncate font-mono text-[11px] text-dim lg:block">
              {current.file}
            </span>
          </div>

          <span key={current.id} aria-hidden className="hidden animate-fade-in font-mono text-[10px] whitespace-nowrap text-dim lg:inline">
            {current.format}
          </span>
        </div>

        {/* The views: VFX stays in the flow (the window's height), the other two lie over it */}
        <div className="editor-views relative" data-switched={switched || undefined}>
          <VfxView {...viewProps("vfx", 0)} className="editor-view" />
          {(built || view !== "vfx") && (
            <>
              <EditsView {...viewProps("edits", 1)} primed={primed.edits} opened={opened.edits} className="editor-view absolute inset-0" />
              <ReelsView {...viewProps("reels", 2)} primed={primed.reels} opened={opened.reels} className="editor-view absolute inset-0" />
            </>
          )}
          <span ref={sweepRef} aria-hidden className="editor-sweep">
            <span />
          </span>
        </div>
      </div>
    </div>
  );
}
