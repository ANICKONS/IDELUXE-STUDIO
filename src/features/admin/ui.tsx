import Link from "next/link";
import { routes } from "@/config/routes";
import { cn } from "@/lib/utils";

/* The panel's frame and small parts: a desktop work tool in the site's glass, calm, no effects. */

export type AdminTab = "overview" | "stats" | "lessons" | "resources" | "users" | "promo" | "buyers";

const tabs: { id: AdminTab; label: string; href: string }[] = [
  { id: "overview", label: "Обзор", href: routes.admin.overview },
  { id: "stats", label: "Статистика", href: routes.admin.stats },
  { id: "lessons", label: "Уроки", href: routes.admin.lessons },
  { id: "resources", label: "Ресурсы", href: routes.admin.resources },
  { id: "users", label: "Пользователи", href: routes.admin.users },
  { id: "promo", label: "Промокоды", href: routes.admin.promo },
  { id: "buyers", label: "Бывшие покупатели", href: routes.admin.buyers },
];

export function AdminShell({ tab, title, lead, children }: { tab: AdminTab; title: string; lead?: string; children: React.ReactNode }) {
  return (
    <section className="px-4 pt-32 pb-12 sm:pt-36">
      <div className="mx-auto max-w-6xl">
        <header>
          <h1 className="arrive font-display text-4xl font-semibold tracking-tight [--i:1] sm:text-5xl">{title}</h1>
          {lead && <p className="arrive mt-3 max-w-2xl leading-relaxed text-muted [--i:2]">{lead}</p>}
        </header>
        <nav aria-label="Разделы админки" className="arrive mt-8 [--i:2]">
          <ul className="inline-flex flex-wrap gap-1 rounded-full border border-white/8 bg-ink-950/40 p-1">
            {tabs.map((t) => (
              <li key={t.id}>
                <Link
                  href={t.href}
                  aria-current={t.id === tab ? "page" : undefined}
                  className={cn(
                    "inline-flex h-9 items-center rounded-full border px-4 text-[13px] font-semibold transition-colors",
                    t.id === tab ? "border-white/14 bg-white/[0.09] text-fg" : "border-transparent text-fg/65 hover:text-fg",
                  )}
                >
                  {t.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="mt-6 flex flex-col gap-5">{children}</div>
      </div>
    </section>
  );
}

/** `id` — an anchor to link to (the fixed header is kept clear of it). */
export function Card({ id, title, aside, children, className, index = 3 }: { id?: string; title?: string; aside?: React.ReactNode; children: React.ReactNode; className?: string; index?: number }) {
  return (
    <article id={id} className={cn("glass arrive scroll-mt-32 rounded-[1.75rem] p-6 sm:p-7", className)} style={{ "--i": index } as React.CSSProperties}>
      {(title || aside) && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          {title && <h2 className="font-display text-lg font-semibold">{title}</h2>}
          {aside}
        </div>
      )}
      {children}
    </article>
  );
}

export function Stat({ label, value, hint }: { label: string; value: React.ReactNode; hint?: React.ReactNode }) {
  return (
    <div className="glass-soft rounded-2xl px-5 py-4">
      <p className="text-[13px] text-muted">{label}</p>
      <p className="mt-1.5 font-display text-3xl font-semibold tracking-tight tabular-nums">{value}</p>
      {hint && <p className="mt-1 text-[12.5px] text-dim">{hint}</p>}
    </div>
  );
}

const chipTone = {
  accent: "border-accent/35 bg-accent/10 text-accent-soft",
  teal: "border-teal/35 bg-teal/10 text-teal",
  rose: "border-rose/35 bg-rose/10 text-rose",
  plain: "border-white/10 bg-white/[0.04] text-fg/70",
} as const;

export function Chip({ tone = "plain", children }: { tone?: keyof typeof chipTone; children: React.ReactNode }) {
  return <span className={cn("inline-flex h-6 items-center rounded-full border px-2.5 text-[12px] font-semibold whitespace-nowrap", chipTone[tone])}>{children}</span>;
}

/** A table that scrolls sideways when the card is narrower than it; `narrow` — for a half-width card. */
export function Table({ head, children, empty, narrow = false }: { head: string[]; children: React.ReactNode; empty?: string; narrow?: boolean }) {
  return (
    <div className="-mx-6 overflow-x-auto sm:-mx-7">
      <table className={cn("w-full border-collapse text-left text-sm", narrow ? "min-w-[26rem]" : "min-w-[40rem]")}>
        <thead>
          <tr className="border-b border-white/8">
            {head.map((h, i) => (
              <th key={i} scope="col" className="px-3 pb-3 text-[12.5px] font-semibold whitespace-nowrap text-dim first:pl-6 last:pr-6 sm:first:pl-7 sm:last:pr-7">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-white/[0.05]">{children}</tbody>
      </table>
      {empty && <p className="px-6 py-8 text-center text-sm text-dim sm:px-7">{empty}</p>}
    </div>
  );
}

/** A cell of Table: the first and last ones line up with the card's padding. */
export const cell = "px-3 py-3 align-middle first:pl-6 last:pr-6 sm:first:pl-7 sm:last:pr-7";
