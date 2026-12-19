import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { routes } from "@/config/routes";
import { LessonEditor } from "@/features/admin/lesson-editor";
import type { LessonForm, LessonOptions } from "@/features/admin/lesson-form";
import { AdminShell } from "@/features/admin/ui";

/** /admin/lessons/new and /admin/lessons/<slug>: the panel's frame around the editor. */
export function LessonPageView({
  title,
  previousSlug,
  initial,
  options,
  kinescopeApi,
  notice,
}: {
  title: string;
  previousSlug?: string;
  initial: LessonForm;
  options: LessonOptions;
  kinescopeApi: boolean;
  notice?: string;
}) {
  return (
    <AdminShell tab="lessons" title={title}>
      <Link href={routes.admin.lessons} className="arrive -mt-1 inline-flex items-center gap-1 self-start text-[13px] font-semibold text-muted hover:text-fg [--i:3]">
        <ChevronLeft size={15} aria-hidden /> Все уроки
      </Link>
      <LessonEditor initial={initial} previousSlug={previousSlug} options={options} kinescopeApi={kinescopeApi} notice={notice} />
    </AdminShell>
  );
}
