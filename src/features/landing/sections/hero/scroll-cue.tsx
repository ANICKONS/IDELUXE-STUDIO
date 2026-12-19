import { cn } from "@/lib/utils";

/**
 * Under the first screen's window: the page goes on. A short ruler, like the editor's timeline turned
 * on its side, with a playhead diamond gliding down it — slowly, every few seconds, much calmer than
 * the edit playing above — and «Листай» beside it. It fades out as soon as the page is scrolled
 * (styles/animations.css → .scroll-cue); with reduced motion it stands still.
 * The entrance (`arrive`) and the fade are on two boxes: one `animation` each.
 */
export function ScrollCue({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cn("arrive pointer-events-none justify-center [--i:5]", className)}>
      <div className="scroll-cue flex items-center gap-3">
        <span className="relative block h-11 w-3">
          {/* The ruler: ticks down a hairline */}
          <span className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-gradient-to-b from-white/0 via-white/25 to-white/0" />
          {[18, 38, 58, 78].map((top) => (
            <span key={top} className="absolute left-1/2 h-px w-1.5 -translate-x-1/2 bg-white/20" style={{ top: `${top}%` }} />
          ))}
          {/* The playhead */}
          <span className="scroll-cue-head absolute top-0 left-1/2 block size-[7px] rounded-[1.5px] bg-accent-soft shadow-[0_0_10px_rgb(var(--rgb-accent)/0.7)]" />
        </span>
        <span className="text-[12px] font-medium tracking-wide text-dim">Листай</span>
      </div>
    </div>
  );
}
