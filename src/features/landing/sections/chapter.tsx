import { cn } from "@/lib/utils";

/**
 * A block's marker above its content, like a marker on the editor's timeline: its number in the
 * landing's sequence, its name (the menu's) and a line running to the block's right edge.
 * Decoration only: the block's heading names it for screen readers.
 */
export function Chapter({ n, label, className }: { n: number; label: string; className?: string }) {
  return (
    <div aria-hidden className={cn("reveal mb-8 flex items-center gap-4 font-mono text-[11px] tracking-[0.2em] uppercase lg:mb-10", className)}>
      <span className="text-accent-soft">{String(n).padStart(2, "0")}</span>
      <span className="text-dim">{label}</span>
      <span className="h-px flex-1 bg-gradient-to-r from-white/15 via-white/8 to-transparent" />
    </div>
  );
}
