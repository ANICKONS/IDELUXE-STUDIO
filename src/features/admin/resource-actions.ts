"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { adminResourceHref, routes } from "@/config/routes";
import { adminOrNull } from "@/features/admin/guard.server";
import { logAdmin } from "@/features/admin/log.server";
import type { ResourceForm } from "@/features/admin/resource-form";
import { applyImport, MAX_CSV_BYTES, planImport } from "@/features/admin/resources-csv.server";
import { checkResource, locateItem } from "@/features/admin/resources.server";
import { deleteResource, moveResource, saveResource } from "@/lib/server/content-store";

/*
 * The «Ресурсы» editor's actions (features/admin/resource-editor.tsx, resources-view.tsx). Each checks
 * the admin again and validates everything it gets (features/admin/resources.server.ts → checkResource).
 */

export type ResourceSaveState = { status: "idle" | "ok" | "error"; message: string; id?: string };

const DENIED = { status: "error", message: "Нет доступа: войди в аккаунт администратора." } as const;

const MAX_PAYLOAD = 100_000;

/** Editor → «Сохранить»: a new item or changes to one (its id and its collection too). */
export async function saveResourceAction(_prev: ResourceSaveState, form: FormData): Promise<ResourceSaveState> {
  const admin = await adminOrNull();
  if (!admin) return DENIED;
  const payload = String(form.get("payload") ?? "");
  const previousId = String(form.get("previousId") ?? "").slice(0, 60) || undefined;
  if (!payload || payload.length > MAX_PAYLOAD) return { status: "error", message: "Форма пришла пустой или слишком большой." };
  let data: Partial<ResourceForm>;
  try {
    data = JSON.parse(payload) as Partial<ResourceForm>;
  } catch {
    return { status: "error", message: "Форма пришла повреждённой. Обнови страницу." };
  }
  const found = previousId ? locateItem(previousId) : null;
  if (previousId && !found) return { status: "error", message: "Этой позиции уже нет: её удалили." };

  const checked = checkResource(data, previousId, found?.entry);
  if (!checked.ok) return { status: "error", message: checked.message };
  saveResource(checked.entry, { previousId, parent: checked.parent });
  logAdmin(admin, previousId ? "resource.update" : "resource.create", checked.entry.id, {
    name: checked.entry.name,
    ...(previousId && previousId !== checked.entry.id ? { from: previousId } : {}),
  });
  revalidatePath(routes.admin.resources);
  revalidatePath(routes.resources);
  return { status: "ok", message: previousId ? "Сохранено." : "Позиция создана.", id: checked.entry.id };
}

/** Editor → «Удалить» (second click). A collection goes with all its items. Back to the list. */
export async function deleteResourceAction(_prev: { status: "idle" | "ok" | "error"; message: string }, form: FormData) {
  const admin = await adminOrNull();
  if (!admin) return DENIED;
  const id = String(form.get("id") ?? "").slice(0, 60);
  const found = locateItem(id);
  if (!found || !deleteResource(id)) return { status: "error" as const, message: "Позиции уже нет." };
  logAdmin(admin, "resource.delete", id, { name: found.entry.name, ...("items" in found.entry ? { items: found.entry.items.length } : {}) });
  revalidatePath(routes.admin.resources);
  revalidatePath(routes.resources);
  redirect(routes.admin.resources);
}

export type ImportState = {
  status: "idle" | "checked" | "done" | "error";
  message: string;
  created?: string[];
  updated?: string[];
  errors?: { rows: number[]; id: string; message: string }[];
};

/** «Импорт»: `mode` "check" shows what the table would do; "apply" does it, only if nothing in it is wrong. */
export async function importResourcesAction(_prev: ImportState, form: FormData): Promise<ImportState> {
  const admin = await adminOrNull();
  if (!admin) return DENIED;
  const csv = String(form.get("csv") ?? "");
  if (!csv.trim()) return { status: "error", message: "Вставь таблицу или выбери файл." };
  if (csv.length > MAX_CSV_BYTES) return { status: "error", message: "Таблица больше 900 КБ: раздели её на части." };
  const plan = planImport(csv);
  const created = plan.items.filter((i) => i.action === "create").map((i) => i.name || i.id);
  const updated = plan.items.filter((i) => i.action === "update").map((i) => i.name || i.id);
  if (plan.errors.length || form.get("mode") !== "apply") {
    return {
      status: plan.errors.length ? "error" : "checked",
      message: plan.errors.length ? `Ошибок: ${plan.errors.length}. Исправь их в таблице — пока не применено ничего.` : "Всё в порядке. Проверь список и примени.",
      created,
      updated,
      errors: plan.errors,
    };
  }
  const result = applyImport(plan);
  logAdmin(admin, "resource.import", null, { created: result.created, updated: result.updated, failed: result.errors.length });
  revalidatePath(routes.admin.resources);
  revalidatePath(routes.resources);
  return {
    status: result.errors.length ? "error" : "done",
    message: `Готово: новых ${result.created}, изменено ${result.updated}.${result.errors.length ? ` Не сохранились: ${result.errors.map((e) => `${e.id} (${e.message})`).join("; ")}` : ""}`,
    created,
    updated,
    errors: result.errors.map((e) => ({ rows: [], ...e })),
  };
}

/** The list → ↑ / ↓ among its neighbours. */
export async function moveResourceAction(form: FormData): Promise<void> {
  if (!(await adminOrNull())) return;
  const id = String(form.get("id") ?? "").slice(0, 60);
  moveResource(id, form.get("dir") === "up" ? -1 : 1);
  revalidatePath(routes.admin.resources);
  revalidatePath(adminResourceHref(id));
}
