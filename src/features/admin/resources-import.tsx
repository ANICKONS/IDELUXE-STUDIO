"use client";

import { useActionState, useRef, useState } from "react";
import { Check, Download, FileUp, TriangleAlert } from "lucide-react";
import { importResourcesAction, type ImportState } from "@/features/admin/resource-actions";
import { Card } from "@/features/admin/ui";
import { cn } from "@/lib/utils";

/**
 * /admin/resources/import: download the catalog as a table, fill it in (Google Sheets, Excel),
 * bring it back. «Проверить» shows what would change and every mistake by row; «Применить» saves,
 * only when there are no mistakes.
 */

const IDLE: ImportState = { status: "idle", message: "" };

export function ResourcesImport({ exportHref, columns }: { exportHref: string; columns: { name: string; hint: string }[] }) {
  const [state, run, pending] = useActionState(importResourcesAction, IDLE);
  const [csv, setCsv] = useState("");
  const [checkedText, setCheckedText] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const canApply = state.status === "checked" && checkedText === csv;

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_23rem]">
      <Card title="Таблица" index={3}>
        <form
          action={(data) => {
            if (data.get("mode") === "check") setCheckedText(csv);
            run(data);
          }}
          className="flex flex-col gap-4"
        >
          <div className="flex flex-wrap items-center gap-3">
            <a href={exportHref} className="btn btn-glass btn-sm">
              <Download size={15} aria-hidden /> Скачать текущий каталог
            </a>
            <button type="button" onClick={() => fileRef.current?.click()} className="btn btn-glass btn-sm">
              <FileUp size={15} aria-hidden /> Выбрать файл .csv
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".csv,text/csv,text/plain"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void file.text().then(setCsv);
                e.target.value = "";
              }}
            />
          </div>
          <textarea
            name="csv"
            value={csv}
            onChange={(e) => setCsv(e.target.value)}
            rows={14}
            spellCheck={false}
            placeholder={"type;id;name;win;mac\nplugin;deep-glow;Deep Glow;https://…;https://…"}
            className="field h-auto resize-y py-3 font-mono text-[12.5px] leading-relaxed whitespace-pre"
          />
          <div className="flex flex-wrap items-center gap-3">
            <button type="submit" name="mode" value="check" disabled={pending || !csv.trim()} className="btn btn-glass btn-md">
              {pending ? "…" : "Проверить"}
            </button>
            <button type="submit" name="mode" value="apply" disabled={pending || !canApply} className="btn btn-primary btn-md" title={canApply ? undefined : "Сначала проверь таблицу"}>
              Применить
            </button>
          </div>
        </form>

        {state.status !== "idle" && !pending && <Result state={state} />}
      </Card>

      <Card title="Столбцы" index={4}>
        <p className="mb-4 text-[13px] leading-relaxed text-muted">
          Строка — одна версия позиции. У позиции с одним набором ссылок build пустой. Известный id обновляется: пустые ячейки ничего не меняют. Новый id создаётся. Разделитель «;», «,» или
          табуляция.
        </p>
        <dl className="space-y-2.5 text-[12.5px] leading-snug">
          {columns.map((c) => (
            <div key={c.name}>
              <dt className="font-mono text-fg/90">{c.name}</dt>
              <dd className="text-dim">{c.hint}</dd>
            </div>
          ))}
        </dl>
      </Card>
    </div>
  );
}

function Result({ state }: { state: ImportState }) {
  const ok = state.status === "checked" || state.status === "done";
  return (
    <div className="mt-5 flex animate-fade-up flex-col gap-4 border-t border-white/8 pt-5">
      <p className={cn("flex items-start gap-2 text-sm", ok ? "text-teal" : "text-rose")}>
        {ok ? <Check size={16} className="mt-0.5 shrink-0" aria-hidden /> : <TriangleAlert size={16} className="mt-0.5 shrink-0" aria-hidden />}
        {state.message}
      </p>
      {!!state.errors?.length && (
        <ul className="space-y-1.5 text-[13px]">
          {state.errors.map((e, i) => (
            <li key={i} className="text-rose/90">
              {e.rows.length ? <span className="font-mono text-dim">стр. {e.rows.join(", ")} · </span> : null}
              {e.id && <span className="font-mono">{e.id}: </span>}
              {e.message}
            </li>
          ))}
        </ul>
      )}
      {(!!state.created?.length || !!state.updated?.length) && (
        <div className="grid gap-4 sm:grid-cols-2">
          <Names title={state.status === "done" ? "Создано" : "Будет создано"} names={state.created ?? []} />
          <Names title={state.status === "done" ? "Изменено" : "Будет изменено"} names={state.updated ?? []} />
        </div>
      )}
    </div>
  );
}

function Names({ title, names }: { title: string; names: string[] }) {
  return (
    <div>
      <p className="label mb-1.5">
        {title}: {names.length}
      </p>
      <p className="text-[13px] leading-relaxed text-muted">{names.length ? names.join(", ") : "—"}</p>
    </div>
  );
}
