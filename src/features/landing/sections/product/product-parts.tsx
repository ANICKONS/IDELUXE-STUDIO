import { Check, Play } from "lucide-react";
import { PlanButton } from "@/features/pricing/plan-button";
import { checkout, type Plan } from "@/content/plans";
import { formatRub } from "@/lib/format";
import { cn } from "@/lib/utils";

/**
 * Building blocks of the product blocks (IDX PACK, IDX BASE — pack-section.tsx, base-section.tsx):
 *   ┌ window of the «program» (video / lesson) ┬ text panel: the product's name as the outlined ┐
 *   ├ purchase card: name, price, button       ┤ word behind the heading, a line, three points   ┘
 * BASE has them mirrored. On phones: text panel → window → purchase card.
 * `reveal` sits on each glass card itself: on a parent its opacity/filter would cut the glass off
 * from the page behind it (no blur).
 */

/** The window's chrome is the hero editor's (editor-mock.tsx): three dots, the file name, a format on the right. */
export function ProductWindow({
  file,
  meta,
  children,
  className,
}: {
  file: string;
  meta: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("glass glass-strong reveal overflow-hidden rounded-[1.6rem] p-0 text-left", className)}>
      <div className="flex h-11 items-center justify-between gap-3 border-b border-white/6 px-4">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex shrink-0 gap-1.5" aria-hidden>
            <span className="size-2.5 rounded-full bg-[#ff5f57]/80" />
            <span className="size-2.5 rounded-full bg-[#febc2e]/80" />
            <span className="size-2.5 rounded-full bg-[#28c840]/80" />
          </div>
          <span className="truncate font-mono text-[11px] text-dim">{file}</span>
        </div>
        <span className="font-mono text-[10px] whitespace-nowrap text-dim">{meta}</span>
      </div>
      {children}
    </div>
  );
}

/**
 * Desktop: the window's body has one proportion in both blocks — the windows are as wide (the
 * grids are mirrored), so the windows and the blocks come out the same size whatever is inside:
 * PACK centres its 16:9 video in it like a program monitor, BASE fits the frame, its chapters and
 * the assistant. Phones and tablets: the content's own height.
 */
export const WINDOW_BODY = "lg:aspect-[2/1]";

/** Small caps label of a window's panel, like the editor's. */
export function PanelLabel({ children, className }: { children: React.ReactNode; className?: string }) {
  return <span className={cn("block font-mono text-[10px] tracking-[0.14em] text-dim uppercase", className)}>{children}</span>;
}

/**
 * A video that is still to be shot: the frame it will fill, with its title and «скоро». The videos
 * will play from Kinescope — put the player here once they're uploaded. The play mark is only a
 * picture: nothing to start yet.
 */
export function VideoSlot({ title, ghost, className }: { title: string; ghost: string; className?: string }) {
  return (
    <div className={cn("@container relative aspect-video overflow-hidden rounded-xl border border-white/8 bg-ink-950", className)}>
      <div aria-hidden className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_45%,rgb(var(--rgb-frost)/0.12),transparent_65%)]" />
      {/* As wide as most of the frame, whatever its size (cqw: % of the frame's width) */}
      <span
        aria-hidden
        className="ghost-text pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 font-display text-[12cqw] leading-none font-bold whitespace-nowrap opacity-60 select-none"
      >
        {ghost}
      </span>
      <span
        aria-hidden
        className="absolute top-1/2 left-1/2 inline-flex size-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-white/25 bg-white/10 text-fg shadow-[0_10px_40px_-10px_rgb(0_0_0/0.9)] sm:size-[4.5rem]"
      >
        <Play size={24} className="ml-1 fill-current" />
      </span>
      <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 bg-gradient-to-t from-black/70 to-transparent px-5 pt-10 pb-4">
        <span className="text-[15px] font-semibold text-fg">{title}</span>
        <span className="font-mono text-[11px] whitespace-nowrap text-dim">видео скоро</span>
      </div>
    </div>
  );
}

/**
 * The text side: the product's name outlined behind the heading, one line, three points (or
 * `children`, whatever else goes under the line), an action.
 * Stretches to the height of the window and the purchase card beside it, content in the middle.
 * `decor`: an overlay of the panel's size (the New Year snow).
 */
export function ProductPanel({
  ghost,
  title,
  line,
  points,
  children,
  action,
  decor,
  className,
}: {
  ghost: string;
  title: React.ReactNode;
  line: string;
  points?: { icon: React.ReactNode; text: string }[];
  children?: React.ReactNode;
  action?: React.ReactNode;
  decor?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("relative h-full", className)}>
      <div className="glass reveal flex h-full flex-col justify-center overflow-hidden rounded-[2rem] p-7 sm:p-8">
        <div className="relative isolate pt-5 sm:pt-6">
          <span
            aria-hidden
            className="ghost-text pointer-events-none absolute -top-1 -left-1 -z-10 font-display text-[3.4rem] leading-none font-bold whitespace-nowrap select-none sm:text-[4.6rem]"
          >
            {ghost}
          </span>
          <h2 className="font-display text-[2rem] leading-[1.08] font-semibold tracking-tight text-balance sm:text-[2.6rem]">{title}</h2>
        </div>
        <p className="mt-4 text-base text-muted sm:text-[17px]">{line}</p>
        {points && points.length > 0 && (
        <ul className="mt-7 space-y-3">
          {points.map((p) => (
            <li key={p.text} className="flex items-center gap-4 text-[15.5px] text-fg">
              <span
                aria-hidden
                className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl border border-accent/30 bg-accent/10 text-accent-soft shadow-[inset_0_1px_0_rgb(255_255_255/0.15)]"
              >
                {p.icon}
              </span>
              {p.text}
            </li>
          ))}
        </ul>
        )}
        {children}
        {action && <div className="mt-8">{action}</div>}
      </div>
      {decor}
    </div>
  );
}

/**
 * Under the window: a compact take on the old IDX PACK card, in rows — the name (with the programs
 * it's for) and its tagline beside the price and terms, the main promise beside the buy button,
 * and while checkout is closed the note under the button. Phones: one column in that order.
 */
export function BuyCard({ plan, programs, promise, className }: { plan: Plan; programs: string[]; promise: string; className?: string }) {
  return (
    <article className={cn("glass reveal grid items-center gap-x-6 gap-y-4 rounded-[1.75rem] p-6 sm:grid-cols-[minmax(0,1fr)_15.5rem]", className)}>
      <div className="self-start">
        <div className="flex items-start gap-2">
          <h3 className="font-display text-[1.7rem] leading-none font-bold tracking-tight whitespace-nowrap text-fg">{plan.title}</h3>
          {programs.map((p) => (
            <span key={p} className="-mt-0.5 rounded-md border border-accent/40 px-1.5 py-0.5 font-mono text-[10px] text-accent-soft">
              {p}
            </span>
          ))}
        </div>
        <p className="mt-2 text-sm text-accent-soft/80">{plan.tagline}</p>
      </div>
      <div className="self-start">
        <p className="font-display text-[1.75rem] leading-none font-semibold whitespace-nowrap text-fg">{formatRub(plan.priceRub)}</p>
        <p className="mt-1.5 text-xs text-dim">{plan.note}</p>
      </div>
      <p className="flex items-center gap-2 text-[14px] text-muted">
        <Check size={16} className="shrink-0 text-accent" aria-hidden /> {promise}
      </p>
      <PlanButton plan={plan} tone="primary" className="w-full" />
      {!checkout.open && <p className="-mt-1.5 text-center text-xs text-dim sm:col-start-2">Оплата на сайте откроется скоро</p>}
    </article>
  );
}
