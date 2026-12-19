"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useState } from "react";
import { ArrowUpRight, Check, Plus, X } from "lucide-react";
import { AppTile } from "@/components/ui/app-tile";
import { adminResourceHref, resourceHref } from "@/config/routes";
import { categories, type Category } from "@/content/resource-taxonomy";
import { Chip, Field, Message, Toggle } from "@/features/admin/fields";
import { ConfirmButton } from "@/features/admin/forms";
import { deleteResourceAction, saveResourceAction, type ResourceSaveState } from "@/features/admin/resource-actions";
import { buildId, LICENSES, PROGRAM_IDS, SETUPS, type ResourceForm, type ResourceOptions } from "@/features/admin/resource-form";
import { slugify } from "@/features/admin/lesson-form";
import { Card } from "@/features/admin/ui";
import { cn } from "@/lib/utils";

/*
 * The «Ресурсы» editor (/admin/resources/new, /admin/resources/<id>): a program, a plugin or an
 * extension (single or a module), or a collection. The whole item is one state object, sent as JSON
 * in one field; the server checks every field (features/admin/resources.server.ts).
 */

const IDLE: ResourceSaveState = { status: "idle", message: "" };

type Props = {
  initial: ResourceForm;
  previousId?: string;
  options: ResourceOptions;
  /** A collection's items, to open them from its editor. */
  collectionItems?: { id: string; name: string }[];
  notice?: string;
};

const SYSTEMS = [
  { value: "win" as const, label: "Windows" },
  { value: "mac" as const, label: "macOS" },
];

const typeTitle = (f: ResourceForm) => (f.type === "program" ? "Программа" : f.type === "collection" ? "Коллекция" : f.kind === "plugin" ? "Плагин" : "Расширение");

export function ResourceEditor({ initial, previousId, options, collectionItems, notice }: Props) {
  const router = useRouter();
  const [form, setForm] = useState<ResourceForm>(initial);
  const [saved, setSaved] = useState(() => JSON.stringify(initial));
  const [idTouched, setIdTouched] = useState(Boolean(previousId));
  const [state, save, saving] = useActionState(async (prev: ResourceSaveState, data: FormData) => {
    const result = await saveResourceAction(prev, data);
    if (result.status === "ok") {
      const sent = JSON.parse(String(data.get("payload"))) as ResourceForm;
      setSaved(JSON.stringify({ ...sent, id: result.id ?? sent.id }));
      if (result.id && result.id !== previousId) router.replace(`${adminResourceHref(result.id)}?saved=${previousId ? "moved" : "created"}`);
    }
    return result;
  }, IDLE);
  const set = <K extends keyof ResourceForm>(key: K, value: ResourceForm[K]) => setForm((f) => ({ ...f, [key]: value }));
  const dirty = JSON.stringify(form) !== saved;
  const isProgram = form.type === "program";
  const isCollection = form.type === "collection";
  const isAddon = form.type === "addon";

  const onName = (name: string) =>
    setForm((f) => ({
      ...f,
      name,
      ...(idTouched ? {} : { id: slugify(name) }),
    }));

  const program = PROGRAM_IDS.find((p) => p.value === form.programId) ?? PROGRAM_IDS[0];
  const tint = categories[(form.category in categories ? form.category : "effects") as Category].tint;

  return (
    <>
      <form action={save} className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_23rem]">
        <input type="hidden" name="payload" value={JSON.stringify(form)} />
        {previousId && <input type="hidden" name="previousId" value={previousId} />}

        <div className="flex min-w-0 flex-col gap-5">
          <Card title={typeTitle(form)} index={3}>
            <div className="flex flex-col gap-4">
              <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
                <Field label="Название">
                  <input value={form.name} onChange={(e) => onName(e.target.value)} maxLength={80} className="field" placeholder={isProgram ? "After Effects" : "Deep Glow"} />
                </Field>
                <Field label="Разработчик">
                  <input value={form.vendor} onChange={(e) => set("vendor", e.target.value)} maxLength={80} className="field" placeholder="Plugin Everything" />
                </Field>
              </div>
              <Field
                label="Id"
                hint={previousId && form.id !== previousId ? "Ссылки вида ?r=старый-id перестанут открываться; уроки, где он в «Что понадобится», переключатся сами." : `ideluxe.pro${resourceHref(form.id || "…")}`}
                warn={Boolean(previousId && form.id !== previousId)}
              >
                <input
                  value={form.id}
                  onChange={(e) => {
                    setIdTouched(true);
                    set("id", e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-").slice(0, 60));
                  }}
                  spellCheck={false}
                  className="field font-mono text-sm"
                  placeholder="deep-glow"
                />
              </Field>
              <Field label={isProgram ? "Строка под названием" : "Строка на карточке и под названием"} hint={`${form.summary.length}/160`}>
                <input value={form.summary} onChange={(e) => set("summary", e.target.value)} maxLength={160} className="field" />
              </Field>
              <Field label="Описание">
                <textarea value={form.about} onChange={(e) => set("about", e.target.value)} rows={5} maxLength={4000} className="field h-auto resize-y py-3 text-[15px] leading-relaxed" />
              </Field>
            </div>
          </Card>

          {!isCollection && <Builds form={form} setForm={setForm} storage={options.storage} />}
          {isAddon && <Contents form={form} setForm={setForm} />}
          {isCollection && (
            <Card title="Что внутри коллекции" index={5}>
              {collectionItems?.length ? (
                <ul className="flex flex-wrap gap-2">
                  {collectionItems.map((c) => (
                    <li key={c.id}>
                      <Link href={adminResourceHref(c.id)} className="btn btn-glass btn-sm">
                        {c.name} <ArrowUpRight size={14} aria-hidden />
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-dim">Пока пусто. Позиции добавляются в коллекцию из списка «Ресурсов» или выбором коллекции в их редакторе.</p>
              )}
            </Card>
          )}
        </div>

        <div className="flex min-w-0 flex-col gap-5">
          <Card index={3}>
            <div className="flex flex-col gap-4">
              <div className="flex items-center gap-3">
                {isProgram ? <AppTile code={program.code} size={48} /> : <AppTile mark={form.mark || "?"} tint={tint} size={48} />}
                <div className="min-w-0">
                  <p className="truncate font-semibold">{form.name || "Без названия"}</p>
                  <p className="truncate text-[12.5px] text-dim">{form.vendor || typeTitle(form)}</p>
                </div>
              </div>
              {isAddon && <Toggle checked={form.free} onChange={(v) => set("free", v)} label="Бесплатно с аккаунтом" hint={form.free ? "Открыт в бесплатном режиме" : "Открывается в IDX BASE"} />}
              <div className="flex flex-wrap items-center gap-3 border-t border-white/8 pt-4">
                <button type="submit" disabled={saving} aria-busy={saving} className="btn btn-primary btn-md">
                  {saving ? "Сохраняем…" : previousId ? "Сохранить" : "Создать"}
                </button>
                {previousId && (
                  <Link href={resourceHref(previousId)} target="_blank" className="inline-flex items-center gap-1 text-[13px] font-semibold text-accent-soft hover:text-fg">
                    Открыть на сайте <ArrowUpRight size={14} aria-hidden />
                  </Link>
                )}
              </div>
              <div aria-live="polite" className="min-h-5 text-[13px] leading-relaxed">
                {saving ? null : state.status === "error" || (state.status === "ok" && !dirty) ? (
                  <Message state={state} />
                ) : dirty && previousId ? (
                  <span className="text-dim">Есть несохранённые изменения</span>
                ) : notice && !dirty ? (
                  <Message state={{ status: "ok", message: notice }} />
                ) : null}
              </div>
            </div>
          </Card>

          <Card title={isProgram ? "Программа" : "Вид и категория"} index={4}>
            <div className="flex flex-col gap-4">
              {isProgram ? (
                <>
                  <Pick label="Какая" options={PROGRAM_IDS.map((p) => ({ value: p.value, label: p.label }))} value={form.programId} onChange={(v) => setForm((f) => ({ ...f, programId: v, code: PROGRAM_IDS.find((p) => p.value === v)?.code ?? f.code }))} />
                  <Field label="Для чего (на карточке)">
                    <input value={form.role} onChange={(e) => set("role", e.target.value)} maxLength={60} className="field" placeholder="Моушн и эффекты" />
                  </Field>
                </>
              ) : (
                <>
                  <Pick label="Раздел" options={[{ value: "plugin", label: "Плагин" }, { value: "extension", label: "Расширение" }]} value={form.kind} onChange={(v) => set("kind", v as ResourceForm["kind"])} />
                  <div className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-3">
                    <Field label="Монограмма">
                      <input value={form.mark} onChange={(e) => set("mark", e.target.value.slice(0, 3))} maxLength={3} className="field text-center font-semibold" placeholder="DG" />
                    </Field>
                    <Field label="Категория">
                      <select value={form.category} onChange={(e) => set("category", e.target.value)} className="field [color-scheme:dark]">
                        {options.categories.map((c) => (
                          <option key={c.value} value={c.value}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                    </Field>
                  </div>
                </>
              )}
              {isAddon && (
                <Field label="Коллекция" hint="Позиция внутри коллекции открывается из её карточки.">
                  <select value={form.parent} onChange={(e) => set("parent", e.target.value)} className="field [color-scheme:dark]">
                    <option value="">Нет, отдельная позиция</option>
                    {options.collections
                      .filter((c) => c.kind === form.kind)
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                  </select>
                </Field>
              )}
            </div>
          </Card>

          {!isCollection && (
            <Card title="Где работает" index={5}>
              <div className="flex flex-col gap-4">
                <Multi label="Системы" options={SYSTEMS} values={form.os} onChange={(os) => set("os", os as ResourceForm["os"])} />
                {isAddon && <Multi label="Программы" options={PROGRAM_IDS.map((p) => ({ value: p.value, label: p.label }))} values={form.hosts} onChange={(hosts) => set("hosts", hosts)} />}
                <Field label="Доступ у разработчика">
                  <select value={form.license} onChange={(e) => set("license", e.target.value)} className="field [color-scheme:dark]">
                    {LICENSES.map((l) => (
                      <option key={l.value} value={l.value}>
                        {l.label}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Сайт разработчика" hint="Без своей ссылки кнопка ведёт сюда.">
                  <input value={form.site} onChange={(e) => set("site", e.target.value)} spellCheck={false} className="field text-sm" placeholder="https://…" />
                </Field>
                {isAddon && (
                  <Field label="Установка" hint="Шаги «Как установить» собираются по этому шаблону.">
                    <select value={form.setup} onChange={(e) => set("setup", e.target.value)} className="field [color-scheme:dark]">
                      {SETUPS.map((s) => (
                        <option key={s.value} value={s.value}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                  </Field>
                )}
              </div>
            </Card>
          )}
        </div>
      </form>
      {/* Its own form: forms can't nest */}
      {previousId && (
        <div className="flex justify-end px-2">
          <ConfirmButton action={deleteResourceAction} fields={{ id: previousId }} label={isCollection ? "Удалить коллекцию со всем внутри" : "Удалить"} confirm="Удалить навсегда?" />
        </div>
      )}
    </>
  );
}

type Part = { form: ResourceForm; setForm: React.Dispatch<React.SetStateAction<ResourceForm>> };

/** A build's id follows its label while it was made from it; "main" and an id of its own stay. */
const nextBuildId = (b: ResourceForm["builds"][number], label: string) => (b.id === "main" ? "main" : !b.id || b.id === buildId(b.label) ? buildId(label) : b.id);

function Pick({ label, options, value, onChange }: { label: string; options: { value: string; label: string }[]; value: string; onChange: (v: string) => void }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="label">{label}</span>
      <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label={label}>
        {options.map((o) => (
          <Chip key={o.value} role="radio" on={value === o.value} onClick={() => onChange(o.value)}>
            {o.label}
          </Chip>
        ))}
      </div>
    </div>
  );
}

function Multi({ label, options, values, onChange }: { label: string; options: { value: string; label: string }[]; values: string[]; onChange: (v: string[]) => void }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="label">{label}</span>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label={label}>
        {options.map((o) => {
          const on = values.includes(o.value);
          return (
            <Chip key={o.value} on={on} onClick={() => onChange(on ? values.filter((v) => v !== o.value) : [...values, o.value])}>
              {on && <Check size={13} aria-hidden />}
              {o.label}
            </Chip>
          );
        })}
      </div>
    </div>
  );
}

/** A program's versions or an add-on's links (one row "main"), with more variants on demand. */
function Builds({ form, setForm, storage }: Part & { storage: boolean }) {
  const isProgram = form.type === "program";
  const single = !isProgram && form.builds.length === 1 && form.builds[0].id === "main";
  const update = (i: number, patch: Partial<ResourceForm["builds"][number]>) => setForm((f) => ({ ...f, builds: f.builds.map((b, j) => (j === i ? { ...b, ...patch } : b)) }));
  const hint = `Ссылка https://… (Яндекс Диск, Google Drive, сайт разработчика) или файл хранилища s3://бакет/путь/файл.zip${storage ? "" : " — когда подключим хранилище"}.`;
  const links = (b: ResourceForm["builds"][number], i: number) => (
    <div className="grid gap-2 sm:grid-cols-2">
      {(["win", "mac"] as const).map((os) => (
        <input
          key={os}
          value={b[os]}
          onChange={(e) => update(i, { [os]: e.target.value })}
          disabled={!form.os.includes(os)}
          aria-label={`${b.label || form.name || "Версия"}: ссылка для ${os === "win" ? "Windows" : "macOS"}`}
          spellCheck={false}
          className="field h-11 text-sm disabled:opacity-40"
          placeholder={os === "win" ? "Windows: https://… или s3://…" : "macOS: https://… или s3://…"}
        />
      ))}
    </div>
  );

  return (
    <Card title={isProgram ? "Версии и ссылки" : "Скачивание"} index={4} aside={<span className="max-w-md text-right text-[12.5px] leading-snug text-dim">{hint}</span>}>
      {single ? (
        links(form.builds[0], 0)
      ) : (
        <ul className="flex flex-col gap-4">
          {form.builds.map((b, i) => (
            <li key={i} className="flex flex-col gap-2 rounded-2xl border border-white/8 bg-white/[0.02] p-3">
              <div className="grid grid-cols-[minmax(0,1fr)_7rem_2.75rem] gap-2">
                <input
                  value={b.label}
                  onChange={(e) => update(i, { label: e.target.value, id: nextBuildId(b, e.target.value) })}
                  aria-label={`Версия ${i + 1}: название`}
                  maxLength={40}
                  className="field h-11 text-sm"
                  placeholder={isProgram ? "2026" : "Deep Glow 2"}
                />
                <input value={b.hint} onChange={(e) => update(i, { hint: e.target.value })} aria-label={`Версия ${i + 1}: подпись`} maxLength={20} className="field h-11 font-mono text-sm" placeholder={isProgram ? "v26" : "v2.1"} />
                <button
                  type="button"
                  disabled={form.builds.length === 1}
                  onClick={() => setForm((f) => ({ ...f, builds: f.builds.filter((_, j) => j !== i) }))}
                  aria-label={`Убрать версию ${i + 1}`}
                  className="btn btn-glass size-11 rounded-2xl p-0 disabled:opacity-30"
                >
                  <X size={16} aria-hidden />
                </button>
              </div>
              {links(b, i)}
            </li>
          ))}
        </ul>
      )}
      <button
        type="button"
        onClick={() =>
          setForm((f) => ({
            ...f,
            builds: [...f.builds.map((b) => (b.id === "main" && !b.label ? { ...b, label: f.name } : b)), { id: "", label: "", hint: "", win: "", mac: "" }],
          }))
        }
        className="btn btn-glass btn-sm mt-3"
      >
        <Plus size={15} aria-hidden /> {isProgram ? "Версия" : "Ещё вариант (например Deep Glow 2)"}
      </button>
    </Card>
  );
}

/** A module's contents: what IDELUXE put into the one download. */
function Contents({ form, setForm }: Part) {
  const update = (i: number, patch: Partial<ResourceForm["contents"][number]>) => setForm((f) => ({ ...f, contents: f.contents.map((c, j) => (j === i ? { ...c, ...patch } : c)) }));
  return (
    <Card title="Что внутри модуля" index={5} aside={<span className="text-[12.5px] text-dim">Пусто — обычная позиция, не модуль.</span>}>
      {form.contents.length > 0 && (
        <ul className="flex flex-col gap-2">
          {form.contents.map((c, i) => (
            <li key={i} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_2.75rem] gap-2">
              <input value={c.name} onChange={(e) => update(i, { name: e.target.value })} aria-label={`Позиция ${i + 1}: название`} maxLength={80} className="field h-11 text-sm" placeholder="Trapcode" />
              <input value={c.note} onChange={(e) => update(i, { note: e.target.value })} aria-label={`Позиция ${i + 1}: пояснение`} maxLength={80} className="field h-11 text-sm" placeholder="частицы и свет" />
              <button type="button" onClick={() => setForm((f) => ({ ...f, contents: f.contents.filter((_, j) => j !== i) }))} aria-label={`Убрать позицию ${i + 1}`} className="btn btn-glass size-11 rounded-2xl p-0">
                <X size={16} aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
      <button type="button" onClick={() => setForm((f) => ({ ...f, contents: [...f.contents, { name: "", note: "" }] }))} className={cn("btn btn-glass btn-sm", form.contents.length > 0 && "mt-3")}>
        <Plus size={15} aria-hidden /> Позиция
      </button>
    </Card>
  );
}
