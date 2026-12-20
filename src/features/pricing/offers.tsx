import { TelegramIcon } from "@/components/icons";
import { site } from "@/config/site";
import { plans, returningOffer, returningPackPrice } from "@/content/plans";
import { formatRub } from "@/lib/format";
import { cn } from "@/lib/utils";

/** Straight to the main bot's check (lib/server/bot.ts → /start returning). */
const returningBotUrl = `${site.telegram.bot.url}?start=returning`;

/** Bump after replacing a picture: /decor is cached by browsers for a week (next.config.ts). */
const OFFER_ART_VERSION = 1;

/**
 * For those who bought IDX PACK before: the new pack at half price, a panel under the plan cards
 * (/pricing only: a guest of the landing shouldn't meet a discount before the offer itself).
 * The IDX kit's glass panel over its own picture (public/decor/plans/offer.webp: dark, gold light
 * at the corners), the gold gift (gift.webp, transparent) floating at its left, a warm glow under it. Then what it is; the price, the «−50%» pill and the bot.
 * Tablets: the price and the button wrap under the text. Phones: one column, the gift smaller in
 * the top right corner.
 */
export function ReturningOfferBar({ className }: { className?: string }) {
  if (!returningOffer.enabled) return null;
  return (
    <div
      className={cn(
        "glass panel relative flex flex-col gap-5 rounded-[1.625rem] p-5 sm:flex-row sm:flex-wrap sm:items-center sm:py-6 sm:pr-7 sm:pl-40 lg:flex-nowrap lg:gap-6",
        className,
      )}
    >
      <span aria-hidden className="panel-art">
        {/* eslint-disable-next-line @next/next/no-img-element -- a decorative WebP, sized by CSS */}
        <img src={`/decor/plans/offer.webp?v=${OFFER_ART_VERSION}`} alt="" decoding="async" draggable={false} className="!object-[100%_50%]" />
        {/* The gift's warm light on the panel */}
        <span className="absolute top-1/2 -left-10 size-64 -translate-y-1/2 rounded-full bg-[radial-gradient(closest-side,rgb(255_190_110/0.22),transparent)] max-sm:top-0 max-sm:right-[-4rem] max-sm:left-auto" />
      </span>

      {/* The gift, floating (paused during page switches, still with reduced motion): phones — over
          the top right corner; wider — inside the panel at its left, in its light */}
      <span aria-hidden className="pointer-events-none absolute -top-7 right-1 w-24 select-none sm:top-1/2 sm:right-auto sm:left-4 sm:w-[8.25rem] sm:-translate-y-1/2">
        {/* eslint-disable-next-line @next/next/no-img-element -- a decorative WebP, sized by CSS */}
        <img
          src={`/decor/plans/gift.webp?v=${OFFER_ART_VERSION}`}
          alt=""
          width={550}
          height={550}
          decoding="async"
          draggable={false}
          className="animate-levitate h-auto w-full drop-shadow-[0_14px_22px_rgb(0_0_0/0.6)] [--lift:6px] [--r:-4deg]"
        />
      </span>

      <div className="min-w-0 pr-20 sm:basis-full sm:pr-0 lg:basis-auto">
        <p className="font-display text-xl font-semibold">Уже покупал IDX{"\u00A0"}PACK?</p>
        <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-muted">Новый пак за полцены, со всеми обновлениями. Бот проверит прошлую покупку и выдаст личный промокод.</p>
      </div>
      <div className="flex items-center gap-4 sm:mr-auto lg:mr-0 lg:ml-auto">
        <p className="leading-none">
          <span className="block font-display text-[1.75rem] font-semibold whitespace-nowrap text-[#f3cb8b]">{formatRub(returningPackPrice())}</span>
          <s className="mt-1.5 block text-xs text-dim decoration-1">{formatRub(plans.pack.priceRub)}</s>
        </p>
        <span className="rounded-full bg-[#251c12]/90 px-3.5 py-2 font-display text-[15px] font-bold whitespace-nowrap text-[#edc382] shadow-[inset_0_1px_2px_#ffd59930,0_0_0_1px_#edc3822e]">
          −{returningOffer.packDiscount}%
        </span>
      </div>
      <a href={returningBotUrl} target="_blank" rel="noopener noreferrer" className="btn btn-primary btn-md shrink-0 sm:min-w-[11.5rem]">
        <TelegramIcon size={16} /> Получить в боте
      </a>
    </div>
  );
}
