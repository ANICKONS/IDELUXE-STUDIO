"use client";

import Link from "next/link";
import { ArrowRight, Check, Lock, Play, RotateCcw } from "lucide-react";
import { formatClock } from "@/lib/format";

/** What lies over a lesson's video in both players (player.tsx, kinescope-player.tsx). */

export type NextLesson = { href: string; title: string; open: boolean };

/** Before the first play: the lesson's cover, «Смотреть» or «Ты остановился на … · Продолжить / Сначала». */
export function StartCover({
  cover,
  title,
  resumeAt,
  onStart,
}: {
  cover: React.ReactNode;
  title: string;
  resumeAt: number | null;
  onStart: (t: number) => void;
}) {
  return (
    <div className="absolute inset-0 z-[4]">
      {cover}
      <div className="absolute inset-0 z-[3] flex flex-col items-center justify-center gap-3 bg-gradient-to-t from-ink-950/70 via-ink-950/20 to-transparent p-4 text-center sm:gap-4 sm:p-5">
        {resumeAt !== null ? (
          <>
            <p className="text-[13px] text-fg/85 sm:text-[14px]">
              Ты остановился на <span className="font-mono text-accent-soft tabular-nums">{formatClock(resumeAt)}</span>
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              <button type="button" onClick={() => onStart(resumeAt)} className="btn btn-primary btn-sm">
                <Play size={15} fill="currentColor" /> Продолжить
              </button>
              <button type="button" onClick={() => onStart(0)} className="btn btn-glass btn-sm">
                <RotateCcw size={14} /> Сначала
              </button>
            </div>
          </>
        ) : (
          <button
            type="button"
            onClick={() => onStart(0)}
            aria-label={`Смотреть: ${title}`}
            className="group/play relative inline-flex size-20 items-center justify-center rounded-full border border-white/25 bg-ink-950/45 text-fg shadow-[0_18px_50px_-12px_rgb(0_0_0/0.9)] backdrop-blur-md transition duration-500 hover:scale-105 hover:border-white/40 sm:size-24"
          >
            <span aria-hidden className="absolute inset-0 animate-ping-soft rounded-full border border-accent-soft/40" />
            <Play size={30} className="translate-x-0.5" fill="currentColor" />
          </button>
        )}
      </div>
    </div>
  );
}

/** The end: seen, the section's next lesson, «Ещё раз». 	itle — the line on top (a showreel isn't a lesson). */
export function EndScreen({ title = "Разбор просмотрен", next, onReplay }: { title?: string; next?: NextLesson | null; onReplay: () => void }) {
  return (
    <div className="absolute inset-0 z-[4] flex animate-fade-in flex-col items-center justify-center gap-5 bg-ink-950/75 p-6 text-center backdrop-blur-sm">
      <span className="inline-flex items-center gap-2 rounded-full border border-accent/35 bg-accent/12 px-3 py-1 text-[13px] font-semibold text-accent-soft">
        <Check size={15} strokeWidth={2.5} aria-hidden /> {title}
      </span>
      {next && (
        <Link href={next.href} className="group/next max-w-md">
          <span className="label inline-flex items-center gap-1.5">
            Следующий в разделе
            {!next.open && (
              <>
                <span aria-hidden>·</span>
                <Lock size={11} aria-hidden /> BASE
              </>
            )}
          </span>
          <span className="mt-2 block font-display text-lg font-semibold text-balance text-fg sm:text-2xl">
            {next.title}
            <ArrowRight size={20} aria-hidden className="ml-2 inline-block -translate-y-px align-middle transition-transform group-hover/next:translate-x-1" />
          </span>
        </Link>
      )}
      <button type="button" onClick={onReplay} className="btn btn-glass btn-sm">
        <RotateCcw size={14} /> Ещё раз
      </button>
    </div>
  );
}
