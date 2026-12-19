"use client";

import { Check, TriangleAlert } from "lucide-react";
import { cn } from "@/lib/utils";

/* Small parts the panel's editors share (lessons, «Ресурсы»). */

export function Field({ label, hint, warn, children }: { label: string; hint?: string; warn?: boolean; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="label">{label}</span>
      {children}
      {hint && <span className={cn("text-[12.5px] leading-snug", warn ? "text-rose" : "text-dim")}>{hint}</span>}
    </label>
  );
}

/** A pickable chip: a radio of a group (`role="radio"`) or a toggle of a set. */
export function Chip({ on, onClick, role, children }: { on: boolean; onClick: () => void; role?: "radio"; children: React.ReactNode }) {
  return (
    <button
      type="button"
      role={role}
      aria-checked={role ? on : undefined}
      aria-pressed={role ? undefined : on}
      onClick={onClick}
      className={cn(
        "inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[12.5px] font-semibold transition-colors",
        on ? "border-accent/40 bg-accent/12 text-accent-soft" : "border-white/10 bg-white/[0.03] text-fg/65 hover:text-fg",
      )}
    >
      {children}
    </button>
  );
}

export function Toggle({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint: string }) {
  return (
    <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)} className="flex items-center justify-between gap-4 text-left">
      <span>
        <span className="block text-sm font-semibold">{label}</span>
        <span className="block text-[12.5px] text-dim">{hint}</span>
      </span>
      <span aria-hidden className={cn("relative h-6 w-11 shrink-0 rounded-full border transition-colors", checked ? "border-accent/50 bg-accent/30" : "border-white/12 bg-white/[0.06]")}>
        <span className={cn("absolute top-0.5 left-0.5 size-[1.125rem] rounded-full bg-fg transition-transform duration-300", checked && "translate-x-5")} />
      </span>
    </button>
  );
}

export function Message({ state }: { state: { status: string; message: string } }) {
  const ok = state.status === "ok";
  return (
    <span className={cn("flex items-start gap-2", ok ? "text-teal" : "text-rose")}>
      {ok ? <Check size={15} className="mt-0.5 shrink-0" aria-hidden /> : <TriangleAlert size={15} className="mt-0.5 shrink-0" aria-hidden />}
      {state.message}
    </span>
  );
}
