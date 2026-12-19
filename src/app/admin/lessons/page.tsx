import { routes } from "@/config/routes";
import { LessonsView } from "@/features/admin";
import { adminMetadata, requireAdmin } from "@/features/admin/guard.server";
import { categoriesWithCounts } from "@/features/admin/categories.server";
import { lessonsBySection } from "@/features/admin/lessons.server";
import { kinescopeApiEnabled } from "@/lib/server/kinescope";

export const generateMetadata = adminMetadata("Уроки · Админка");

type Props = { searchParams: Promise<{ new?: string | string[] }> };

/** /admin/lessons; `?new=section#sections` opens the «Новый раздел» form (from «Обзор»). */
export default async function AdminLessonsPage({ searchParams }: Props) {
  await requireAdmin(routes.admin.lessons);
  const newSection = [(await searchParams).new].flat()[0] === "section";
  return <LessonsView sections={lessonsBySection()} categories={categoriesWithCounts()} kinescopeApi={kinescopeApiEnabled()} newSection={newSection} />;
}
