import { notFound } from "next/navigation";
import { adminLessonHref } from "@/config/routes";
import { LessonPageView } from "@/features/admin";
import { adminMetadata, requireAdmin } from "@/features/admin/guard.server";
import { findRawLesson, lessonOptions, lessonToForm } from "@/features/admin/lessons.server";
import { kinescopeApiEnabled } from "@/lib/server/kinescope";

export const generateMetadata = adminMetadata("Урок · Админка");

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ saved?: string | string[] }> };

export default async function AdminLessonPage({ params, searchParams }: Props) {
  const { slug } = await params;
  await requireAdmin(adminLessonHref(slug));
  const lesson = findRawLesson(slug);
  if (!lesson) notFound();
  // Set by the editor after it created the lesson or moved it to this address (features/admin/lesson-editor.tsx)
  const { saved } = await searchParams;
  const draft = lesson.draft ? " как черновик" : "";
  const notice = saved === "created" ? `Урок создан${draft}.` : saved === "moved" ? `Сохранено${draft}. Адрес изменён, прогресс зрителей перенесён.` : undefined;
  return (
    <LessonPageView
      // A fresh editor per lesson: its state starts from what's stored
      key={slug}
      title={lesson.title}
      previousSlug={lesson.slug}
      initial={lessonToForm(lesson)}
      options={lessonOptions()}
      kinescopeApi={kinescopeApiEnabled()}
      notice={notice}
    />
  );
}
