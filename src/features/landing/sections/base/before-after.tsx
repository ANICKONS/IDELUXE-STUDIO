"use client";

import { ChevronsLeftRight } from "lucide-react";
import { useRef, useState } from "react";
import { cn } from "@/lib/utils";

const STEP = 5;

/**
 * «До / после» in the BASE block's lesson window: the border follows the mouse (or a finger
 * dragging sideways; vertical swipes still scroll the page) and the handle takes ←/→ from the
 * keyboard. Until there are real pairs of shots, `before` is the same frame, toned down.
 */
export function BeforeAfter({ before, after, className }: { before: string; after: string; className?: string }) {
  const [split, setSplit] = useState(50);
  const box = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);

  const moveTo = (clientX: number) => {
    const r = box.current?.getBoundingClientRect();
    if (r) setSplit(Math.min(100, Math.max(0, ((clientX - r.left) / r.width) * 100)));
  };

  return (
    <div
      ref={box}
      className={cn("relative aspect-video cursor-ew-resize touch-pan-y overflow-hidden rounded-xl border border-white/8 select-none", className)}
      onPointerDown={(e) => {
        dragging.current = true;
        e.currentTarget.setPointerCapture(e.pointerId);
        moveTo(e.clientX);
      }}
      onPointerMove={(e) => {
        if (dragging.current || e.pointerType === "mouse") moveTo(e.clientX);
      }}
      onPointerUp={() => (dragging.current = false)}
      onPointerCancel={() => (dragging.current = false)}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- a still frame, sized by CSS */}
      <img src={after} alt="" loading="lazy" decoding="async" draggable={false} className="absolute inset-0 size-full object-cover" />
      {/* eslint-disable-next-line @next/next/no-img-element -- the same frame, clipped to the left of the border */}
      <img
        src={before}
        alt=""
        loading="lazy"
        decoding="async"
        draggable={false}
        className="absolute inset-0 size-full object-cover brightness-75 contrast-75 grayscale"
        style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}
      />
      <span aria-hidden className="absolute inset-y-0 w-px bg-white/85 shadow-[0_0_12px_rgb(255_255_255/0.6)]" style={{ left: `${split}%` }} />
      <span
        role="slider"
        tabIndex={0}
        aria-label="Граница между «до» и «после»"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(split)}
        onKeyDown={(e) => {
          const to = { ArrowLeft: split - STEP, ArrowRight: split + STEP, Home: 0, End: 100 }[e.key];
          if (to === undefined) return;
          e.preventDefault();
          setSplit(Math.min(100, Math.max(0, to)));
        }}
        className="absolute top-1/2 inline-flex size-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-ink-950 shadow-lg"
        style={{ left: `${split}%` }}
      >
        <ChevronsLeftRight size={18} aria-hidden />
      </span>
      <span className="pointer-events-none absolute top-3 left-3 rounded-md bg-black/60 px-2 py-1 font-mono text-[10px] tracking-widest text-white/80">ДО</span>
      <span className="pointer-events-none absolute top-3 right-3 rounded-md bg-black/60 px-2 py-1 font-mono text-[10px] tracking-widest text-accent-soft">
        ПОСЛЕ
      </span>
    </div>
  );
}
