import { Check, Minus } from "lucide-react";
import { compareColumns, compareGroups, compareNote, type Access } from "@/content/plans";
import { cn } from "@/lib/utils";

/** IDX FULL's column, lit like its card: a warm band from the head to the last row. */
const FULL = "bg-accent/[0.06]";

/**
 * What each option opens (content/plans.ts → compareGroups): the free account, PACK, BASE, FULL —
 * only the rows where they differ, in two groups. Compact rows, the pack's numbers as a quiet
 * second line, ticks and short words in the cells. Phones scroll it sideways, the row names stay
 * pinned on the left (`max-md:sticky`).
 */
export function CompareTable({ className }: { className?: string }) {
  return (
    <div className={className}>
      <div className="glass reveal overflow-hidden rounded-[1.75rem]">
        <div className="overflow-x-auto overscroll-x-contain">
          <table className="w-full min-w-[38rem] border-collapse text-left text-sm">
            <caption className="sr-only">Сравнение тарифов IDELUXE</caption>
            <thead>
              <tr>
                <th scope="col" className="z-10 px-5 pt-5 pb-4 max-md:sticky max-md:left-0 max-md:bg-ink-950/90 max-md:backdrop-blur-md sm:px-6">
                  <span className="sr-only">Возможность</span>
                </th>
                {compareColumns.map((c) => (
                  <th key={c.id} scope="col" className={cn("w-[17%] px-2 pt-5 pb-4 text-center align-bottom", c.id === "full" && FULL)}>
                    <span className={cn("block font-display text-[15px] font-semibold", c.id === "full" ? "text-accent-soft" : "text-fg")}>{c.title}</span>
                    <span className="mt-0.5 block text-[11px] font-normal whitespace-nowrap text-dim">{c.hint}</span>
                  </th>
                ))}
              </tr>
            </thead>
            {compareGroups.map((group) => (
              <tbody key={group.title}>
                <tr className="border-t border-white/8">
                  {/* Spans every column but FULL's, so its lit band runs unbroken */}
                  <th scope="colgroup" colSpan={compareColumns.length} className="px-5 pt-4 pb-1.5 text-left sm:px-6">
                    <span className="kicker">{group.title}</span>
                  </th>
                  <td aria-hidden className={FULL} />
                </tr>
                {group.rows.map((r) => (
                  <tr key={r.label} className="transition-colors hover:bg-white/[0.025]">
                    <th scope="row" className="z-10 px-5 py-2.5 font-normal max-md:sticky max-md:left-0 max-md:bg-ink-950/90 max-md:backdrop-blur-md sm:px-6">
                      <span className="block text-fg/85">{r.label}</span>
                      {r.hint && <span className="mt-0.5 block text-[11.5px] text-dim">{r.hint}</span>}
                    </th>
                    {compareColumns.map((c) => (
                      <td key={c.id} className={cn("px-2 py-2.5 text-center", c.id === "full" && FULL)}>
                        <Cell value={r.values[c.id]} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            ))}
            {/* A last strip of FULL's band, so it ends with the table's padding */}
            <tbody aria-hidden>
              <tr>
                <td colSpan={compareColumns.length} className="h-3" />
                <td className={FULL} />
              </tr>
            </tbody>
          </table>
        </div>
      </div>
      <p className="reveal mx-auto mt-4 max-w-2xl text-center text-xs leading-relaxed text-pretty text-dim">{compareNote}</p>
    </div>
  );
}

function Cell({ value }: { value: Access }) {
  if (value === true)
    return (
      <span className="inline-flex size-[22px] items-center justify-center rounded-full bg-accent/15 text-accent">
        <Check size={13} strokeWidth={2.75} aria-hidden />
        <span className="sr-only">Есть</span>
      </span>
    );
  if (value === false)
    return (
      <span className="inline-flex text-dim/50">
        <Minus size={15} aria-hidden />
        <span className="sr-only">Нет</span>
      </span>
    );
  return <span className="inline-flex rounded-full bg-white/[0.06] px-2 py-0.5 text-[11.5px] leading-snug whitespace-nowrap text-fg/80">{value}</span>;
}
