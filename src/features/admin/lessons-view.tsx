import Link from "next/link";
import { ArrowDown, ArrowUp, Plus } from "lucide-react";
import { adminLessonHref, routes } from "@/config/routes";
import type { TutorialEntry } from "@/content/tutorials";
import { CategoriesEditor } from "@/features/admin/categories-editor";
import { formatDate } from "@/features/admin/format";
import { moveLesson } from "@/features/admin/lesson-actions";
import { AdminShell, Card, Chip, Table, cell } from "@/features/admin/ui";
import { LessonCover } from "@/features/learn";
import type { TutorialCategory } from "@/features/learn/categories";
import { formatClock } from "@/lib/format";
import { cn } from "@/lib/utils";

type Section = { category: TutorialCategory; lessons: TutorialEntry[] };

/**
 * /admin/lessons: the sections (add, edit, order, delete: categories-editor.tsx), then every lesson
 * by section, in its order (↑ ↓ within the section), drafts marked.
 */
export function LessonsView({
  sections,
  categories,
  kinescopeApi,
  newSection = false,
}: {
  sections: Section[];
  categories: (TutorialCategory & { lessons: number })[];
  kinescopeApi: boolean;
  /** Open the «Новый раздел» form right away. */
  newSection?: boolean;
}) {
  const total = sections.reduce((n, s) => n + s.lessons.length, 0);
  return (
    <AdminShell
      tab="lessons"
      title="Уроки"
      lead="Порядок в разделе — порядок на сайте. Черновики видят только админы: по ссылке и здесь."
    >
      <div className="arrive flex flex-wrap items-center justify-between gap-4 [--i:3]">
        <Link href={routes.admin.newLesson} className="btn btn-primary btn-md">
          <Plus size={17} aria-hidden /> Новый урок
        </Link>
        <span className="text-[13px] text-dim">
          Всего {total}
          {kinescopeApi ? "" : " · KINESCOPE_API_TOKEN не задан: длительность и обложки вписываются вручную"}
        </span>
      </div>

      <CategoriesEditor categories={categories} startNew={newSection} />
      {sections.map((s, si) => (
        <Card key={s.category.slug || "orphans"} title={`${s.category.title} · ${s.lessons.length}`} index={4 + si}>
          <Table head={["", "Урок", "Видео", "Длина", "Дата", ""]} empty={s.lessons.length ? undefined : "В разделе пока нет уроков."}>
            {s.lessons.map((t, i) => (
              <tr key={t.slug} className="transition-colors hover:bg-white/[0.025]">
                <td className={cn(cell, "w-28")}>
                  <Link href={adminLessonHref(t.slug)} className="relative block aspect-video w-24 overflow-hidden rounded-lg border border-white/8" tabIndex={-1} aria-hidden>
                    <LessonCover slug={t.slug} category={s.category} poster={t.poster} size="thumb" />
                  </Link>
                </td>
                <td className={cell}>
                  <Link href={adminLessonHref(t.slug)} className="block min-w-0">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-fg">{t.title}</span>
                      {t.draft && <Chip tone="rose">Черновик</Chip>}
                      {t.intro && <Chip tone="teal">Вводный</Chip>}
                    </span>
                    <span className="mt-0.5 block max-w-xl truncate text-[12.5px] text-dim">{t.summary}</span>
                  </Link>
                </td>
                <td className={cn(cell, "text-[13px] whitespace-nowrap")}>{t.kinescope ? <Chip tone="accent">Kinescope</Chip> : <span className="text-dim">Демо</span>}</td>
                <td className={cn(cell, "font-mono text-[13px] text-muted tabular-nums")}>{formatClock(t.duration)}</td>
                <td className={cn(cell, "text-[13px] whitespace-nowrap text-muted")}>{formatDate(Date.parse(`${t.published}T12:00:00Z`))}</td>
                <td className={cn(cell, "text-right")}>
                  <form action={moveLesson} className="inline-flex gap-1">
                    <input type="hidden" name="slug" value={t.slug} />
                    <button type="submit" name="dir" value="up" disabled={i === 0} aria-label={`«${t.title}» выше`} className="btn btn-glass size-8 rounded-xl p-0 disabled:opacity-30">
                      <ArrowUp size={15} aria-hidden />
                    </button>
                    <button
                      type="submit"
                      name="dir"
                      value="down"
                      disabled={i === s.lessons.length - 1}
                      aria-label={`«${t.title}» ниже`}
                      className="btn btn-glass size-8 rounded-xl p-0 disabled:opacity-30"
                    >
                      <ArrowDown size={15} aria-hidden />
                    </button>
                  </form>
                </td>
              </tr>
            ))}
          </Table>
        </Card>
      ))}
    </AdminShell>
  );
}
