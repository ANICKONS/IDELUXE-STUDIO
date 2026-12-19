"use client";

import { useActionState, useState } from "react";
import { ArrowDown, ArrowUp, Pencil, Plus } from "lucide-react";
import { Field, Message } from "@/features/admin/fields";
import { ConfirmButton } from "@/features/admin/forms";
import { deleteCategoryAction, moveCategoryAction, saveCategoryAction, type CategoryState } from "@/features/admin/category-actions";
import { slugify } from "@/features/admin/lesson-form";
import { Card } from "@/features/admin/ui";
import { decorSrc, type DecorName } from "@/features/decor/assets";
import { COVER_DECOR, SECTION_ICONS, tintToHex, type SectionIcon, type TutorialCategory } from "@/features/learn/categories";
import { LessonCover } from "@/features/learn/cover";
import { lessonsCount, SectionGlyph } from "@/features/learn/glyphs";
import { SectionIconTile } from "@/features/learn/sidebar";
import { cn } from "@/lib/utils";

/*
 * «Разделы» on /admin/lessons: the tutorials' sections (VFX, SFX, Motion…) — add, edit, order,
 * delete. A section's address (slug) is fixed once it's created; a section with lessons can't be
 * deleted (move or delete them first). The server checks everything (categories.server.ts).
 */

type Row = TutorialCategory & { lessons: number };

const IDLE: CategoryState = { status: "idle", message: "" };

/** Colours offered next to the picker: the first sections' tints and a few more in the site's palette. */
const SWATCHES = ["#f2cd8c", "#96a8d6", "#d6b583", "#d4948a", "#d6a0b6", "#8fb9ae", "#a8c0de", "#c9a7e8", "#e8c27a", "#9fd3a8"];

/** `startNew` — open with the «Новый раздел» form (the link from «Обзор»). */
export function CategoriesEditor({ categories, startNew = false }: { categories: Row[]; startNew?: boolean }) {
  /** The section being edited, «new» for the form of a new one. */
  const [editing, setEditing] = useState<string | null>(startNew ? "new" : null);
  const [notice, setNotice] = useState("");
  const done = (message: string) => {
    setEditing(null);
    setNotice(message);
  };
  return (
    <Card
      id="sections"
      title={`Разделы · ${categories.length}`}
      index={3}
      aside={
        editing !== "new" && (
          <button type="button" onClick={() => setEditing("new")} className="btn btn-glass btn-sm h-9">
            <Plus size={15} aria-hidden /> Новый раздел
          </button>
        )
      }
    >
      <p className="-mt-2 mb-4 text-[13px] text-dim">Порядок здесь — порядок в боковой панели туториалов. Удалить можно только пустой раздел.</p>
      {notice && (
        <p className="mb-3 text-[13px]">
          <Message state={{ status: "ok", message: notice }} />
        </p>
      )}
      {categories.length === 0 && editing !== "new" && <p className="py-6 text-center text-sm text-dim">Разделов пока нет: создай первый, чтобы добавлять разборы.</p>}
      <ul className="flex flex-col gap-2">
        {categories.map((c, i) =>
          editing === c.slug ? (
            <li key={c.slug}>
              <CategoryForm initial={c} onDone={done} onCancel={() => setEditing(null)} />
            </li>
          ) : (
            <li key={c.slug} className="flex flex-wrap items-center gap-3 rounded-2xl border border-white/6 bg-white/[0.02] px-3 py-2.5">
              <SectionIconTile category={c} active />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold text-fg">{c.title}</span>
                <span className="block truncate text-[12.5px] text-dim">
                  {c.hint || "Без подписи"} · <span className="font-mono">{c.slug}</span>
                </span>
              </span>
              <span className="text-[12.5px] whitespace-nowrap text-muted">{lessonsCount(c.lessons)}</span>
              <form action={moveCategoryAction} className="inline-flex gap-1">
                <input type="hidden" name="slug" value={c.slug} />
                <button type="submit" name="dir" value="up" disabled={i === 0} aria-label={`«${c.title}» выше`} className="btn btn-glass size-8 rounded-xl p-0 disabled:opacity-30">
                  <ArrowUp size={15} aria-hidden />
                </button>
                <button
                  type="submit"
                  name="dir"
                  value="down"
                  disabled={i === categories.length - 1}
                  aria-label={`«${c.title}» ниже`}
                  className="btn btn-glass size-8 rounded-xl p-0 disabled:opacity-30"
                >
                  <ArrowDown size={15} aria-hidden />
                </button>
              </form>
              <button
                type="button"
                onClick={() => {
                  setNotice("");
                  setEditing(c.slug);
                }}
                className="btn btn-glass btn-sm h-8 px-3.5 text-[13px]"
              >
                <Pencil size={13} aria-hidden /> Изменить
              </button>
              {c.lessons === 0 ? (
                <ConfirmButton action={deleteCategoryAction} fields={{ slug: c.slug }} label="Удалить" confirm="Удалить раздел?" />
              ) : (
                <button type="button" disabled title="Сначала перенеси разборы в другой раздел или удали их" className="btn btn-glass btn-sm h-8 px-3.5 text-[13px] opacity-40">
                  Удалить
                </button>
              )}
            </li>
          ),
        )}
      </ul>
      {editing === "new" && (
        <div className="mt-3">
          <CategoryForm onDone={done} onCancel={() => setEditing(null)} swatch={SWATCHES[categories.length % SWATCHES.length]} />
        </div>
      )}
    </Card>
  );
}

/** A section's form: a new one (no `initial`) or changes to one. */
function CategoryForm({ initial, onDone, onCancel, swatch = SWATCHES[0] }: { initial?: Row; onDone: (message: string) => void; onCancel: () => void; swatch?: string }) {
  const isNew = !initial;
  const [title, setTitle] = useState(initial?.title ?? "");
  const [slug, setSlug] = useState(initial?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(false);
  const [hint, setHint] = useState(initial?.hint ?? "");
  const [color, setColor] = useState(initial ? tintToHex(initial.tint) : swatch);
  const [decor, setDecor] = useState<DecorName>(initial?.decor ?? "sparkle");
  const [icon, setIcon] = useState<SectionIcon>(initial?.icon ?? "sparkles");
  const [state, save, saving] = useActionState(async (prev: CategoryState, data: FormData) => {
    const result = await saveCategoryAction(prev, data);
    if (result.status === "ok") onDone(result.message);
    return result;
  }, IDLE);

  const tint = color.replace("#", "").match(/../g)?.map((h) => parseInt(h, 16)).join(" ") ?? "214 181 131";
  const preview = { slug: slug || "new", title: title || "Раздел", hint, tint, decor, icon };

  return (
    <form action={save} className="flex flex-col gap-5 rounded-2xl border border-accent/25 bg-accent/[0.04] p-4 sm:p-5">
      <input type="hidden" name="isNew" value={isNew ? "1" : "0"} />
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="color" value={color} />
      <input type="hidden" name="decor" value={decor} />
      <input type="hidden" name="icon" value={icon} />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_15rem]">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Название" hint="Коротко: в боковой панели и на обложках.">
            <input
              name="title"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (isNew && !slugTouched) setSlug(slugify(e.target.value).slice(0, 30));
              }}
              maxLength={24}
              required
              autoComplete="off"
              placeholder="Например, 3D"
              className="field text-sm"
            />
          </Field>
          <Field label="Адрес" hint={isNew ? "Латиницей: /learn?s=адрес. После создания не меняется." : "Не меняется: на него ссылаются разборы."}>
            <input
              value={slug}
              onChange={(e) => {
                setSlug(e.target.value.toLowerCase());
                setSlugTouched(true);
              }}
              readOnly={!isNew}
              maxLength={30}
              spellCheck={false}
              autoComplete="off"
              placeholder="3d"
              className={cn("field font-mono text-sm", !isNew && "opacity-60")}
            />
          </Field>
          <div className="sm:col-span-2">
            <Field label="Подпись" hint="Строка под названием в боковой панели, необязательно.">
              <input name="hint" value={hint} onChange={(e) => setHint(e.target.value)} maxLength={48} autoComplete="off" placeholder="Графика и композитинг" className="field text-sm" />
            </Field>
          </div>
        </div>

        {/* What it will look like: the sidebar's tile and a drawn cover */}
        <div className="flex flex-col gap-2">
          <span className="label">Как выглядит</span>
          <div className="relative aspect-video overflow-hidden rounded-xl border border-white/8">
            <LessonCover slug={preview.slug} category={preview} />
          </div>
          <span className="flex items-center gap-2.5 rounded-xl border border-white/8 bg-white/[0.03] px-2.5 py-2">
            <SectionIconTile category={preview} active size="sm" />
            <span className="min-w-0">
              <span className="block truncate text-[13.5px] font-semibold">{preview.title}</span>
              {hint && <span className="block truncate text-[11.5px] text-dim">{hint}</span>}
            </span>
          </span>
        </div>
      </div>

      <div>
        <span className="label">Значок</span>
        <div role="radiogroup" aria-label="Значок" className="mt-2 flex flex-wrap gap-1.5">
          {(Object.keys(SECTION_ICONS) as SectionIcon[]).map((k) => (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={icon === k}
              aria-label={SECTION_ICONS[k]}
              title={SECTION_ICONS[k]}
              onClick={() => setIcon(k)}
              className={cn(
                "inline-flex size-10 items-center justify-center rounded-xl border transition-colors",
                icon === k ? "border-accent/50 bg-accent/15 text-accent-soft" : "border-white/10 bg-white/[0.03] text-fg/60 hover:text-fg",
              )}
            >
              <SectionGlyph icon={k} size={17} />
            </button>
          ))}
        </div>
      </div>

      <div>
        <span className="label">Объект на обложках</span>
        <div role="radiogroup" aria-label="Объект на обложках" className="mt-2 flex flex-wrap gap-1.5">
          {(Object.keys(COVER_DECOR) as DecorName[]).map((k) => (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={decor === k}
              aria-label={COVER_DECOR[k]}
              title={COVER_DECOR[k]}
              onClick={() => setDecor(k)}
              className={cn(
                "inline-flex size-14 items-center justify-center rounded-xl border p-1.5 transition-colors",
                decor === k ? "border-accent/50 bg-accent/15" : "border-white/10 bg-white/[0.03] hover:border-white/20",
              )}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- pre-rendered decor, sized by CSS */}
              <img src={decorSrc(k)} alt="" loading="lazy" decoding="async" className="size-full object-contain" />
            </button>
          ))}
        </div>
      </div>

      <div>
        <span className="label">Цвет</span>
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          {SWATCHES.map((s) => (
            <button
              key={s}
              type="button"
              aria-label={`Цвет ${s}`}
              aria-pressed={color.toLowerCase() === s}
              onClick={() => setColor(s)}
              className={cn("size-8 rounded-full border-2 transition", color.toLowerCase() === s ? "border-fg" : "border-transparent hover:border-white/40")}
              style={{ background: s }}
            />
          ))}
          <label className="ml-1 inline-flex h-8 cursor-pointer items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] pr-3 pl-1 text-[12.5px] text-muted">
            <input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="size-6 cursor-pointer rounded-full border-0 bg-transparent p-0" />
            Свой
          </label>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={saving} aria-busy={saving} className="btn btn-primary btn-md">
          {saving ? "Сохраняем…" : isNew ? "Создать раздел" : "Сохранить"}
        </button>
        <button type="button" onClick={onCancel} className="btn btn-glass btn-md">
          Отмена
        </button>
        {state.status === "error" && (
          <span className="text-[13px]">
            <Message state={state} />
          </span>
        )}
      </div>
    </form>
  );
}
