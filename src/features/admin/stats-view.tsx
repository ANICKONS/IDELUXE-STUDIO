import Link from "next/link";
import { adminLessonHref, adminResourceHref, routes } from "@/config/routes";
import { BarChart } from "@/features/admin/bar-chart";
import { planLabel, providerLabel, sourceLabel } from "@/features/admin/format";
import type { StatPeriod, StatsReport } from "@/features/admin/stats.server";
import { AdminShell, Card, Chip, Stat, Table, cell } from "@/features/admin/ui";
import { formatNumber, pluralRu } from "@/lib/format";
import { cn } from "@/lib/utils";

const periodLabels: Record<StatPeriod, string> = { "7": "7 дней", "30": "30 дней", "90": "90 дней", all: "Всё время" };

const statsHref = (p: StatPeriod) => (p === "30" ? routes.admin.stats : `${routes.admin.stats}?p=${p}`);

/** «+12 % к прошлым 30 дням» under a number; nothing for «всё время». */
function compare({ now, prev }: { now: number; prev: number | null }, days: number | null): string | undefined {
  if (prev === null || days === null) return undefined;
  const span = `${days} ${pluralRu(days, ["день", "дня", "дней"])}`;
  if (prev === now) return `Как за прошлые ${span}`;
  if (prev === 0) return `За прошлые ${span} — 0`;
  const pct = Math.round(((now - prev) / prev) * 100);
  return `${pct > 0 ? "+" : ""}${pct} % к прошлым ${span}`;
}

/** /admin/stats: the period's numbers against the period before, charts by day, the tables behind them. */
export function StatsView({ report: r }: { report: StatsReport }) {
  const d = r.days;
  const periodWord = d ? `за ${d} ${pluralRu(d, ["день", "дня", "дней"])}` : "за всё время";
  return (
    <AdminShell tab="stats" title="Статистика" lead="Без админов и тестеров. Дни — по московскому времени.">
      <nav aria-label="Период" className="arrive [--i:3]">
        <ul className="inline-flex rounded-full border border-white/8 bg-ink-950/40 p-1">
          {(Object.keys(periodLabels) as StatPeriod[]).map((p) => (
            <li key={p}>
              <Link
                href={statsHref(p)}
                aria-current={p === r.period ? "true" : undefined}
                className={cn(
                  "inline-flex h-8 items-center rounded-full border px-3 text-[12.5px] font-semibold transition-colors",
                  p === r.period ? "border-white/14 bg-white/[0.09] text-fg" : "border-transparent text-fg/65 hover:text-fg",
                )}
              >
                {periodLabels[p]}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <Card index={3}>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Stat label={`Новых аккаунтов ${periodWord}`} value={formatNumber(r.accounts.signups.now)} hint={compare(r.accounts.signups, d) ?? `Всего ${formatNumber(r.accounts.total)}`} />
          <Stat label="Заходили на сайт" value={formatNumber(r.accounts.active.now)} hint={compare(r.accounts.active, d) ?? "Аккаунтов с входом"} />
          <Stat
            label="Получили доступ"
            value={formatNumber(r.access.people)}
            hint={r.access.paid ? `Из них оплатили: ${formatNumber(r.access.paid)}` : "Оплата ещё не подключена: только коды и выдача вручную"}
          />
          <Stat label="Досмотрено уроков" value={formatNumber(r.lessons.finished.now)} hint={compare(r.lessons.finished, d) ?? "До конца или отмечено вручную"} />
          <Stat label="Скачиваний из «Ресурсов»" value={formatNumber(r.downloads.count.now)} hint={compare(r.downloads.count, d) ?? `${formatNumber(r.downloads.people)} ${pluralRu(r.downloads.people, ["человек", "человека", "человек"])}`} />
          <Stat label="Промокодов использовано" value={formatNumber(r.promo.used.now)} hint={compare(r.promo.used, d)} />
        </div>
      </Card>

      <Card title="Регистрации" index={4} aside={<span className="text-[13px] text-dim">{d ? "По дням" : "По месяцам"}</span>}>
        <BarChart data={r.accounts.series} label="Регистрации" />
        <div className="mt-5 flex flex-wrap items-center gap-2 text-[13px] text-muted">
          <span className="mr-1">Как вошли новые:</span>
          {r.accounts.providers.length ? r.accounts.providers.map((p) => <Chip key={p.provider}>{`${providerLabel(p.provider)} · ${formatNumber(p.n)}`}</Chip>) : <span className="text-dim">никого</span>}
          <span className="ml-auto text-dim">Входов {periodWord}: {formatNumber(r.accounts.signIns.now)}</span>
        </div>
      </Card>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="Доступы" index={5} aside={<span className="text-[13px] text-dim">Выдано {periodWord}</span>}>
          <BarChart data={r.access.series} tone="teal" label="Выдано доступов" />
          <div className="mt-5">
            <Table narrow head={["Откуда", "PACK", "BASE"]} empty={r.access.bySource.length ? undefined : "За период никому не выдавали."}>
              {r.access.bySource.map((s) => (
                <tr key={s.source}>
                  <td className={cell}>{sourceLabel(s.source)}</td>
                  <td className={cn(cell, "tabular-nums")}>{formatNumber(s.pack)}</td>
                  <td className={cn(cell, "tabular-nums")}>{formatNumber(s.base)}</td>
                </tr>
              ))}
            </Table>
          </div>
          <p className="mt-4 text-[13px] text-dim">
            Сейчас владеют: PACK — {formatNumber(r.access.owners.pack)}, BASE — {formatNumber(r.access.owners.base)}
            {r.access.revoked ? ` · забрано ${periodWord}: ${formatNumber(r.access.revoked)}` : ""}. Выручка появится здесь, когда подключим оплату.
          </p>
        </Card>

        <Card title="Промокоды" index={5} aside={<Link href={routes.admin.promo} className="text-[13px] font-semibold text-accent-soft hover:text-fg">Все коды</Link>}>
          <Table narrow head={["Код", "Тариф", "За период", "Всего"]} empty={r.promo.codes.length ? undefined : "За период кодами не пользовались."}>
            {r.promo.codes.map((c) => (
              <tr key={c.code}>
                <td className={cn(cell, "font-mono text-[13px]")}>{c.code}</td>
                <td className={cell}>{planLabel[c.plan] ?? c.plan}</td>
                <td className={cn(cell, "tabular-nums")}>{formatNumber(c.period)}</td>
                <td className={cn(cell, "text-muted tabular-nums")}>
                  {formatNumber(c.uses)}
                  {c.maxUses !== null ? ` из ${formatNumber(c.maxUses)}` : ""}
                </td>
              </tr>
            ))}
          </Table>
          <p className="mt-4 text-[13px] text-dim">
            Скидки −50 % бывшим покупателям {periodWord}: выдано {formatNumber(r.promo.discounts.issued.now)}, использовано {formatNumber(r.promo.discounts.used.now)}.
          </p>
        </Card>
      </div>

      <Card title="Уроки" index={6} aside={<span className="text-[13px] text-dim">Досмотры {d ? "по дням" : "по месяцам"}</span>}>
        <BarChart data={r.lessons.series} tone="rose" label="Досмотры уроков" />
        <div className="mt-5">
          <Table head={["Урок", `Смотрели ${periodWord}`, `Досмотрели ${periodWord}`, "Всего смотрели", "Досмотрели", "Средняя глубина"]} empty={r.lessons.list.length ? undefined : "Опубликованных уроков пока нет."}>
            {r.lessons.list.map((l) => (
              <tr key={l.slug} className="transition-colors hover:bg-white/[0.025]">
                <td className={cell}>
                  <Link href={adminLessonHref(l.slug)} className="font-semibold text-fg hover:text-accent-soft">
                    {l.title}
                  </Link>
                </td>
                <td className={cn(cell, "tabular-nums")}>{formatNumber(l.viewersPeriod)}</td>
                <td className={cn(cell, "tabular-nums")}>{formatNumber(l.finishedPeriod)}</td>
                <td className={cn(cell, "text-muted tabular-nums")}>{formatNumber(l.viewers)}</td>
                <td className={cn(cell, "text-muted tabular-nums")}>
                  {formatNumber(l.finished)}
                  {l.viewers ? <span className="text-dim"> · {Math.round((l.finished / l.viewers) * 100)} %</span> : null}
                </td>
                <td className={cn(cell, "text-muted tabular-nums")}>{l.viewers ? `${Math.round(l.depth * 100)} %` : "—"}</td>
              </tr>
            ))}
          </Table>
        </div>
        <p className="mt-4 text-[13px] text-dim">«Средняя глубина» — докуда в среднем доходят: досмотренный урок считается за 100 %.</p>
      </Card>

      <Card title="Скачивания из «Ресурсов»" index={7} aside={<span className="text-[13px] text-dim">{d ? "По дням" : "По месяцам"}</span>}>
        <BarChart data={r.downloads.series} label="Скачивания" />
        <div className="mt-5">
          <Table head={["Позиция", "Скачиваний", "Человек", "Windows", "macOS"]} empty={r.downloads.top.length ? undefined : "За период ничего не скачивали."}>
            {r.downloads.top.map((t) => (
              <tr key={t.item} className="transition-colors hover:bg-white/[0.025]">
                <td className={cell}>
                  <Link href={adminResourceHref(t.item)} className="font-semibold text-fg hover:text-accent-soft">
                    {t.name}
                  </Link>
                </td>
                <td className={cn(cell, "tabular-nums")}>{formatNumber(t.count)}</td>
                <td className={cn(cell, "text-muted tabular-nums")}>{formatNumber(t.people)}</td>
                <td className={cn(cell, "text-muted tabular-nums")}>{formatNumber(t.win)}</td>
                <td className={cn(cell, "text-muted tabular-nums")}>{formatNumber(t.mac)}</td>
              </tr>
            ))}
          </Table>
        </div>
      </Card>
    </AdminShell>
  );
}
