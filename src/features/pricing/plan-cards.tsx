import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { routes } from "@/config/routes";
import { NewYearSnowCap } from "@/features/new-year";
import { PlanButton } from "@/features/pricing/plan-button";
import { freeTier, fullSaving, planOrder, plans, type Plan, type PlanId } from "@/content/plans";
import { formatRub } from "@/lib/format";
import { cn } from "@/lib/utils";

/** The big figure: one size on every card. */
const PRICE = "font-display text-[2.15rem] leading-tight font-semibold tracking-tight whitespace-nowrap";

/** Each card's picture (public/decor/plans): dark on the left and below, where the text is, the art in the top right. */
type PlanArt = "guest" | PlanId;

/** Bump after replacing a picture: /decor is cached by browsers for a week (next.config.ts). */
const PLAN_ART_VERSION = 1;

/**
 * The free account and the three plans side by side (content/plans.ts), each a one-time payment.
 * The IDX kit's panels (.panel, styles/components.css), each with its own picture: its art in the
 * top right, dark where the text is. IDX FULL — the most complete option — stands last, a little
 * wider, in gold (.panel-gold, a gold key), next to the planet.
 * Every card: the name, the price and four points, compact enough for the row and the coupon under
 * it to fit a screen; the room on top is the badge's, the same on every card so the titles and
 * prices stand level. The buttons: plan-button.tsx (the note about checkout is under the cards, once).
 */
export function PlanCards({ firstIndex = 0 }: { /** `--i` of the first card's entrance (.arrive). */ firstIndex?: number }) {
  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-[repeat(3,minmax(0,1fr))_minmax(0,1.08fr)]">
      <li className="relative flex">
        <Card art="guest" title={freeTier.name} tagline={freeTier.title} price={formatRub(0)} note="Без оплаты · нужен только вход" points={freeTier.bullets} index={firstIndex}>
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
      art={plan.id}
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
      <PlanButton plan={plan} tone={featured ? "gold" : "glass"} className="w-full" />
    </Card>
  );
}

function Card({
  art,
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
  art: PlanArt;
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
    <article
      className={cn("glass panel arrive relative flex w-full flex-col rounded-[1.625rem] p-5 pt-16 sm:p-6 sm:pt-16", featured && "panel-gold")}
      style={{ "--i": index } as React.CSSProperties}
    >
      {/* The picture with the panel's reflection over it (.panel-art, styles/components.css) */}
      <span aria-hidden className="panel-art">
        {/* eslint-disable-next-line @next/next/no-img-element -- a decorative WebP, sized by CSS */}
        <img src={`/decor/plans/${art}.webp?v=${PLAN_ART_VERSION}`} alt="" decoding="async" draggable={false} />
      </span>
      {/* New Year theme (features/new-year): snow on the best plan's top edge, left of its badge */}
      {featured && <NewYearSnowCap variant="heap" side="left" radius={26} lumps={4} seed={5} to="55%" />}

      {badge && (
        <span className="absolute top-5 right-5 z-10 rounded-full bg-[linear-gradient(#ffdfa1,#e1b06b)] px-3.5 py-1.5 text-xs font-bold text-[#271b0f] sm:right-6">
          {badge}
        </span>
      )}

      <h2 className="font-display text-2xl font-bold tracking-tight">{title}</h2>
      {/* Two lines' room on every card side by side, so the prices stand level */}
      <p className="mt-1 text-sm text-accent-soft/85 sm:min-h-10">{tagline}</p>

      <div className="mt-4">
        <p className="flex flex-wrap items-baseline gap-x-2.5">
          {/* The best plan's price in gold, like its edge */}
          <span className={cn(PRICE, featured ? "text-[#f3cb8b]" : "text-fg")}>{price}</span>
          {was && (
            <s className="text-sm text-dim decoration-1">
              <span className="sr-only">По отдельности </span>
              {was}
            </s>
          )}
        </p>
        <p className="mt-0.5 text-xs leading-relaxed text-dim">{note}</p>
      </div>

      {/* The line over the points fades out at both ends */}
      <ul className="relative mt-4 space-y-2.5 pt-4 text-[14px] text-muted before:absolute before:inset-x-0 before:top-0 before:h-px before:bg-[linear-gradient(90deg,transparent,#ffffff24_15%,#ffffff1c_78%,transparent)]">
        {points.map((p) => (
          <li key={p} className="flex gap-2.5">
            <Check size={16} className="mt-0.5 shrink-0 text-accent" aria-hidden />
            {p}
          </li>
        ))}
      </ul>

      <div className="mt-auto pt-6">{children}</div>
    </article>
  );
}
