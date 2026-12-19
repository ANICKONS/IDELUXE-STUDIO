"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useMemo, useState, useTransition } from "react";
import { ArrowUpRight, Check, Download, Plus, Search, X } from "lucide-react";
import { adminLessonHref, lessonHref } from "@/config/routes";
import { Chip, Field, Message, Toggle } from "@/features/admin/fields";
import { ConfirmButton } from "@/features/admin/forms";
import { deleteLesson, lookupKinescope, saveLesson, type LessonSaveState } from "@/features/admin/lesson-actions";
import { parseClock, slugify, type LessonForm, type LessonOptions } from "@/features/admin/lesson-form";
import { Card } from "@/features/admin/ui";
import { LessonCover } from "@/features/learn";
import { findCategory } from "@/features/learn/categories";
import { cn } from "@/lib/utils";

/*
 * The lesson editor (/admin/lessons/new, /admin/lessons/<slug>). The whole lesson is one state
 * object, sent as JSON in one field; the server checks every field (features/admin/lessons.server.ts).
 * With a Kinescope link the length and the poster come from the video: by the button, and on save
 * if they're left empty.
 */

const IDLE: LessonSaveState = { status: "idle", message: "" };

type Props = {
  initial: LessonForm;
  /** The lesson's stored address; absent for a new lesson. */
  previousSlug?: string;
  options: LessonOptions;
  /** KINESCOPE_API_TOKEN is set on the server. */
  kinescopeApi: boolean;
  /** Said once on arrival, after the lesson was created or moved to a new address here. */
  notice?: string;
};

export function LessonEditor({ initial, previousSlug, options, kinescopeApi, notice }: Props) {
  const router = useRouter();
  const [form, setForm] = useState<LessonForm>(initial);
  const [saved, setSaved] = useState(() => JSON.stringify(initial));
  const [slugTouched, setSlugTouched] = useState(Boolean(previousSlug));
  // After a save: what the server filled in from Kinescope goes into the form, and a new lesson (or a
  // new address) moves to its editor's own URL
  const [state, save, saving] = useActionState(async (prev: LessonSaveState, data: FormData) => {
    const result = await saveLesson(prev, data);
    const filled = result.filled ?? {};
    const patch: Partial<LessonForm> = { ...(filled.poster ? { poster: filled.poster } : {}), ...(filled.duration ? { duration: filled.duration } : {}) };
    if (result.status === "ok") {
      const sent = JSON.parse(String(data.get("payload"))) as LessonForm;
      Object.assign(patch, { slug: result.slug ?? sent.slug });
      setSaved(JSON.stringify({ ...sent, ...patch }));
      // The editor at the new URL is a fresh one: the query tells it what to say
      if (result.slug && result.slug !== previousSlug) router.replace(`${adminLessonHref(result.slug)}?saved=${previousSlug ? "moved" : "created"}`);
    }
    if (Object.keys(patch).length) setForm((f) => ({ ...f, ...patch }));
    return result;
  }, IDLE);
  const set = <K extends keyof LessonForm>(key: K, value: LessonForm[K]) => setForm((f) => ({ ...f, [key]: value }));
  const dirty = JSON.stringify(form) !== saved;

  const onTitle = (title: string) => setForm((f) => ({ ...f, title, ...(slugTouched ? {} : { slug: slugify(title) }) }));

  return (
    <>
      <form action={save} className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_23rem]">
        <input type="hidden" name="payload" value={JSON.stringify(form)} />
        {previousSlug && <input type="hidden" name="previousSlug" value={previousSlug} />}

        <div className="flex min-w-0 flex-col gap-5">
          <Card title="Урок" index={3}>
            <div className="flex flex-col gap-4">
              <Field label="Название">
                <input value={form.title} onChange={(e) => onTitle(e.target.value)} maxLength={120} required className="field" placeholder="Мягкое свечение с Deep Glow" />
              </Field>
              <Field
                label="Адрес"
                hint={
                  previousSlug && form.slug !== previousSlug
                    ? "Адрес изменится: прогресс зрителей переедет, но старые ссылки на урок перестанут открываться."
                    : `ideluxe.pro${lessonHref(form.slug || "…")}`
                }
                warn={Boolean(previousSlug && form.slug !== previousSlug)}
              >
                <input
                  value={form.slug}
                  onChange={(e) => {
                    setSlugTouched(true);
                    set("slug", e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-").slice(0, 60));
                  }}
                  maxLength={60}
                  spellCheck={false}
                  className="field font-mono text-sm"
                  placeholder="deep-glow"
                />
              </Field>
              <Field label="Строка на карточке" hint={`${form.summary.length}/160`}>
                <input value={form.summary} onChange={(e) => set("summary", e.target.value)} maxLength={160} className="field" placeholder="Неоновый текст и световые акценты без пересвета" />
              </Field>
              <Field label="О разборе" hint="Абзацы — через пустую строку.">
                <textarea
                  value={form.about}
                  onChange={(e) => set("about", e.target.value)}
                  rows={7}
                  maxLength={6000}
                  className="field h-auto resize-y py-3 text-[15px] leading-relaxed"
                />
              </Field>
            </div>
          </Card>

          <Chapters form={form} setForm={setForm} />
          <Files form={form} setForm={setForm} />
        </div>

        <div className="flex min-w-0 flex-col gap-5">
          <Card index={3}>
            <div className="flex flex-col gap-4">
              <Toggle checked={!form.draft} onChange={(v) => set("draft", !v)} label="Опубликован" hint={form.draft ? "Черновик: видят только админы" : "Виден в каталоге"} />
              <Toggle checked={form.intro} onChange={(v) => set("intro", v)} label="Вводный" hint="Открыт с бесплатным аккаунтом" />
              <div className="flex flex-wrap items-center gap-3 border-t border-white/8 pt-4">
                <button type="submit" disabled={saving} aria-busy={saving} className="btn btn-primary btn-md">
                  {saving ? "Сохраняем…" : previousSlug ? "Сохранить" : "Создать урок"}
                </button>
                {previousSlug && (
                  <Link href={lessonHref(previousSlug)} target="_blank" className="inline-flex items-center gap-1 text-[13px] font-semibold text-accent-soft hover:text-fg">
                    Открыть урок <ArrowUpRight size={14} aria-hidden />
                  </Link>
                )}
              </div>
              <div aria-live="polite" className="min-h-5 text-[13px] leading-relaxed">
                {saving ? null : state.status === "error" || (state.status === "ok" && !dirty) ? (
                  <Message state={state} />
                ) : dirty && previousSlug ? (
                  <span className="text-dim">Есть несохранённые изменения</span>
                ) : notice && !dirty ? (
                  <Message state={{ status: "ok", message: notice }} />
                ) : null}
              </div>
            </div>
          </Card>

          <Card title="Раздел и программы" index={4}>
            <div className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <span className="label">Раздел</span>
                <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Раздел">
                  {options.sections.map((s) => (
                    <Chip key={s.slug} role="radio" on={form.section === s.slug} onClick={() => set("section", s.slug)}>
                      {s.title}
                    </Chip>
                  ))}
                </div>
              </div>
              <div className="flex flex-col gap-1.5">
                <span className="label">Программы</span>
                <div className="flex flex-wrap gap-1.5" role="group" aria-label="Программы">
                  {options.programs.map((p) => {
                    const on = form.programs.includes(p.id);
                    return (
                      <Chip key={p.id} on={on} onClick={() => set("programs", on ? form.programs.filter((x) => x !== p.id) : [...form.programs, p.id])}>
                        {on && <Check size={13} aria-hidden />}
                        {p.name}
                      </Chip>
                    );
                  })}
                </div>
              </div>
              <Field label="Дата публикации" hint="От неё считается «Новое» (21 день) и порядок «Новые».">
                <input type="date" value={form.published} onChange={(e) => set("published", e.target.value)} className="field [color-scheme:dark]" />
              </Field>
            </div>
          </Card>

          <Video form={form} setForm={setForm} kinescopeApi={kinescopeApi} previousSlug={previousSlug} sections={options.sections} />
          <Resources form={form} setForm={setForm} options={options} />
        </div>
      </form>
      {/* Its own form: forms can't nest */}
      {previousSlug && (
        <div className="flex justify-end px-2">
          <ConfirmButton action={deleteLesson} fields={{ slug: previousSlug }} label="Удалить урок" confirm="Удалить навсегда?" />
        </div>
      )}
    </>
  );
}

type Part = { form: LessonForm; setForm: React.Dispatch<React.SetStateAction<LessonForm>> };

function Video({
  form,
  setForm,
  kinescopeApi,
  previousSlug,
  sections,
}: Part & { kinescopeApi: boolean; previousSlug?: string; sections: LessonOptions["sections"] }) {
  const [pending, start] = useTransition();
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const pull = () =>
    start(async () => {
      const r = await lookupKinescope(form.kinescope);
      if (!r.ok) return setNote({ ok: false, text: r.message });
      setForm((f) => ({ ...f, ...(r.duration ? { duration: r.duration } : {}), ...(r.poster ? { poster: r.poster } : {}), ...(!f.title && r.title ? { title: r.title } : {}) }));
      const taken = r.usedBy && r.usedBy !== previousSlug ? ` Это видео уже у урока ${r.usedBy}.` : "";
      setNote({
        ok: !taken,
        text: r.processing ? `Видео ещё обрабатывается: длительность и обложка могут появиться позже.${taken}` : `Подтянуто: ${r.duration || "без длительности"}${r.poster ? ", обложка" : ""}.${taken}`,
      });
    });

  return (
    <Card title="Видео и обложка" index={5}>
      <div className="flex flex-col gap-4">
        <Field label="Видео в Kinescope" hint={kinescopeApi ? "Ссылка из «Поделиться» или id. Без видео урок играет демо-ролик." : "Без KINESCOPE_API_TOKEN длительность и обложку впиши сам."}>
          <div className="flex gap-2">
            <input
              value={form.kinescope}
              onChange={(e) => setForm((f) => ({ ...f, kinescope: e.target.value }))}
              spellCheck={false}
              className="field min-w-0 flex-1 text-sm"
              placeholder="https://kinescope.io/…"
            />
            <button
              type="button"
              onClick={pull}
              disabled={!kinescopeApi || !form.kinescope.trim() || pending}
              title="Подтянуть длительность и обложку из Kinescope"
              aria-label="Подтянуть из Kinescope"
              className="btn btn-glass size-12 shrink-0 rounded-2xl p-0"
            >
              <Download size={17} aria-hidden className={cn(pending && "animate-pulse")} />
            </button>
          </div>
        </Field>
        {note && <p className={cn("-mt-2 text-[12.5px] leading-snug", note.ok ? "text-teal" : "text-rose")}>{note.text}</p>}
        <Field label="Длительность" hint="мм:сс или ч:мм:сс">
          <input
            value={form.duration}
            onChange={(e) => setForm((f) => ({ ...f, duration: e.target.value }))}
            inputMode="numeric"
            className={cn("field font-mono text-sm", form.duration && parseClock(form.duration) === null && "border-rose/50")}
            placeholder="12:30"
          />
        </Field>
        <Field label="Обложка" hint="Пусто — из Kinescope при сохранении, без видео — нарисованная.">
          <input
            value={form.poster}
            onChange={(e) => setForm((f) => ({ ...f, poster: e.target.value }))}
            spellCheck={false}
            className="field text-sm"
            placeholder="https://kinescopecdn.net/…"
          />
        </Field>
        <div className="relative aspect-video overflow-hidden rounded-2xl border border-white/8">
          <LessonCover slug={form.slug || "new"} category={findCategory(sections, form.section)} poster={form.poster || undefined} />
        </div>
      </div>
    </Card>
  );
}

function Chapters({ form, setForm }: Part) {
  const update = (i: number, patch: Partial<LessonForm["chapters"][number]>) =>
    setForm((f) => ({ ...f, chapters: f.chapters.map((c, j) => (j === i ? { ...c, ...patch } : c)) }));
  const total = parseClock(form.duration);
  return (
    <Card
      title="Главы"
      index={4}
      aside={<span className="text-[12.5px] text-dim">Первая — с 0:00. Порядок по времени выставится сам.</span>}
    >
      <ul className="flex flex-col gap-2">
        {form.chapters.map((c, i) => {
          const at = parseClock(c.at);
          const bad = c.at !== "" && (at === null || (total !== null && at >= total));
          return (
            <li key={i} className="grid grid-cols-[6.5rem_minmax(0,1fr)_2.75rem] gap-2">
              <input
                value={c.at}
                onChange={(e) => update(i, { at: e.target.value })}
                aria-label={`Глава ${i + 1}: время`}
                inputMode="numeric"
                className={cn("field h-11 font-mono text-sm", bad && "border-rose/50")}
                placeholder="0:00"
              />
              <input value={c.title} onChange={(e) => update(i, { title: e.target.value })} aria-label={`Глава ${i + 1}: название`} maxLength={120} className="field h-11 text-sm" placeholder="Что делаем" />
              <button
                type="button"
                onClick={() => setForm((f) => ({ ...f, chapters: f.chapters.filter((_, j) => j !== i) }))}
                aria-label={`Убрать главу ${i + 1}`}
                className="btn btn-glass size-11 rounded-2xl p-0"
              >
                <X size={16} aria-hidden />
              </button>
            </li>
          );
        })}
      </ul>
      <button
        type="button"
        onClick={() => setForm((f) => ({ ...f, chapters: [...f.chapters, { at: f.chapters.length ? "" : "0:00", title: "" }] }))}
        className="btn btn-glass btn-sm mt-3"
      >
        <Plus size={15} aria-hidden /> Глава
      </button>
    </Card>
  );
}

function Files({ form, setForm }: Part) {
  const update = (i: number, patch: Partial<LessonForm["files"][number]>) =>
    setForm((f) => ({ ...f, files: f.files.map((x, j) => (j === i ? { ...x, ...patch } : x)) }));
  return (
    <Card title="Файлы урока" index={5} aside={<span className="text-[12.5px] text-dim">Проект, пресеты, футажи. Видны только тем, кому открыт урок.</span>}>
      {form.files.length > 0 && (
        <ul className="flex flex-col gap-2">
          {form.files.map((file, i) => (
            <li key={i} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_6.5rem_2.75rem] gap-2">
              <input value={file.label} onChange={(e) => update(i, { label: e.target.value })} aria-label={`Файл ${i + 1}: название`} maxLength={100} className="field h-11 text-sm" placeholder="Проект After Effects" />
              <input value={file.href} onChange={(e) => update(i, { href: e.target.value })} aria-label={`Файл ${i + 1}: ссылка`} spellCheck={false} className="field h-11 text-sm" placeholder="https://…" />
              <input value={file.size} onChange={(e) => update(i, { size: e.target.value })} aria-label={`Файл ${i + 1}: размер`} maxLength={20} className="field h-11 text-sm" placeholder="120 МБ" />
              <button
                type="button"
                onClick={() => setForm((f) => ({ ...f, files: f.files.filter((_, j) => j !== i) }))}
                aria-label={`Убрать файл ${i + 1}`}
                className="btn btn-glass size-11 rounded-2xl p-0"
              >
                <X size={16} aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
      <button type="button" onClick={() => setForm((f) => ({ ...f, files: [...f.files, { label: "", href: "", size: "" }] }))} className={cn("btn btn-glass btn-sm", form.files.length > 0 && "mt-3")}>
        <Plus size={15} aria-hidden /> Файл
      </button>
    </Card>
  );
}

function Resources({ form, setForm, options }: Part & { options: LessonOptions }) {
  const [query, setQuery] = useState("");
  const byId = useMemo(() => new Map(options.resources.map((r) => [r.id, r])), [options.resources]);
  const q = query.trim().toLowerCase();
  const found = q ? options.resources.filter((r) => !form.resources.includes(r.id) && `${r.name} ${r.hint}`.toLowerCase().includes(q)).slice(0, 8) : [];
  return (
    <Card title="Что понадобится" index={6}>
      {form.resources.length > 0 && (
        <ul className="mb-3 flex flex-wrap gap-1.5">
          {form.resources.map((id) => (
            <li key={id}>
              <button
                type="button"
                onClick={() => setForm((f) => ({ ...f, resources: f.resources.filter((x) => x !== id) }))}
                className="inline-flex h-8 items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.05] pr-2 pl-3 text-[12.5px] font-semibold text-fg/85 transition hover:border-rose/40 hover:text-rose"
                aria-label={`Убрать ${byId.get(id)?.name ?? id}`}
              >
                {byId.get(id)?.name ?? id}
                <X size={13} aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="relative">
        <Search size={16} aria-hidden className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-dim" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              if (found[0]) {
                setForm((f) => ({ ...f, resources: [...f.resources, found[0].id] }));
                setQuery("");
              }
            }
          }}
          aria-label="Найти программу или плагин"
          className="field h-11 pl-10 text-sm"
          placeholder="Программа или плагин"
        />
      </div>
      {found.length > 0 && (
        <ul className="mt-2 overflow-hidden rounded-2xl border border-white/8 bg-ink-950/60">
          {found.map((r) => (
            <li key={r.id}>
              <button
                type="button"
                onClick={() => {
                  setForm((f) => ({ ...f, resources: [...f.resources, r.id] }));
                  setQuery("");
                }}
                className="flex w-full items-baseline justify-between gap-3 px-4 py-2.5 text-left text-sm transition-colors hover:bg-white/[0.05]"
              >
                <span className="truncate font-semibold">{r.name}</span>
                <span className="shrink-0 text-[12px] text-dim">{r.hint}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {q && !found.length && <p className="mt-2 text-[12.5px] text-dim">Ничего не нашлось.</p>}
    </Card>
  );
}
