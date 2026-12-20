import { AudioLines, Film, Play, SlidersHorizontal } from "lucide-react";
import { NewYearSnowCap } from "@/features/new-year";
import { Chapter } from "@/features/landing/sections/chapter";
import { BuyCard, ProductPanel, VideoSlot, WINDOW_BODY } from "@/features/landing/sections/product/product-parts";
import { landingAnchors } from "@/config/routes";
import { packStats } from "@/content/pack";
import { plans } from "@/content/plans";
import { formatNumber } from "@/lib/format";

const [footage, presets, textures, sounds] = packStats.map((s) => `${formatNumber(s.value)}${s.suffix}`);

/**
 * IDX PACK (menu: «PACK»): the video «Как устроен IDX PACK» on its own (to be shot, it'll come from
 * Kinescope), the purchase card under it, the text panel on the right with a button for
 * the same video (like BASE's button). Layout and parts: product-parts.tsx; the block is the same
 * size as BASE's. The numbers are the pack's (content/pack.ts).
 */
export function PackSection() {
  return (
    <section data-scene="pack" id={landingAnchors.pack} className="section relative px-4">
      <div className="mx-auto max-w-6xl">
        <Chapter n={2} label="IDX PACK" />
        <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[minmax(0,1.12fr)_minmax(0,1fr)] lg:gap-x-6">
          <ProductPanel
            className="lg:col-start-2 lg:row-span-2 lg:row-start-1"
            ghost="IDX PACK"
            title={
              <>
                Материалы <span className="text-gradient">из моих проектов</span>
              </>
            }
            line="Скачал — и сразу в монтаж."
            points={[
              { icon: <Film size={19} />, text: `${footage} футажей и переходов` },
              { icon: <SlidersHorizontal size={19} />, text: `${presets} пресетов и LUT` },
              { icon: <AudioLines size={19} />, text: `${sounds} звуков и ${textures} текстур` },
            ]}
            // Will open the video with sound once it's on Kinescope; until then it only says «скоро»
            action={
              <span aria-disabled className="btn btn-glass btn-md cursor-default">
                <Play size={14} className="fill-current" aria-hidden /> Как устроен IDX PACK
                <span className="rounded-full bg-white/8 px-2 py-0.5 text-[11px] font-medium text-dim">скоро</span>
              </span>
            }
            // New Year theme (features/new-year): snow draped over the panel's corners
            decor={<NewYearSnowCap variant="draped" radius={32} lumps={16} seed={21} overlay className="reveal" />}
          />
          {/* The video alone, no window around it. Desktop: as tall as BASE's lesson window (its title
              bar + body, the invisible sizer), so the two blocks stay the same size */}
          <div className="glass reveal relative overflow-hidden rounded-[1.6rem] p-0 lg:col-start-1 lg:row-start-1">
            <div aria-hidden className="hidden lg:block">
              <div className="h-11" />
              <div className={WINDOW_BODY} />
            </div>
            <VideoSlot title="Как устроен IDX PACK" ghost="IDX PACK" className="rounded-none border-0 lg:absolute lg:inset-0 lg:aspect-auto" />
          </div>
          <BuyCard plan={plans.pack} programs={["Ae"]} promise="Обновления пака — бесплатно" className="lg:col-start-1 lg:row-start-2" />
        </div>
      </div>
    </section>
  );
}
