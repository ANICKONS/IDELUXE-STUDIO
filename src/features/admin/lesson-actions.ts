"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { adminLessonHref, routes } from "@/config/routes";
import { adminOrNull } from "@/features/admin/guard.server";
import { parseClock, type LessonForm } from "@/features/admin/lesson-form";
import { checkLesson, findRawLesson, neighbourInSection } from "@/features/admin/lessons.server";
import { logAdmin } from "@/features/admin/log.server";
import { formatClock } from "@/lib/format";
import { deleteTutorial, getRawTutorials, saveTutorial, swapTutorials } from "@/lib/server/content-store";
import { fetchVideoInfo, parseKinescopeId, type VideoInfoResult } from "@/lib/server/kinescope";

/*
 * The lesson editor's actions (features/admin/lesson-editor.tsx, lessons-view.tsx). Like the rest of
 * the panel's actions, each checks the admin again and validates everything it gets
 * (features/admin/lessons.server.ts → checkLesson).
 */

export type LessonSaveState = { status: "idle" | "ok" | "error"; message: string; slug?: string; filled?: { duration?: string; poster?: string } };

const DENIED = { status: "error", message: "Нет доступа: войди в аккаунт администратора." } as const;

/** The form comes as one JSON field; a lesson is a few kilobytes, anything far bigger isn't one. */
const MAX_PAYLOAD = 200_000;

const kinescopeReason: Record<Exclude<VideoInfoResult, { ok: true }>["reason"], string> = {
  "no-token": "Чтобы подтягивать видео, на сервере нужен KINESCOPE_API_TOKEN.",
  "not-found": "Kinescope не нашёл такое видео: проверь ссылку и что оно в твоём аккаунте.",
  denied: "Kinescope не принял токен: проверь KINESCOPE_API_TOKEN.",
  failed: "Kinescope не ответил. Попробуй ещё раз через минуту.",
};

/** Editor → «Подтянуть из Kinescope»: the video's length, poster and title, to fill the form with. */
export async function lookupKinescope(link: string): Promise<
  { ok: true; duration: string; poster: string; title: string; processing: boolean; usedBy: string | null } | { ok: false; message: string }
> {
  if (!(await adminOrNull())) return { ok: false, message: DENIED.message };
  const id = parseKinescopeId(String(link).slice(0, 500));
  if (!id) return { ok: false, message: "Это не ссылка на видео Kinescope и не его id." };
  const result = await fetchVideoInfo(id);
  if (!result.ok) return { ok: false, message: kinescopeReason[result.reason] };
  const usedBy = getRawTutorials().find((t) => t.kinescope && parseKinescopeId(t.kinescope)?.uuid === id.uuid)?.slug ?? null;
  const { video } = result;
  return { ok: true, duration: video.duration ? formatClock(video.duration) : "", poster: video.poster ?? "", title: video.title, processing: video.processing, usedBy };
}

/** Editor → «Сохранить»: a new lesson or changes to one (its address too). */
export async function saveLesson(_prev: LessonSaveState, form: FormData): Promise<LessonSaveState> {
  const admin = await adminOrNull();
  if (!admin) return DENIED;
  const payload = String(form.get("payload") ?? "");
  const previousSlug = String(form.get("previousSlug") ?? "").slice(0, 60) || undefined;
  if (!payload || payload.length > MAX_PAYLOAD) return { status: "error", message: "Форма пришла пустой или слишком большой." };
  let data: Partial<LessonForm>;
  try {
    data = JSON.parse(payload) as Partial<LessonForm>;
  } catch {
    return { status: "error", message: "Форма пришла повреждённой. Обнови страницу." };
  }
  const keep = previousSlug ? findRawLesson(previousSlug) : undefined;
  if (previousSlug && !keep) return { status: "error", message: "Этого урока уже нет: его удалили." };

  // The preview and the length come from the video itself when the form leaves them empty
  const filled: NonNullable<LessonSaveState["filled"]> = {};
  const id = typeof data.kinescope === "string" ? parseKinescopeId(data.kinescope) : null;
  if (id && (!data.poster?.trim() || !parseClock(data.duration ?? ""))) {
    const info = await fetchVideoInfo(id);
    if (info.ok) {
      if (!data.poster?.trim() && info.video.poster) data = { ...data, poster: (filled.poster = info.video.poster) };
      if (!parseClock(data.duration ?? "") && info.video.duration) data = { ...data, duration: (filled.duration = formatClock(info.video.duration)) };
    }
  }

  const checked = checkLesson(data, previousSlug, keep);
  if (!checked.ok) return { status: "error", message: checked.message, filled };
  const { entry } = checked;
  saveTutorial(entry, previousSlug);
  logAdmin(admin, previousSlug ? "lesson.update" : "lesson.create", entry.slug, {
    title: entry.title,
    ...(previousSlug && previousSlug !== entry.slug ? { from: previousSlug } : {}),
    ...(entry.draft ? { draft: true } : {}),
  });
  revalidatePath(routes.admin.lessons);
  const moved = previousSlug && previousSlug !== entry.slug ? " Адрес изменён, прогресс зрителей перенесён." : "";
  return { status: "ok", message: `${previousSlug ? "Сохранено" : "Урок создан"}${entry.draft ? " как черновик" : ""}.${moved}`, slug: entry.slug, filled };
}

/** Editor → «Удалить урок» (second click). Back to the list afterwards. */
export async function deleteLesson(_prev: { status: "idle" | "ok" | "error"; message: string }, form: FormData) {
  const admin = await adminOrNull();
  if (!admin) return DENIED;
  const slug = String(form.get("slug") ?? "").slice(0, 60);
  const lesson = findRawLesson(slug);
  if (!lesson || !deleteTutorial(slug)) return { status: "error" as const, message: "Урока уже нет." };
  logAdmin(admin, "lesson.delete", slug, { title: lesson.title });
  revalidatePath(routes.admin.lessons);
  redirect(routes.admin.lessons);
}

/** The list → ↑ / ↓: the lesson trades places with its neighbour in the section. */
export async function moveLesson(form: FormData): Promise<void> {
  if (!(await adminOrNull())) return;
  const slug = String(form.get("slug") ?? "").slice(0, 60);
  const step = form.get("dir") === "up" ? -1 : 1;
  const other = neighbourInSection(slug, step);
  if (other) swapTutorials(slug, other);
  revalidatePath(routes.admin.lessons);
  revalidatePath(adminLessonHref(slug));
}
