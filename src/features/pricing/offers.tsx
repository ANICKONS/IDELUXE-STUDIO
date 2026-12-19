import { TelegramIcon } from "@/components/icons";
import { site } from "@/config/site";
import { plans, returningOffer, returningPackPrice } from "@/content/plans";
import { formatRub } from "@/lib/format";
import { cn } from "@/lib/utils";

/** Straight to the main bot's check (lib/server/bot.ts → /start returning). */
const returningBotUrl = `${site.telegram.bot.url}?start=returning`;

/**
 * For those who bought IDX PACK before: the new pack at half price, as a coupon under the plan
 * cards (/pricing only: a guest of the landing shouldn't meet a discount before the offer itself).
 * Desktop: two parts torn along a dashed line with a notch top and bottom (.coupon,
 * styles/components.css) — what it is on the left; the price, the «−50 %» stamp and the bot on the
 * right. Phones: one column, no notches.
 */
export function ReturningOfferBar({ className }: { className?: string }) {
  if (!returningOffer.enabled) return null;
  return (
    <div
      className={cn(
        "coupon glass relative grid gap-5 rounded-[1.75rem] p-5 sm:px-7 lg:grid-cols-[minmax(0,1fr)_var(--coupon-stub)] lg:items-center lg:gap-0 lg:py-5",
        className,
      )}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute -top-24 -left-10 -z-10 h-56 w-96 rounded-full bg-[radial-gradient(closest-side,rgb(var(--rgb-accent)/0.14),transparent)] blur-2xl"
      />
      <div className="min-w-0 lg:pr-8">
        <p className="font-display text-xl font-semibold">Уже покупал IDX{"\u00A0"}PACK?</p>
        <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-muted">Новый пак за полцены, со всеми обновлениями. Бот проверит прошлую покупку и выдаст личный промокод.</p>
      </div>
      {/* The stub, behind the tear line */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-dashed border-white/15 pt-5 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-8">
        <div className="flex items-center gap-3">
          <p className="leading-none">
            <span className="block font-display text-[1.75rem] font-semibold whitespace-nowrap text-fg">{formatRub(returningPackPrice())}</span>
            <s className="mt-1.5 block text-xs text-dim decoration-1">{formatRub(plans.pack.priceRub)}</s>
          </p>
          {/* A stamp, not a pill */}
          <span className="-rotate-6 rounded-md border border-dashed border-accent/60 px-2 py-1 font-display text-sm font-bold tracking-tight text-accent-soft">
            −{returningOffer.packDiscount}%
          </span>
        </div>
        <a href={returningBotUrl} target="_blank" rel="noopener noreferrer" className="btn btn-primary btn-md shrink-0">
          <TelegramIcon size={16} /> Получить в боте
        </a>
      </div>
    </div>
  );
}
