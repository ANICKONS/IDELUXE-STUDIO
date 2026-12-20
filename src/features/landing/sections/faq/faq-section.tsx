import { FaqList } from "@/components/ui/faq-list";
import { SectionHeading } from "@/components/ui/section-heading";
import { Chapter } from "@/features/landing/sections/chapter";
import { landingAnchors } from "@/config/routes";
import { landingFaq } from "@/content/landing";

/**
 * The main questions (content/landing.ts → landingFaq), just the answers: FaqList, one open at a
 * time, works without JavaScript. Desktop: two columns of one accordion (the same `name`); the left
 * one holds the open first answer, so it gets a third of the questions and the columns end about
 * level. Phones: one column, in order.
 */
export function FaqSection() {
  const left = Math.max(1, Math.round(landingFaq.length / 3));
  const columns = [landingFaq.slice(0, left), landingFaq.slice(left)];
  return (
    // section-top: opening an answer changes the block's height; it shouldn't shift the block
    <section data-scene="faq" id={landingAnchors.faq} className="section section-top relative px-4 [--section-content:39rem]">
      <div className="mx-auto max-w-6xl">
        <Chapter n={4} label="FAQ" />
        <SectionHeading ghost="FAQ" title="Частые вопросы" />

        {/* Low enough for the outlined «FAQ» behind the heading to show whole. lg: questions get
            roomier on tall screens (spacing follows the screen height) */}
        <div className="mt-12 lg:mt-24 grid items-start gap-3 lg:grid-cols-2 lg:gap-x-5">
          {columns.map((items, i) => (
            <FaqList
              key={i}
              items={items}
              name="faq"
              openFirst={i === 0}
              className="lg:space-y-[clamp(0.75rem,1.3svh,1.25rem)]"
              summaryClassName="lg:py-[clamp(1.25rem,2.4svh,2rem)]"
            />
          ))}
        </div>
      </div>
    </section>
  );
}
