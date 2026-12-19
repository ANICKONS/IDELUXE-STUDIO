import { routes } from "@/config/routes";
import { LessonPageView } from "@/features/admin";
import { adminMetadata, requireAdmin } from "@/features/admin/guard.server";
import { todayMsk } from "@/features/admin/lesson-form";
import { lessonOptions } from "@/features/admin/lessons.server";
import { kinescopeApiEnabled } from "@/lib/server/kinescope";

export const generateMetadata = adminMetadata("Новый урок · Админка");

/** A new lesson starts as a draft: nobody sees it until it's switched to «Опубликован». */
export default async function AdminNewLessonPage() {
  await requireAdmin(routes.admin.newLesson);
  const options = lessonOptions();
  return (
    <LessonPageView
      title="Новый урок"
      initial={{
        slug: "",
        // The first section; none yet — the editor says to pick one (and «Разделы» lets you add it)
        section: options.sections[0]?.slug ?? "",
        title: "",
        summary: "",
        about: "",
        intro: false,
        draft: true,
        duration: "",
        published: todayMsk(),
        programs: ["ae"],
        kinescope: "",
        poster: "",
        chapters: [],
        resources: [],
        files: [],
      }}
      options={options}
      kinescopeApi={kinescopeApiEnabled()}
    />
  );
}
