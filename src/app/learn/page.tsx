import type { Metadata } from "next";
import { LearnCatalog } from "@/features/learn";
import { learnAudience, lessonCards } from "@/features/learn/catalog.server";
import { progressFor } from "@/features/learn/progress.server";
import { getCategories } from "@/lib/server/content-store";
import { getViewer } from "@/lib/server/session";

/** «VFX, SFX и Motion». */
const listRu = (items: string[]) => (items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} и ${items.at(-1)}`);

export const metadata: Metadata = {
  title: "Туториалы",
  description: "Разборы эффектов и приёмов по разделам: VFX, звук, моушн, переходы, цвет и экспорт. Вводные разборы бесплатны с аккаунтом, все — в IDX BASE.",
};

/**
 * «Туториалы» (features/learn): the catalog of lessons by section. Checked on the server per
 * request: anyone sees what's in it, the account's progress comes along; what each lesson opens is
 * decided on its own page (lib/access-rules.ts → canWatchTutorial). The space camera hangs the
 * planet on the right (features/backdrop/scene-config.ts → "learn").
 */
export default async function LearnPage() {
  const viewer = await getViewer();
  const access = viewer?.access ?? null;
  const categories = getCategories();
  return (
    <section className="px-4 pt-32 pb-8 sm:pt-36">
      <div className="mx-auto max-w-6xl">
        <header className="max-w-3xl">
          <h1 className="arrive font-display text-[2.35rem] leading-[1.08] font-semibold tracking-tight text-balance sm:text-5xl">
            Разборы <span className="text-gradient">эффектов</span>
          </h1>
          <p className="arrive mt-3 max-w-2xl leading-relaxed text-pretty text-muted [--i:1]">
            {/* The sections as they are now (edited in /admin) */}
            {categories.length > 0 && `${listRu(categories.map((c) => c.title))}. `}
            Смотри в любом порядке — просмотренное отмечается само.
          </p>
          {/* Not a course (the offer, section «Это не курсы и не обучение»): said where the lessons are */}
          <p className="arrive mt-2 max-w-2xl text-[13px] leading-relaxed text-pretty text-dim [--i:1]">
            Это авторские разборы того, как сделаны эффекты, а не курс: без программы обучения, заданий и сертификатов.
          </p>
        </header>
        <LearnCatalog
          categories={categories}
          lessons={lessonCards(access)}
          progress={viewer ? progressFor(viewer.user.id) : {}}
          audience={learnAudience(access)}
          admin={access?.admin ?? false}
        />
      </div>
    </section>
  );
}
