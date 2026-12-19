import { DECOR_VERSION } from "@/features/decor/assets";
import { cn } from "@/lib/utils";

/**
 * The objects that lie behind the site's cards (public/decor/cards, rendered by
 * tools/decor-render/cards.js): the gold IDX mark over the IDX FULL card on /pricing.
 * Intrinsic sizes, px (printed by the render).
 */
const CARD_ART = {
  idx: [720, 420],
} as const satisfies Record<string, readonly [number, number]>;

export type CardArtName = keyof typeof CARD_ART;

/**
 * One object behind a card. Put it in the card's wrapper, before the card (a glass panel): through
 * the glass it's seen frosted, where it sticks out past the card's edge it's crisp — the light of
 * the object spills over the edge. `className` places and sizes it (absolute, a width, a turn).
 * Decoration only; `reveal` / `arrive` on it gives it the card's entrance.
 */
export function CardArt({ name, className }: { name: CardArtName; className?: string }) {
  return <ArtImage name={name} className={cn("drop-shadow-[0_18px_30px_rgb(0_0_0/0.55)]", className)} />;
}

/**
 * The same object as light inside the card: the card's glass is dense, so on its own the object
 * behind would barely show through. A blurred, brighter copy at the same place (`place`: the same
 * position classes as the CardArt behind), clipped to the card, under its content — the object
 * reads as frosted behind the glass and runs on crisp past the edge. Put it inside the card (a
 * `.glass` panel: it isolates, so -z-10 stays above the card's own background).
 */
export function CardArtGlow({ name, place }: { name: CardArtName; place: string }) {
  return (
    <span aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden rounded-[inherit]">
      <ArtImage name={name} className={cn("opacity-80 blur-[14px] saturate-150", place)} />
    </span>
  );
}

function ArtImage({ name, className }: { name: CardArtName; className?: string }) {
  const [width, height] = CARD_ART[name];
  return (
    // eslint-disable-next-line @next/next/no-img-element -- a decorative pre-rendered WebP, sized by CSS
    <img
      src={`/decor/cards/${name}.webp?v=${DECOR_VERSION}`}
      alt=""
      aria-hidden
      width={width}
      height={height}
      loading="lazy"
      decoding="async"
      draggable={false}
      className={cn("pointer-events-none absolute h-auto max-w-none select-none", className)}
    />
  );
}
