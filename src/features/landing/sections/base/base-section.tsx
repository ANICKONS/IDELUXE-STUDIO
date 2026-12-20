import Link from "next/link";
import { ArrowRight, Clapperboard, Package, Sparkles } from "lucide-react";
import { BeforeAfter } from "@/features/landing/sections/base/before-after";
import { Chapter } from "@/features/landing/sections/chapter";
import { BuyCard, PanelLabel, ProductPanel, ProductWindow, WINDOW_BODY } from "@/features/landing/sections/product/product-parts";
import { feedMedia } from "@/config/media";
import { landingAnchors, routes } from "@/config/routes";
import { plans } from "@/content/plans";
import { cn } from "@/lib/utils";

/** The lesson's chapters on its timeline: where each starts, % of the length. */
const CHAPTERS = [
  { at: 0, label: "Подготовка" },
  { at: 24, label: "Ключи" },
  { at: 52, label: "Datamosh" },
  { at: 80, label: "Экспорт" },
];

/** A frame of the hero editor's edits: the «после» of the before / after (no real pairs yet). */
const FRAME = feedMedia("edits", "glitch-finale").poster;

/**
 * IDX BASE (menu: «BASE»), the PACK block mirrored (product-parts.tsx): the text panel on the
 * left; on the right a lesson window — the frame with a before / after border (before-after.tsx),
 * the chapters, the assistant answering beside it — and the purchase card under it. The window
 * is an illustration: the lesson and the answer are examples.
 */
export function BaseSection() {
  return (
    <section data-scene="base" id={landingAnchors.base} className="section relative px-4">
      <div className="mx-auto max-w-6xl">
        <Chapter n={3} label="IDX BASE" />
        <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.12fr)] lg:gap-x-6">
          <ProductPanel
            className="lg:col-start-1 lg:row-span-2 lg:row-start-1"
            ghost="IDX BASE"
            title={
              <>
                Эффекты из клипов{"\u00a0"}— <span className="text-gradient">по шагам</span>
              </>
            }
            line="Смотри, повторяй, спрашивай ассистента."
            points={[
              { icon: <Clapperboard size={19} />, text: "Туториалы по разделам" },
              { icon: <Package size={19} />, text: "Программы, плагины, расширения" },
              { icon: <Sparkles size={19} />, text: "ИИ-ассистент 24/7" },
            ]}
            action={
              <Link href={routes.login} className="btn btn-glass btn-md">
                Вводные туториалы — бесплатно <ArrowRight size={15} />
              </Link>
            }
          />

          <ProductWindow file="Туториал · Datamosh в After Effects" meta="глава 3 из 4" className="lg:col-start-2 lg:row-start-1">
            <div className={cn("grid grid-cols-[minmax(0,1fr)] sm:grid-cols-[minmax(0,1fr)_12.5rem]", WINDOW_BODY)}>
              {/* Desktop: the frame takes what the chapters leave of the body's height */}
              <div className="flex min-h-0 flex-col p-3">
                <BeforeAfter before={FRAME} after={FRAME} className="lg:aspect-auto lg:min-h-0 lg:flex-1" />
                <div aria-hidden className="relative mt-4 h-1.5 rounded-full bg-white/8">
                  <span className="absolute inset-y-0 left-0 w-[62%] rounded-full bg-gradient-to-r from-accent/60 to-accent" />
                  {CHAPTERS.map((c) => (
                    <span
                      key={c.label}
                      className="absolute top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rotate-45 border border-accent/70 bg-ink-950"
                      style={{ left: `${c.at}%` }}
                    />
                  ))}
                </div>
                <div aria-hidden className="relative mt-2 h-4 font-mono text-[10px] text-dim">
                  {CHAPTERS.map((c) => (
                    <span key={c.label} className="absolute" style={{ left: `${c.at}%` }}>
                      {c.label}
                    </span>
                  ))}
                </div>
              </div>
              {/* The assistant as the window's side panel: a typical question and its answer */}
              <div className="flex min-h-0 flex-col overflow-hidden border-t border-white/6 p-3 sm:border-t-0 sm:border-l">
                <div className="flex items-center gap-2">
                  <PanelLabel>ИИ-ассистент</PanelLabel>
                  <span className="ml-auto inline-flex items-center gap-1.5 text-[10px] text-dim">
                    <span aria-hidden className="size-1.5 rounded-full bg-[#28c840]" /> онлайн
                  </span>
                </div>
                <p className="mt-4 ml-auto w-fit max-w-[92%] rounded-2xl rounded-br-md bg-white/8 px-3 py-2 text-[12.5px] leading-snug text-fg">
                  Какие настройки экспорта для Reels?
                </p>
                <div className="mt-3 flex gap-2">
                  <span
                    aria-hidden
                    className="mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-lg border border-accent/30 bg-accent/10 text-accent-soft"
                  >
                    <Sparkles size={12} />
                  </span>
                  <p className="text-[12.5px] leading-relaxed text-muted">
                    H.264, 1080×1920, <span className="whitespace-nowrap">30 к/с</span>, VBR в{"\u00a0"}2{"\u00a0"}прохода,{" "}
                    <span className="whitespace-nowrap">16–20 Мбит/с</span>.
                  </p>
                </div>
                <div aria-hidden className="mt-4 rounded-xl border border-white/8 bg-white/[0.03] px-3 py-2 text-[12px] text-dim sm:mt-auto">
                  Спроси про монтаж…
                </div>
              </div>
            </div>
          </ProductWindow>
          <BuyCard plan={plans.base} programs={["Ae", "Pr", "Vg"]} promise="Новые выпуски — бесплатно" className="lg:col-start-2 lg:row-start-2" />
        </div>
      </div>
    </section>
  );
}
