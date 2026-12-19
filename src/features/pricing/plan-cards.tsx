import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { routes } from "@/config/routes";
import { CardArt, CardArtGlow } from "@/features/decor/card-art";
import { NewYearSnowCap } from "@/features/new-year";
import { PlanButton } from "@/features/pricing/plan-button";
import { freeTier, fullSaving, planOrder, plans, type Plan } from "@/content/plans";
import { formatRub } from "@/lib/format";
import { cn } from "@/lib/utils";

/** The big figure: one size on every card. */
const PRICE = "font-display text-[2.15rem] leading-tight font-semibold tracking-tight whitespace-nowrap text-fg";

/** Where the gold IDX mark lies behind IDX FULL (features/decor/card-art.tsx): its top right, rising over the edge. */
const MARK = "-top-8 -right-6 w-56 -rotate-3";

/**
 * The free account and the three plans side by side (content/plans.ts), each a one-time payment.
 * IDX FULL — the most complete option — stands last, lit up, next to the planet, the IDX mark
 * rising over its corner (the only decoration: the planet behind the cards carries the colour).
 * Every card: the name, the price and four points, compact enough for the row and the coupon
 * under it to fit a screen; the room on top is the mark's and the badge's, the same on every card
 * so the titles and prices stand level. The buttons: plan-button.tsx (the note about checkout is under
 * the cards, once).
 */
export function PlanCards({ firstIndex = 0 }: { /** `--i` of the first card's entrance (.arrive). */ firstIndex?: number }) {
  return (
    <ul className="grid gap-x-4 gap-y-14 pt-8 sm:grid-cols-2 lg:grid-cols-4">
      <li className="relative flex">
        <Card title={freeTier.name} tagline={freeTier.title} price={formatRub(0)} note="Без оплаты · нужен только вход" points={freeTier.bullets} index={firstIndex}>
          <Link href={routes.login} className="btn btn-glass btn-md w-full">
            Начать бесплатно <ArrowRight size={16} />
          </Link>
        </Card>
      </li>
      {planOrder.map((id, i) => (
        <li key={id} className="relative flex">
          <PaidCard plan={plans[id]} index={firstIndex + 1 + i} />
        </li>
      ))}
    </ul>
  );
}

function PaidCard({ plan, index }: { plan: Plan; index: number }) {
  const featured = plan.id === "full";
  return (
    <Card
      title={plan.title}
      tagline={plan.tagline}
      price={formatRub(plan.priceRub)}
      was={plan.separateRub ? formatRub(plan.separateRub) : undefined}
      note={plan.note}
      // FULL's saving in its ribbon: one line less on the card
      badge={featured ? `Выгоднее на ${formatRub(fullSaving())}` : plan.badge}
      points={plan.bullets}
      featured={featured}
      index={index}
    >
      <PlanButton plan={plan} primary={featured} className="w-full" />
    </Card>
  );
}

function Card({
  title,
  tagline,
  price,
  was,
  note,
  badge,
  points,
  featured = false,
  index,
  children,
}: {
  title: string;
  tagline: string;
  price: string;
  was?: string;
  note: string;
  badge?: string;
  points: string[];
  featured?: boolean;
  index: number;
  children: React.ReactNode;
}) {
  return (
    <>
      {/* The mark behind the best plan, with the card's entrance: crisp over the edge, frosted through the glass */}
      {featured && <CardArt name="idx" className={cn("arrive", MARK)} />}
      <article
        className={cn("glass arrive relative flex w-full flex-col rounded-[2rem] p-5 pt-16 sm:p-6 sm:pt-16", featured && "plan-featured")}
        style={{ "--i": index } as React.CSSProperties}
      >
        {featured && <CardArtGlow name="idx" place={MARK} />}
        {/* New Year theme (features/new-year): snow on the best plan's top edge, left of its mark */}
        {featured && <NewYearSnowCap variant="heap" side="left" radius={32} lumps={4} seed={5} to="62%" />}
        {badge && (
          <span className="absolute top-5 left-6 z-10 rounded-full bg-accent px-3 py-1 text-xs font-semibold text-ink-950 shadow-[0_6px_20px_-6px_rgb(var(--rgb-accent)/0.7)]">
            {badge}
          </span>
        )}

        <h2 className="font-display text-2xl font-bold tracking-tight">{title}</h2>
        {/* Two lines' room on every card side by side, so the prices stand level */}
        <p className="mt-1 text-sm text-accent-soft/85 sm:min-h-10">{tagline}</p>

        <div className="mt-4">
          <p className="flex flex-wrap items-baseline gap-x-2.5">
            <span className={PRICE}>{price}</span>
            {was && (
              <s className="text-sm text-dim decoration-1">
                <span className="sr-only">По отдельности </span>
                {was}
              </s>
            )}
          </p>
          <p className="mt-0.5 text-xs leading-relaxed text-dim">{note}</p>
        </div>

        <ul className="mt-4 space-y-2.5 border-t border-white/8 pt-4 text-[14px] text-muted">
          {points.map((p) => (
            <li key={p} className="flex gap-2.5">
              <Check size={16} className="mt-0.5 shrink-0 text-accent" aria-hidden />
              {p}
            </li>
          ))}
        </ul>

        <div className="mt-auto pt-6">{children}</div>
      </article>
    </>
  );
}
