import type { Metadata } from "next";
import Link from "next/link";
import { routes } from "@/config/routes";
import { FaqList } from "@/components/ui/faq-list";
import { SectionHeading } from "@/components/ui/section-heading";
import { site } from "@/config/site";
import { checkout, pricingFaq } from "@/content/plans";
import { CompareTable, PlanCards, ReturningOfferBar } from "@/features/pricing";

export const metadata: Metadata = {
  title: "Тарифы",
  description: "IDX PACK с материалами, IDX BASE с туториалами и ресурсами, всё вместе в IDX FULL. Разовый платёж, навсегда: цены и что входит в каждый тариф.",
};

/** The FAQ's left column holds the open first answer, so it gets the smaller half. */
const faqLeft = Math.max(1, Math.floor((pricingFaq.length - 1) / 2));

/**
 * Plans (content/plans.ts), built like the landing (its scale on big screens — `page-zoom`): the
 * heading, the free account and the three one-time options as cards and the coupon for past buyers
 * under them — together on the first screen of a desktop; then a compact comparison and questions
 * about buying. The space camera hangs the planet on the right (features/backdrop/scene-config.ts →
 * "pricing"), IDX FULL stands next to it.
 */
export default function PricingPage() {
  return (
    <>
      <section className="px-4 pt-28 sm:pt-32 lg:pt-28">
        <div className="page-zoom mx-auto max-w-7xl">
          <h1 className="arrive text-center font-display text-[2.35rem] leading-[1.08] font-semibold tracking-tight text-balance sm:text-6xl lg:text-[2.75rem] lg:whitespace-nowrap">
            Материалы навсегда или <span className="text-gradient">вся платформа</span>
          </h1>

          <div className="mt-10 lg:mt-9">
            <PlanCards firstIndex={1} />
          </div>
          <ReturningOfferBar className="arrive mt-4 [--i:5]" />

          <div className="arrive mt-6 space-y-1.5 text-center text-xs text-pretty text-dim [--i:6]">
            {!checkout.open && <p>Оплата прямо на сайте откроется совсем скоро — о старте сообщим в Telegram-канале {site.telegram.channel.handle}.</p>}
            {/* Not a course (the offer, section «Это не курсы и не обучение»): said where the plans are bought */}
            <p className="mx-auto max-w-2xl">
              Тарифы открывают доступ к разборам эффектов и материалам, а не к обучению: это не курсы, без программы, заданий и сертификатов.{" "}
              <Link href={`${routes.legal.offer}#not-a-course`} className="underline underline-offset-2 transition hover:text-muted">
                Подробнее в оферте
              </Link>
            </p>
          </div>
        </div>
      </section>

      <section className="px-4 pt-24 sm:pt-32">
        <div className="page-zoom mx-auto max-w-4xl">
          <SectionHeading
            ghost={false}
            align="center"
            title={
              <>
                Что входит <span className="text-gradient">в каждый тариф</span>
              </>
            }
          />
          <CompareTable className="mt-10" />
        </div>
      </section>

      <section className="px-4 pt-24 pb-8 sm:pt-32">
        <div className="page-zoom mx-auto max-w-6xl">
          <SectionHeading ghost="FAQ" title="Про оплату и доступ" />
          {/* Two columns of one accordion (the same `name`), like the landing's FAQ; low enough for the
              outlined «FAQ» behind the heading to show whole */}
          <div className="mt-12 grid items-start gap-3 lg:mt-24 lg:grid-cols-2 lg:gap-x-5">
            <FaqList items={pricingFaq.slice(0, faqLeft)} name="pricing-faq" />
            <FaqList items={pricingFaq.slice(faqLeft)} name="pricing-faq" openFirst={false} />
          </div>
        </div>
      </section>
    </>
  );
}
