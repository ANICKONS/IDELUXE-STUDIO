"use server";

import { revalidatePath } from "next/cache";
import { routes } from "@/config/routes";
import { checkCategory } from "@/features/admin/categories.server";
import { adminOrNull } from "@/features/admin/guard.server";
import { logAdmin } from "@/features/admin/log.server";
import { lessonsCount } from "@/features/learn/glyphs";
import { deleteCategory, getCategories, moveCategory, saveCategory } from "@/lib/server/content-store";

/*
 * The tutorials' sections' actions (features/admin/categories-editor.tsx). Like the rest of the
 * panel's actions, each checks the admin again and validates what it gets (categories.server.ts).
 */

export type CategoryState = { status: "idle" | "ok" | "error"; message: string; slug?: string };

const DENIED = { status: "error", message: "Нет доступа: войди в аккаунт администратора." } as const;

/** What shows the sections: the catalog, the lessons' pages, the panel's list. */
function refresh() {
  revalidatePath(routes.admin.lessons);
  revalidatePath(routes.learn, "layout");
}

/** «Создать» / «Сохранить»: a new section (`isNew=1`) or changes to one. */
export async function saveCategoryAction(_prev: CategoryState, form: FormData): Promise<CategoryState> {
  const admin = await adminOrNull();
  if (!admin) return DENIED;
  const isNew = form.get("isNew") === "1";
  const checked = checkCategory(form, isNew);
  if (!checked.ok) return { status: "error", message: checked.message };
  saveCategory(checked.entry);
  logAdmin(admin, isNew ? "category.create" : "category.update", checked.entry.slug, { title: checked.entry.title });
  refresh();
  return { status: "ok", message: isNew ? `Раздел «${checked.entry.title}» создан.` : "Сохранено.", slug: checked.entry.slug };
}

/** «Удалить» (second click): only an empty section goes. */
export async function deleteCategoryAction(_prev: { status: "idle" | "ok" | "error"; message: string }, form: FormData) {
  const admin = await adminOrNull();
  if (!admin) return DENIED;
  const slug = String(form.get("slug") ?? "").slice(0, 40);
  const title = getCategories().find((c) => c.slug === slug)?.title ?? slug;
  const result = deleteCategory(slug);
  if (!result.ok) {
    return {
      status: "error" as const,
      message: result.reason === "in-use" ? `В разделе ${lessonsCount(result.lessons)}: перенеси их в другой раздел или удали.` : "Этого раздела уже нет.",
    };
  }
  logAdmin(admin, "category.delete", slug, { title });
  refresh();
  return { status: "ok" as const, message: "Удалён." };
}

/** ↑ / ↓: the section trades places with its neighbour (the sidebar's order on /learn). */
export async function moveCategoryAction(form: FormData): Promise<void> {
  if (!(await adminOrNull())) return;
  const slug = String(form.get("slug") ?? "").slice(0, 40);
  moveCategory(slug, form.get("dir") === "up" ? -1 : 1);
  refresh();
}
