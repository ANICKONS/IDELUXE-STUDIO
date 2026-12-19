"use client";

import "@/features/learn/learn.css";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowDownUp, Clapperboard, SearchX } from "lucide-react";
import { AppTile } from "@/components/ui/app-tile";
import { CatalogEmpty, CatalogSearch, FilterSwitch, ResetFilters } from "@/components/ui/catalog-controls";
import { Dropdown } from "@/components/ui/dropdown";
import { Segmented } from "@/components/ui/segmented";
import { programCode, programName, type ProgramId } from "@/content/resource-taxonomy";
import type { TutorialCategory } from "@/features/learn/categories";
import { lessonsCount } from "@/features/learn/glyphs";
import { ContinueCard, LessonCard } from "@/features/learn/lesson-card";
import { inProgress } from "@/features/learn/progress";
import { useProgress } from "@/features/learn/progress-store";
import { AccessNote, sectionHint, sectionTitle, Sidebar, type SectionCounts, type SectionPick } from "@/features/learn/sidebar";
import type { Audience, LessonCard as Lesson, ProgressMap } from "@/features/learn/types";
import { useAfterArrival } from "@/features/transitions/use-after-arrival";

/**
 * Cards built with the page on a page switch (the first rows); the rest once it has come in:
 * 48 cards were ~2000 elements to style and lay out at once, a stall in the middle of the flight.
 */
const FIRST_CARDS = 12;

const SECTION_PARAM = "s";

type Sort = "order" | "new" | "short";
type Status = "all" | "todo" | "started" | "watched";
type Filters = { q: string; program: ProgramId | "all"; status: Status; onlyOpen: boolean; sort: Sort };

const defaults: Filters = { q: "", program: "all", status: "all", onlyOpen: false, sort: "order" };


/** Lowercase, «ё» as «е»: «Ёлка» finds «елка». */
const fold = (s: string) => s.toLowerCase().replace(/ё/g, "е");

/** Keeps the address in step with the picked section without a navigation. */
function syncUrl(section: SectionPick) {
  const url = new URL(window.location.href);
  if (section === "all") url.searchParams.delete(SECTION_PARAM);
  else url.searchParams.set(SECTION_PARAM, section);
  if (url.href !== window.location.href) window.history.replaceState(window.history.state, "", url);
}

/**
 * The tutorials hub. On the left the sections (sidebar.tsx: how many lessons each holds, how many
 * are watched, what this account can watch); on phones they're tabs over the grid. On the right
 * the open section's title and the search, a quiet line of the other filters as text buttons
 * (program, watched or not, only the open ones) and the order, «Продолжить» while something is
 * half-watched, and the lessons' cards (a card opens its page). `?s=vfx` opens a section (the
 * landing's links lead there).
 */
export function LearnCatalog({
  categories,
  lessons,
  progress: serverProgress,
  audience,
  admin,
}: {
  /** The sections in their order (features/learn/categories.ts). */
  categories: TutorialCategory[];
  lessons: Lesson[];
  progress: ProgressMap;
  audience: Audience;
  admin: boolean;
}) {
  const params = useSearchParams();
  const progress = useProgress(serverProgress);
  const signedIn = audience !== "guest";
  const slugs = useMemo(() => categories.map((c) => c.slug), [categories]);
  const [section, setSection] = useState<SectionPick>(() => {
    const s = params.get(SECTION_PARAM);
    return s && slugs.includes(s) ? s : "all";
  });
  const title = (s: SectionPick) => sectionTitle(s, categories);
  const hint = (s: SectionPick) => sectionHint(s, categories);
  /** The phones' tabs: short names. */
  const tabTitle = (s: SectionPick) => (s === "all" ? "Все" : title(s));
  const [filters, setFilters] = useState<Filters>(defaults);
  const [touched, setTouched] = useState(false);
  // On a page switch the cards past the first rows are built once the camera has landed
  const arrived = useAfterArrival();
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => syncUrl(section), [section]);

  // «/» jumps to the search (unless typing somewhere already)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey) return;
      const el = e.target as HTMLElement | null;
      if (el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))) return;
      e.preventDefault();
      searchRef.current?.focus();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  const update = useCallback((patch: Partial<Filters>) => {
    setTouched(true);
    setFilters((prev) => ({ ...prev, ...patch }));
  }, []);
  const pickSection = useCallback((s: SectionPick) => {
    setTouched(true);
    setSection(s);
  }, []);

  /** Everything but the section: the tabs' counts follow the other filters. */
  const passes = useCallback(
    (l: Lesson, f: Filters) => {
      if (f.program !== "all" && !l.programs.includes(f.program)) return false;
      if (f.onlyOpen && !l.intro) return false;
      const p = progress[l.slug];
      if (f.status === "watched" && !p?.watched) return false;
      if (f.status === "started" && !inProgress(p)) return false;
      if (f.status === "todo" && (p?.watched || inProgress(p))) return false;
      const words = fold(f.q).split(/\s+/).filter(Boolean);
      if (words.length) {
        const c = l.category;
        const hay = fold(`${l.title} ${l.summary} ${l.keywords} ${c.title} ${c.hint}`);
        if (!words.every((w) => hay.includes(w))) return false;
      }
      return true;
    },
    [progress],
  );

  const matching = useMemo(() => lessons.filter((l) => passes(l, filters)), [lessons, filters, passes]);

  const counts = useMemo(() => {
    const out: SectionCounts = { all: { total: 0, watched: 0 } };
    for (const s of slugs) out[s] = { total: 0, watched: 0 };
    for (const l of matching) {
      const w = progress[l.slug]?.watched ? 1 : 0;
      out.all.total += 1;
      out.all.watched += w;
      // A lesson whose section is gone counts in «Все» only
      const own = out[l.section];
      if (own) {
        own.total += 1;
        own.watched += w;
      }
    }
    return out;
  }, [matching, progress, slugs]);

  const list = useMemo(() => {
    const inSection = section === "all" ? matching : matching.filter((l) => l.section === section);
    if (filters.sort === "new") return [...inSection].sort((a, b) => b.published - a.published);
    if (filters.sort === "short") return [...inSection].sort((a, b) => a.duration - b.duration);
    return inSection;
  }, [matching, section, filters.sort]);

  const programs = useMemo(() => {
    const set = new Set(lessons.flatMap((l) => l.programs));
    return (Object.keys(programName) as ProgramId[]).filter((p) => set.has(p));
  }, [lessons]);
  const byProgram = useMemo(() => {
    const f = { ...filters, program: "all" as const };
    const pool = lessons.filter((l) => (section === "all" || l.section === section) && passes(l, f));
    const out: Record<string, number> = { all: pool.length };
    for (const l of pool) for (const p of l.programs) out[p] = (out[p] ?? 0) + 1;
    return out;
  }, [lessons, filters, section, passes]);
  const byStatus = useMemo(() => {
    const f = { ...filters, status: "all" as const };
    const pool = lessons.filter((l) => (section === "all" || l.section === section) && passes(l, f));
    const out: Record<Status, number> = { all: pool.length, todo: 0, started: 0, watched: 0 };
    for (const l of pool) {
      const p = progress[l.slug];
      out[p?.watched ? "watched" : inProgress(p) ? "started" : "todo"] += 1;
    }
    return out;
  }, [lessons, filters, section, passes, progress]);

  const filtered = filters.q.trim() !== "" || filters.program !== "all" || filters.status !== "all" || filters.onlyOpen;
  const resume = useMemo(
    () =>
      lessons
        .filter((l) => l.open && inProgress(progress[l.slug]))
        .sort((a, b) => progress[b.slug].updatedAt - progress[a.slug].updatedAt)
        .slice(0, 2),
    [lessons, progress],
  );
  const showResume = section === "all" && !filtered && resume.length > 0;
  const introCount = useMemo(() => lessons.filter((l) => l.intro).length, [lessons]);
  const reset = () => update({ q: "", program: "all", status: "all", onlyOpen: false });
  const gridKey = [section, filters.program, filters.status, filters.onlyOpen, filters.sort].join("|");

  return (
    <div className="mt-9 grid items-start gap-6 lg:grid-cols-[15.5rem_minmax(0,1fr)] lg:gap-8">
      <div className="hidden lg:block">
        <Sidebar
          categories={categories}
          section={section}
          counts={counts}
          audience={audience}
          admin={admin}
          introCount={introCount}
          signedIn={signedIn}
          onSection={pickSection}
        />
      </div>

      <div className="min-w-0">
        {/* Phones and tablets: the sections as tabs, the access line under them */}
        <div className="arrive mb-6 space-y-3 lg:hidden [--i:3]">
          <div className="chip-scroller -mx-4 overflow-x-auto px-4">
            <Segmented
              label="Разделы туториалов"
              options={["all", ...slugs].map((s) => ({ value: s, label: tabTitle(s), count: counts[s]?.total ?? 0 }))}
              value={section}
              onChange={pickSection}
            />
          </div>
          <AccessNote audience={audience} admin={admin} introCount={introCount} className="px-1" />
        </div>

        {/* The section's title and the search */}
        <div className="arrive flex flex-wrap items-end justify-between gap-x-6 gap-y-4 [--i:4]">
          <div className="min-w-0">
            <h2 className="font-display text-[1.75rem] leading-none font-semibold tracking-tight sm:text-[2rem]">
              {title(section)}
              <span className="ml-3 font-mono text-[15px] font-normal tracking-normal text-dim tabular-nums" aria-label={lessonsCount(list.length)}>
                {list.length}
              </span>
            </h2>
            <p className="mt-2 text-[13.5px] text-muted">{hint(section)}</p>
          </div>
          <CatalogSearch
            inputRef={searchRef}
            value={filters.q}
            onChange={(q) => update({ q })}
            label="Поиск по туториалам"
            placeholder="Свечение, переход, экспорт…"
          />
        </div>

        {/* The other filters as quiet text buttons, the order on the right */}
        <div className="arrive relative z-20 mt-5 flex flex-wrap items-center gap-x-1 gap-y-2 border-b border-white/[0.07] pb-3 [--i:5]">
          {programs.length > 1 && (
            <Dropdown
              variant="quiet"
              label="Программа"
              highlight={filters.program !== "all"}
              value={filters.program}
              onChange={(program) => update({ program })}
              options={[
                { value: "all" as const, label: "Все программы", count: byProgram.all ?? 0 },
                ...programs.map((p) => ({ value: p, label: programName[p], icon: <AppTile code={programCode[p]} size={20} />, count: byProgram[p] ?? 0 })),
              ]}
            />
          )}
          {signedIn && (
            <Dropdown
              variant="quiet"
              label="Просмотр"
              highlight={filters.status !== "all"}
              value={filters.status}
              onChange={(status) => update({ status })}
              options={[
                { value: "all", label: "Любой просмотр", count: byStatus.all },
                { value: "todo", label: "Не начатые", count: byStatus.todo },
                { value: "started", label: "Начатые", count: byStatus.started },
                { value: "watched", label: "Просмотренные", count: byStatus.watched },
              ]}
            />
          )}
          {/* Free mode and guests: only the lessons a free account opens */}
          {audience !== "full" && (
            <FilterSwitch on={filters.onlyOpen} onChange={(onlyOpen) => update({ onlyOpen })}>
              {audience === "free" ? "Только открытые" : "Только бесплатные"}
            </FilterSwitch>
          )}
          {filtered && <ResetFilters onClick={reset} />}
          <Dropdown
            variant="quiet"
            label="Порядок"
            align="right"
            className="ml-auto"
            icon={<ArrowDownUp size={14} aria-hidden />}
            value={filters.sort}
            onChange={(sort) => update({ sort })}
            options={[
              { value: "order", label: "По порядку" },
              { value: "new", label: "Сначала новые" },
              { value: "short", label: "Сначала короткие" },
            ]}
          />
        </div>

        {showResume && (
          <section aria-labelledby="learn-resume" className="mt-6">
            <h3 id="learn-resume" className="arrive label [--i:6]">
              Продолжить
            </h3>
            <ul className="mt-3 grid gap-3 md:grid-cols-2">
              {resume.map((l, i) => (
                <li key={l.slug}>
                  <ContinueCard lesson={l} progress={progress[l.slug]} index={i} />
                </li>
              ))}
            </ul>
          </section>
        )}

        <div key={gridKey} className={showResume ? "mt-8" : "mt-6"}>
          {showResume && <h3 className="arrive label mb-3 [--i:6]">Все разборы</h3>}
          {list.length ? (
            <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {(arrived ? list : list.slice(0, FIRST_CARDS)).map((l, i) => (
                <li key={l.slug}>
                  <LessonCard lesson={l} progress={progress[l.slug]} audience={audience} index={i} fresh={touched} showSection={section === "all"} />
                </li>
              ))}
            </ul>
          ) : (
            <Empty
              categories={categories}
              section={section}
              counts={counts}
              query={filters.q}
              none={lessons.length === 0}
              onSection={pickSection}
              onReset={reset}
            />
          )}
        </div>
      </div>
    </div>
  );
}

/** Nothing here: where the search found something instead, or reset. */
function Empty({
  categories,
  section,
  counts,
  query,
  none,
  onSection,
  onReset,
}: {
  categories: readonly TutorialCategory[];
  section: SectionPick;
  counts: SectionCounts;
  query: string;
  /** No lesson is published yet at all: nothing to filter or reset. */
  none: boolean;
  onSection: (s: SectionPick) => void;
  onReset: () => void;
}) {
  const elsewhere =
    section !== "all" && counts.all.total > 0 ? categories.map((c) => c.slug).filter((s) => s !== section && (counts[s]?.total ?? 0) > 0) : [];
  if (none) {
    return <CatalogEmpty icon={<Clapperboard size={24} />} title="Разборы скоро появятся" enter="lesson-in" hint="Первые выпуски уже готовятся. О новых сообщим в Telegram-канале IDELUXE." />;
  }
  return (
    <CatalogEmpty
      icon={<SearchX size={24} />}
      title={query.trim() ? "Ничего не нашлось" : "Здесь пока пусто"}
      enter="lesson-in"
      elsewhere={elsewhere.map((s) => (
        <button key={s} type="button" onClick={() => onSection(s)} className="btn btn-glass btn-sm">
          {sectionTitle(s, categories)} <span className="font-mono text-[11px] text-accent-soft">{counts[s]?.total ?? 0}</span>
        </button>
      ))}
      hint="Попробуй другое слово или убери часть фильтров. Нужен разбор, которого нет, — напиши IDELUXE в Telegram."
      onReset={onReset}
    />
  );
}
