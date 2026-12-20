import { Chapter } from "@/features/landing/sections/chapter";
import { ProductPanel, VideoSlot } from "@/features/landing/sections/product/product-parts";
import { landingAnchors } from "@/config/routes";

/** What the platform holds: a name and what it is, nothing else. */
const PARTS: { title: string; hint: string }[] = [
  { title: "Туториалы", hint: "эффекты по шагам" },
  { title: "Программы", hint: "Ae, Pr, Me, Ps, Vegas" },
  { title: "Плагины", hint: "с инструкцией" },
  { title: "Расширения", hint: "скрипты и панели" },
  { title: "Пак материалов", hint: "футажи, пресеты, звуки" },
  { title: "ИИ-ассистент", hint: "ответит 24/7" },
];

/**
 * «Что такое IDELUXE» (menu: «Showcase»): what the platform is and what's inside, on glass like
 * the products' panels (the contents as a quiet two-column list under the line, no pictures: the
 * planet carries the page's colour), the site's showcase video beside it (to be shot, it'll come
 * from Kinescope — product-parts.tsx → VideoSlot). The products themselves follow: IDX PACK, IDX BASE.
 */
export function ShowcaseSection() {
  return (
    <section data-scene="showcase" id={landingAnchors.showcase} className="section relative px-4">
      <div className="mx-auto max-w-6xl">
        <Chapter n={1} label="Showcase" />
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] lg:gap-6">
          <ProductPanel
            ghost="IDELUXE"
            title={
              <>
                Что такое <span className="text-gradient">IDELUXE</span>
              </>
            }
            line="Полноценная платформа для монтажёра. Всё, что нужно для работы, собрано в одном месте — не нужно искать по десяткам каналов и облаков."
          >
            <ul className="mt-7 grid grid-cols-2 gap-x-6 border-t border-white/8">
              {PARTS.map(({ title, hint }) => (
                <li key={title} className="border-b border-white/6 py-3">
                  <span className="block text-[15px] font-medium text-fg">{title}</span>
                  <span className="mt-0.5 block text-[13px] text-dim">{hint}</span>
                </li>
              ))}
            </ul>
          </ProductPanel>
          <div className="glass reveal overflow-hidden rounded-[2rem] p-0">
            <VideoSlot title="Showcase сайта" ghost="SHOWCASE" className="rounded-none border-0 lg:h-full lg:aspect-auto lg:min-h-full" />
          </div>
        </div>
      </div>
    </section>
  );
}
