import { HeroSection } from "@/features/landing/sections/hero/hero-section";
import { ShowcaseSection } from "@/features/landing/sections/showcase/showcase-section";
import { PackSection } from "@/features/landing/sections/pack/pack-section";
import { BaseSection } from "@/features/landing/sections/base/base-section";
import { FaqSection } from "@/features/landing/sections/faq/faq-section";
import { ReviewsSection } from "@/features/landing/sections/reviews/reviews-section";
import { CtaSection } from "@/features/landing/sections/cta/cta-section";
import { ReelTheatre } from "@/features/reel";
import { AfterArrival } from "@/features/landing/after-arrival";


/**
 * Landing composition, one question per block: what it is (hero, «Что такое IDELUXE»), what you
 * get (IDX PACK, IDX BASE — the same layout, mirrored), what others say (reviews, once there are
 * real ones), the remaining questions (FAQ), the final call. The prices are on /pricing only.
 * To add a block, create sections/<name>/<name>-section.tsx, give it the `section` class (and an
 * id from config/routes → landingAnchors if the menu should link to it) and put it here.
 */
export function LandingPage() {
  return (
    <>
      <HeroSection />
      {/* Below the first screen: after a page switch, built once the hero has come in */}
      <AfterArrival>
        <ShowcaseSection />
        <PackSection />
        <BaseSection />
        {/* Social proof after the products (content/reviews.ts); not rendered without reviews */}
        <ReviewsSection />
        <FaqSection />
        <CtaSection />
      </AfterArrival>
      {/* Showreel player: opened from the hero editor's monitor */}
      <ReelTheatre />
    </>
  );
}
