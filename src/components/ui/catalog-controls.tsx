import { RotateCcw, Search, X } from "lucide-react";
import { cn } from "@/lib/utils";

/*
 * The controls «Туториалы» and «Ресурсы» share (features/learn/catalog.tsx,
 * features/resources/catalog.tsx): the search next to the section's title, the quiet switch and
 * «Сбросить» in the line of filters, the card shown when nothing is found.
 */

/**
 * The search: Escape or the cross clears it (and the focus stays in it), «/» on the right says the
 * key that jumps to it (the catalog listens for it). `label` is for screen readers.
 */
export function CatalogSearch({
  inputRef,
  value,
  onChange,
  label,
  placeholder,
}: {
  inputRef: React.RefObject<HTMLInputElement | null>;
  value: string;
  onChange: (q: string) => void;
  label: string;
  placeholder: string;
}) {
  return (
    <label className="relative w-full sm:w-72">
      <span className="sr-only">{label}</span>
      <Search size={16} aria-hidden className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-dim" />
      <input
        ref={inputRef}
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape" && value) {
            e.stopPropagation();
            onChange("");
          }
        }}
        placeholder={placeholder}
        autoComplete="off"
        spellCheck={false}
        className="field h-11 rounded-full pr-11 pl-10 text-[14px] [&::-webkit-search-cancel-button]:appearance-none"
      />
      {value ? (
        <button
          type="button"
          onClick={() => {
            onChange("");
            inputRef.current?.focus();
          }}
          aria-label="Очистить поиск"
          className="absolute top-1/2 right-2 inline-flex size-7 -translate-y-1/2 items-center justify-center rounded-full text-fg/60 transition hover:bg-white/8 hover:text-fg"
        >
          <X size={14} />
        </button>
      ) : (
        <span aria-hidden className="kbd pointer-events-none absolute top-1/2 right-3.5 hidden -translate-y-1/2 sm:block">
          /
        </span>
      )}
    </label>
  );
}

/** An on/off filter in the quiet line of filters, e.g. «Только открытые». */
export function FilterSwitch({ on, onChange, children }: { on: boolean; onChange: (on: boolean) => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => onChange(!on)}
      className={cn("inline-flex h-8 items-center gap-2 rounded-full px-2.5 text-[13px] font-semibold transition hover:bg-white/[0.05]", on ? "text-accent-soft" : "text-fg/60 hover:text-fg")}
    >
      <span
        aria-hidden
        className={cn("relative inline-flex h-[1.125rem] w-8 shrink-0 rounded-full border transition-colors duration-300", on ? "border-accent/50 bg-accent/30" : "border-white/12 bg-white/[0.06]")}
      >
        <span
          className={cn(
            "absolute top-[2px] left-[2px] size-3 rounded-full bg-fg shadow transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
            on && "translate-x-3.5",
          )}
        />
      </span>
      {children}
    </button>
  );
}

/** «Сбросить» in the line of filters, while any of them is set. */
export function ResetFilters({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="inline-flex h-8 items-center gap-1.5 rounded-full px-2.5 text-[13px] font-semibold text-dim transition hover:bg-white/[0.05] hover:text-fg">
      <RotateCcw size={13} aria-hidden /> Сбросить
    </button>
  );
}

/**
 * Nothing to show: an icon, the title and what to do under it — the other sections that have
 * results (`elsewhere`, as buttons) or else a hint and «Сбросить фильтры» (`hint` + `onReset`), or
 * just a line (`hint` alone). `enter`: the catalog's entrance animation class.
 */
export function CatalogEmpty({
  icon,
  title,
  enter,
  elsewhere,
  hint,
  onReset,
}: {
  icon: React.ReactNode;
  title: string;
  enter: string;
  elsewhere?: React.ReactNode[];
  hint: React.ReactNode;
  onReset?: () => void;
}) {
  return (
    <div className={cn("glass flex flex-col items-center rounded-[1.75rem] px-6 py-14 text-center", enter)}>
      <span aria-hidden className="inline-flex size-14 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.04] text-fg/60">
        {icon}
      </span>
      <p className="mt-5 font-display text-xl font-semibold">{title}</p>
      {elsewhere && elsewhere.length > 0 ? (
        <>
          <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted">Зато есть в других разделах:</p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">{elsewhere}</div>
        </>
      ) : (
        <>
          <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted">{hint}</p>
          {onReset && (
            <button type="button" onClick={onReset} className="btn btn-glass btn-md mt-6">
              <RotateCcw size={15} /> Сбросить фильтры
            </button>
          )}
        </>
      )}
    </div>
  );
}
