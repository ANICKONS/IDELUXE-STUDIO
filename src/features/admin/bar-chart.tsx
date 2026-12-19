import type { Series } from "@/features/admin/stats.server";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";

/*
 * A small bar chart for the panel, drawn on the server as SVG: one bar per day (or month), its
 * value on hover, the scale's top and the first, middle and last dates under it. No library.
 */

const tones = { accent: "text-accent-soft", teal: "text-teal", rose: "text-rose" } as const;

export function BarChart({ data, tone = "accent", label }: { data: Series; tone?: keyof typeof tones; label: string }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  const total = data.reduce((s, d) => s + d.value, 0);
  const W = 10;
  const H = 100;
  const ticks = data.length > 2 ? [data[0], data[Math.floor((data.length - 1) / 2)], data[data.length - 1]] : data;
  return (
    <figure className="mt-1">
      <div className="relative">
        <span className="absolute -top-0.5 right-0 text-[11.5px] text-dim tabular-nums">{formatNumber(max)}</span>
        <svg viewBox={`0 0 ${data.length * W} ${H}`} preserveAspectRatio="none" className={cn("h-36 w-full", tones[tone])} role="img" aria-label={`${label}: всего ${formatNumber(total)}`}>
          <line x1="0" x2={data.length * W} y1={H - 0.5} y2={H - 0.5} stroke="currentColor" strokeOpacity="0.18" vectorEffect="non-scaling-stroke" />
          {data.map((d, i) => {
            const h = d.value ? Math.max(2, (d.value / max) * (H - 12)) : 0;
            return (
              <g key={d.key}>
                {/* a full-height hit area, so the hint shows over short bars too */}
                <rect x={i * W} y="0" width={W} height={H} fill="transparent">
                  <title>{`${d.label}: ${formatNumber(d.value)}`}</title>
                </rect>
                {h > 0 && (
                  <rect x={i * W + 1.5} y={H - h} width={W - 3} height={h} rx="1.2" fill="currentColor" fillOpacity="0.75" pointerEvents="none" />
                )}
              </g>
            );
          })}
        </svg>
      </div>
      <figcaption className="mt-1.5 flex justify-between text-[11.5px] text-dim tabular-nums">
        {ticks.map((t) => (
          <span key={t.key}>{t.label}</span>
        ))}
      </figcaption>
    </figure>
  );
}
