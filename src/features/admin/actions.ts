"use server";

import { revalidatePath } from "next/cache";
import { adminUserHref, routes } from "@/config/routes";
import { plans, type PlanId } from "@/content/plans";
import { itemLabel } from "@/features/admin/format";
import { adminOrNull } from "@/features/admin/guard.server";
import { logAdmin } from "@/features/admin/log.server";
import { disablePromoCode } from "@/features/admin/promo.server";
import { userExists } from "@/features/admin/users.server";
import { createPromoCode, grant, normalizeCode, revoke, type Item } from "@/lib/server/access";
import { addPastBuyers, isTelegramId, removePastBuyer } from "@/lib/server/past-buyers";

/*
 * The panel's actions. Each one is a public endpoint of its own, so each checks again that the
 * caller is an admin (features/admin/guard.server.ts), validates what came in, writes the admin log
 * and refreshes the page it was called from.
 */

export type ActionState = { status: "idle" | "ok" | "error"; message: string; code?: string };

const DENIED: ActionState = { status: "error", message: "Нет доступа: войди в аккаунт администратора." };

const field = (form: FormData, name: string, max = 200) => String(form.get(name) ?? "").trim().slice(0, max);
const isPlan = (v: string): v is PlanId => v === "pack" || v === "base" || v === "full";
const isItem = (v: string): v is Item => v === "pack" || v === "base";

/** "" → null; otherwise a whole number in [min, max], or undefined when it isn't one. */
function optionalInt(raw: string, min: number, max: number): number | null | undefined {
  if (!raw) return null;
  if (!/^\d{1,7}$/.test(raw)) return undefined;
  const n = Number(raw);
  return n >= min && n <= max ? n : undefined;
}

/** Account card → «Выдать тариф». */
export async function grantPlan(_prev: ActionState, form: FormData): Promise<ActionState> {
  const admin = await adminOrNull();
  if (!admin) return DENIED;
  const userId = field(form, "userId", 64);
  const plan = field(form, "plan", 8);
  const note = field(form, "note");
  if (!isPlan(plan)) return { status: "error", message: "Выбери тариф." };
  if (!userExists(userId)) return { status: "error", message: "Такого аккаунта нет." };

  const added = grant(userId, plan, { source: "admin", note: note || undefined });
  if (!added.length) return { status: "error", message: `${plans[plan].title} у аккаунта уже есть.` };
  logAdmin(admin, "grant", userId, { plan, added, ...(note ? { note } : {}) });
  revalidatePath(adminUserHref(userId));
  return { status: "ok", message: `Выдано: ${added.map((i) => itemLabel[i]).join(" и ")}.` };
}

/** Account card → «Забрать» beside a part it owns. */
export async function revokeItem(_prev: ActionState, form: FormData): Promise<ActionState> {
  const admin = await adminOrNull();
  if (!admin) return DENIED;
  const userId = field(form, "userId", 64);
  const item = field(form, "item", 8);
  if (!isItem(item)) return { status: "error", message: "Непонятно, что забрать." };
  if (!revoke(userId, item, { by: admin.user.id })) return { status: "error", message: `${itemLabel[item]} у аккаунта нет.` };
  logAdmin(admin, "revoke", userId, { item });
  revalidatePath(adminUserHref(userId));
  return { status: "ok", message: `${itemLabel[item]} забран.` };
}

/** «Промокоды» → «Создать». */
export async function createPromo(_prev: ActionState, form: FormData): Promise<ActionState> {
  const admin = await adminOrNull();
  if (!admin) return DENIED;
  const plan = field(form, "plan", 8);
  const maxUses = optionalInt(field(form, "maxUses", 8), 1, 100_000);
  const days = optionalInt(field(form, "days", 8), 1, 3650);
  const note = field(form, "note");
  if (!isPlan(plan)) return { status: "error", message: "Выбери тариф." };
  if (maxUses === undefined) return { status: "error", message: "Сколько раз: целое число от 1 до 100 000 или пусто (без ограничения)." };
  if (days === undefined) return { status: "error", message: "Срок: целое число дней от 1 до 3650 или пусто (бессрочно)." };

  const code = createPromoCode({ plan, maxUses, expiresAt: days ? Date.now() + days * 86_400_000 : null, note: note || undefined });
  logAdmin(admin, "promo.create", code, { plan, maxUses, days, ...(note ? { note } : {}) });
  revalidatePath(routes.admin.promo);
  // the form is on «Обзор» too: its counter and the log show the new code
  revalidatePath(routes.admin.overview);
  return { status: "ok", message: `Код на ${plans[plan].title} создан.`, code };
}

/** «Промокоды» → «Отключить». */
export async function disablePromo(_prev: ActionState, form: FormData): Promise<ActionState> {
  const admin = await adminOrNull();
  if (!admin) return DENIED;
  const code = normalizeCode(field(form, "code", 40));
  if (!disablePromoCode(code)) return { status: "error", message: "Код уже не действует." };
  logAdmin(admin, "promo.disable", code);
  revalidatePath(routes.admin.promo);
  return { status: "ok", message: "Код отключён." };
}

/** At most this many ids in one go (a pasted export of a big group). */
const MAX_IDS = 5000;

/** «Бывшие покупатели» → «Добавить»: Telegram ids separated by spaces, commas or new lines. */
export async function addBuyers(_prev: ActionState, form: FormData): Promise<ActionState> {
  const admin = await adminOrNull();
  if (!admin) return DENIED;
  const tokens = field(form, "ids", 200_000).split(/[\s,;]+/).filter(Boolean);
  const wrong = tokens.find((t) => !/^\d{1,16}$/.test(t) || !isTelegramId(Number(t)));
  if (wrong) return { status: "error", message: `«${wrong.slice(0, 24)}» — не Telegram id. Нужны только числа.` };
  const ids = [...new Set(tokens.map(Number))];
  if (!ids.length) return { status: "error", message: "Вставь хотя бы один Telegram id." };
  if (ids.length > MAX_IDS) return { status: "error", message: `За раз не больше ${MAX_IDS} id.` };

  const { added, known } = addPastBuyers(
    ids.map((id) => ({ id })),
    "admin",
  );
  logAdmin(admin, "buyers.add", null, { added, known, total: ids.length });
  revalidatePath(routes.admin.buyers);
  return { status: "ok", message: `Добавлено: ${added}${known ? `, уже были в списке: ${known}` : ""}.` };
}

/** «Бывшие покупатели» → «Убрать». A code already given stays valid. */
export async function removeBuyer(_prev: ActionState, form: FormData): Promise<ActionState> {
  const admin = await adminOrNull();
  if (!admin) return DENIED;
  const id = Number(field(form, "telegramId", 20));
  if (!isTelegramId(id) || !removePastBuyer(id)) return { status: "error", message: "Его уже нет в списке." };
  logAdmin(admin, "buyers.remove", String(id));
  revalidatePath(routes.admin.buyers);
  return { status: "ok", message: "Убран из списка." };
}
