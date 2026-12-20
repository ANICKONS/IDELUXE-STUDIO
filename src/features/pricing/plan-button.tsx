import { ArrowRight } from "lucide-react";
import { TelegramIcon } from "@/components/icons";
import { site } from "@/config/site";
import { checkout, type Plan } from "@/content/plans";
import { cn } from "@/lib/utils";

const toneClass = { glass: "btn-glass", primary: "btn-primary", gold: "btn-gold" } as const;

/**
 * A plan's buy button: the /pricing cards and the landing's PACK and BASE blocks all use this one, so switching checkout on (content/plans.ts → checkout) changes them all.
 * Until then it says where it leads — the Telegram channel with the launch news — and `note`
 * adds «Оплата на сайте откроется скоро» under it.
 * `tone`: glass, ivory (`primary`) or gold (the best offer, IDX FULL: an arrow after the label
 * instead of the Telegram mark, as in the IDX kit).
 */
export function PlanButton({
  plan,
  tone = "glass",
  note = false,
  icon = true,
  className,
}: {
  plan: Plan;
  tone?: keyof typeof toneClass;
  note?: boolean;
  /** The Telegram mark before the label; off where the button is too narrow for both. */
  icon?: boolean;
  className?: string;
}) {
  const gold = tone === "gold";
  return (
    <>
      <a href={site.telegram.channel.url} target="_blank" rel="noopener noreferrer" className={cn("btn btn-md", toneClass[tone], className)}>
        {icon && !gold && !checkout.open && <TelegramIcon size={16} className="shrink-0" />} {checkout.open ? plan.cta : "Узнать о старте продаж"}
        {gold && <ArrowRight size={16} className="shrink-0" />}
      </a>
      {note && !checkout.open && <p className="mt-2.5 text-center text-xs text-dim">Оплата на сайте откроется скоро</p>}
    </>
  );
}
