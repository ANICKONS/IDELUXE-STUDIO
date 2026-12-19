"use client";

import { useActionState, useEffect, useState } from "react";
import { Check, Copy, TriangleAlert } from "lucide-react";
import { Segmented } from "@/components/ui/segmented";
import { addBuyers, createPromo, grantPlan, type ActionState } from "@/features/admin/actions";
import { cn } from "@/lib/utils";

/* The panel's forms: each calls a server action (features/admin/actions.ts) and shows its answer. */

const IDLE: ActionState = { status: "idle", message: "" };

type Action = (prev: ActionState, form: FormData) => Promise<ActionState>;

const PLAN_OPTIONS = [
  { value: "pack" as const, label: "PACK" },
  { value: "base" as const, label: "BASE" },
  { value: "full" as const, label: "FULL" },
];

function Message({ state, className }: { state: ActionState; className?: string }) {
  if (state.status === "idle") return null;
  const ok = state.status === "ok";
  return (
    <p role="status" className={cn("flex animate-fade-up items-start gap-2 text-[13px] leading-relaxed", ok ? "text-teal" : "text-rose", className)}>
      {ok ? <Check size={15} className="mt-0.5 shrink-0" aria-hidden /> : <TriangleAlert size={15} className="mt-0.5 shrink-0" aria-hidden />}
      {state.message}
    </p>
  );
}

/**
 * A button that does something hard to undo (take a plan back, switch a code off): the first click
 * only arms it («Точно?»), the second one sends. Disarms itself after a few seconds.
 */
export function ConfirmButton({ action, fields, label, confirm = "Точно?" }: { action: Action; fields: Record<string, string>; label: string; confirm?: string }) {
  const [state, run, pending] = useActionState(action, IDLE);
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const timer = window.setTimeout(() => setArmed(false), 4000);
    return () => window.clearTimeout(timer);
  }, [armed]);

  return (
    <form action={run} onSubmit={() => setArmed(false)} className="inline-flex flex-col items-end gap-1">
      {Object.entries(fields).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      {/* One submit button whose first click is cancelled. Swapping a type="button" for a submit one
          on click doesn't work: React re-renders during the click, and the browser then sends the
          form with the new button straight away. */}
      <button
        type="submit"
        disabled={pending}
        onClick={(e) => {
          if (armed) return;
          e.preventDefault();
          setArmed(true);
        }}
        className={cn(
          "btn btn-sm h-8 px-3.5 text-[13px]",
          armed ? "border border-rose/40 bg-rose/12 text-rose hover:bg-rose/20" : "btn-glass",
        )}
      >
        {pending ? "…" : armed ? confirm : label}
      </button>
      {state.status === "error" && <span className="max-w-56 text-right text-[12px] leading-snug text-rose">{state.message}</span>}
    </form>
  );
}

/** Account card → «Выдать тариф»: PACK, BASE or FULL, with a note (why: a gift, a payment by hand…). */
export function GrantForm({ userId }: { userId: string }) {
  const [state, run, pending] = useActionState(grantPlan, IDLE);
  const [plan, setPlan] = useState<"pack" | "base" | "full">("base");
  return (
    <form action={run} className="flex flex-col gap-4">
      <input type="hidden" name="userId" value={userId} />
      <input type="hidden" name="plan" value={plan} />
      <Segmented label="Тариф" options={PLAN_OPTIONS} value={plan} onChange={setPlan} />
      <label className="flex flex-col gap-1.5">
        <span className="label">Заметка</span>
        <input name="note" maxLength={200} autoComplete="off" placeholder="Например: оплата переводом 12.12" className="field h-11 text-sm" />
      </label>
      <div className="flex flex-wrap items-center gap-4">
        <button type="submit" disabled={pending} aria-busy={pending} className="btn btn-primary btn-md">
          {pending ? "Выдаём…" : "Выдать"}
        </button>
        <Message state={state} />
      </div>
    </form>
  );
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={() => {
        void navigator.clipboard?.writeText(text).then(() => {
          setCopied(true);
          window.setTimeout(() => setCopied(false), 1600);
        });
      }}
      className="btn btn-glass btn-sm h-8 px-3 text-[13px]"
    >
      {copied ? <Check size={14} aria-hidden /> : <Copy size={14} aria-hidden />}
      {copied ? "Скопирован" : "Копировать"}
    </button>
  );
}

/** «Промокоды» → a new code: the plan, how many accounts may use it, for how long, a note. */
export function PromoCreateForm() {
  const [state, run, pending] = useActionState(createPromo, IDLE);
  const [plan, setPlan] = useState<"pack" | "base" | "full">("base");
  return (
    <form action={run} className="flex flex-col gap-4">
      <input type="hidden" name="plan" value={plan} />
      <Segmented label="Тариф" options={PLAN_OPTIONS} value={plan} onChange={setPlan} />
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5">
          <span className="label">Сколько аккаунтов</span>
          <input name="maxUses" inputMode="numeric" defaultValue="1" maxLength={6} autoComplete="off" placeholder="Без ограничения" className="field h-11 text-sm" />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="label">Срок, дней</span>
          <input name="days" inputMode="numeric" maxLength={4} autoComplete="off" placeholder="Бессрочно" className="field h-11 text-sm" />
        </label>
      </div>
      <label className="flex flex-col gap-1.5">
        <span className="label">Заметка</span>
        <input name="note" maxLength={200} autoComplete="off" placeholder="Для кого или зачем" className="field h-11 text-sm" />
      </label>
      <div className="flex flex-wrap items-center gap-4">
        <button type="submit" disabled={pending} aria-busy={pending} className="btn btn-primary btn-md">
          {pending ? "Создаём…" : "Создать код"}
        </button>
        <Message state={state} />
      </div>
      {state.status === "ok" && state.code && (
        <div className="flex animate-fade-up flex-wrap items-center gap-3 rounded-2xl border border-accent/30 bg-accent/[0.07] px-4 py-3">
          <code className="font-mono text-lg tracking-[0.12em] text-accent-soft">{state.code}</code>
          <CopyButton text={state.code} />
        </div>
      )}
    </form>
  );
}

/** «Бывшие покупатели» → add by Telegram id: one or many, separated by spaces, commas or new lines. */
export function BuyersAddForm() {
  const [state, run, pending] = useActionState(addBuyers, IDLE);
  return (
    <form action={run} className="flex flex-col gap-4">
      <label className="flex flex-col gap-1.5">
        <span className="label">Telegram id</span>
        <textarea
          name="ids"
          required
          rows={4}
          spellCheck={false}
          placeholder={"391607541\n123456789, 987654321"}
          className="field h-auto resize-y py-3 font-mono text-sm leading-relaxed"
        />
      </label>
      <div className="flex flex-wrap items-center gap-4">
        <button type="submit" disabled={pending} aria-busy={pending} className="btn btn-primary btn-md">
          {pending ? "Добавляем…" : "Добавить"}
        </button>
        <Message state={state} />
      </div>
    </form>
  );
}
