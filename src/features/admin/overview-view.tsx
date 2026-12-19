import Form from "next/form";
import Link from "next/link";
import { AppWindow, ArrowUpRight, Blocks, ChartColumn, Clapperboard, Download, FolderPlus, Layers, Puzzle, Search, Upload, UserPlus, type LucideIcon } from "lucide-react";
import { adminLessonHref, adminNewResourceHref, adminResourceHref, adminUserHref, routes } from "@/config/routes";
import { formatAgo, formatDateTime, itemLabel, planLabel } from "@/features/admin/format";
import { PromoCreateForm } from "@/features/admin/forms";
import type { LogEntry } from "@/features/admin/log.server";
import type { OverviewStats } from "@/features/admin/overview.server";
import { AdminShell, Card, Stat } from "@/features/admin/ui";
import { formatNumber } from "@/lib/format";

/** The everyday jobs, one click from the panel's first page. `download` — a file, not a page. */
const quickActions: { href: string; label: string; hint: string; icon: LucideIcon; download?: boolean }[] = [
  { href: routes.admin.newLesson, label: "Новый урок", hint: "Ссылка Kinescope, главы, раздел", icon: Clapperboard },
  { href: `${routes.admin.lessons}?new=section#sections`, label: "Новый раздел", hint: "Разделы туториалов", icon: FolderPlus },
  { href: adminNewResourceHref("program"), label: "Программа", hint: "В «Ресурсы»", icon: AppWindow },
  { href: adminNewResourceHref("addon", "plugin"), label: "Плагин", hint: "В «Ресурсы»", icon: Puzzle },
  { href: adminNewResourceHref("addon", "extension"), label: "Расширение", hint: "Скрипты и панели", icon: Blocks },
  { href: adminNewResourceHref("collection"), label: "Коллекция", hint: "Набор плагинов одной карточкой", icon: Layers },
  { href: routes.admin.importResources, label: "Импорт таблицы", hint: "«Ресурсы» из CSV", icon: Upload },
  { href: routes.admin.exportResources, label: "Выгрузить таблицу", hint: "«Ресурсы» в CSV", icon: Download, download: true },
  { href: routes.admin.buyers, label: "Бывшие покупатели", hint: "По Telegram id", icon: UserPlus },
  { href: routes.admin.stats, label: "Статистика", hint: "Регистрации, уроки, скачивания", icon: ChartColumn },
];

const tileClass =
  "group glass-soft flex w-full min-w-0 items-start gap-3 rounded-2xl px-4 py-3.5 transition-colors hover:bg-white/[0.06] focus-visible:bg-white/[0.06]";

/** /admin: quick actions, the numbers at a glance, a new promo code and the last things admins did. */
export function OverviewView({ stats, log }: { stats: OverviewStats; log: LogEntry[] }) {
  return (
    <AdminShell tab="overview" title="Обзор">
      <Card title="Быстрые действия" index={3}>
        <Form action={routes.admin.users} className="relative">
          <Search size={16} aria-hidden className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-dim" />
          <input
            name="q"
            type="search"
            maxLength={100}
            autoComplete="off"
            spellCheck={false}
            placeholder="Найти аккаунт: имя, почта или Telegram id — дальше в карточке можно выдать тариф"
            aria-label="Найти аккаунт"
            className="field h-11 w-full rounded-full pr-4 pl-11 text-sm"
          />
        </Form>
        <ul className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
          {quickActions.map(({ href, label, hint, icon: Icon, download }) => {
            const body = (
              <>
                <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-xl border border-white/10 bg-white/[0.04] text-accent-soft transition-colors group-hover:text-fg">
                  <Icon size={16} aria-hidden />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-fg">{label}</span>
                  <span className="block text-[12.5px] leading-snug text-dim">{hint}</span>
                </span>
              </>
            );
            return (
              <li key={href} className="flex">
                {download ? (
                  <a href={href} download className={tileClass}>
                    {body}
                  </a>
                ) : (
                  <Link href={href} className={tileClass}>
                    {body}
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
      </Card>

      <Card index={4}>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Stat label="Аккаунтов" value={formatNumber(stats.users)} hint={`+${formatNumber(stats.usersWeek)} за 7 дней`} />
          <Stat label="С IDX BASE" value={formatNumber(stats.base)} hint="Купили или получили" />
          <Stat label="С IDX PACK" value={formatNumber(stats.pack)} hint="Купили или получили" />
          <Stat label="Промокодов действует" value={formatNumber(stats.promoActive)} />
          <Stat
            label="Бывших покупателей"
            value={formatNumber(stats.buyers.buyers)}
            hint={`Кодов −50 %: ${formatNumber(stats.buyers.codes)}, использовано ${formatNumber(stats.buyers.used)}`}
          />
          <Stat label="Уроков" value={formatNumber(stats.lessons)} hint={stats.drafts ? `Из них черновиков: ${formatNumber(stats.drafts)}` : "Все опубликованы"} />
          <Stat label="Программ" value={formatNumber(stats.programs)} hint="В «Ресурсах»" />
          <Stat label="Плагинов и расширений" value={formatNumber(stats.addons)} hint="В «Ресурсах»" />
        </div>
      </Card>

      <div className="grid gap-5 lg:grid-cols-[21rem_minmax(0,1fr)]">
      <Card title="Новый промокод" index={5} className="self-start" aside={<Link href={routes.admin.promo} className="text-[13px] font-semibold text-accent-soft hover:text-fg">Все коды</Link>}>
        <PromoCreateForm />
      </Card>

      <Card title="Последние действия" index={5} aside={<span className="text-[13px] text-dim">Время московское</span>}>
        {log.length ? (
          <ul className="divide-y divide-white/[0.05]">
            {log.map((entry) => (
              <li key={entry.id} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-3">
                <span className="min-w-0 text-sm text-fg/90">
                  <span className="font-semibold text-fg">{entry.actorName ?? "Админ"}</span> · <Describe entry={entry} />
                </span>
                <span className="text-[12.5px] whitespace-nowrap text-dim" title={formatDateTime(entry.createdAt)}>
                  {formatAgo(entry.createdAt)}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-dim">Пока ничего: здесь появятся выдачи тарифов, промокоды и изменения списка покупателей.</p>
        )}
      </Card>
      </div>
    </AdminShell>
  );
}

function UserLink({ id }: { id: string | null }) {
  if (!id) return null;
  return (
    <Link href={adminUserHref(id)} className="inline-flex items-center gap-0.5 font-semibold text-accent-soft hover:text-fg">
      аккаунт <ArrowUpRight size={13} aria-hidden />
    </Link>
  );
}

/** One line per action, in words. */
function Describe({ entry }: { entry: LogEntry }) {
  const d = entry.details ?? {};
  switch (entry.action) {
    case "grant":
      return (
        <>
          выдал {planLabel[String(d.plan)] ?? String(d.plan)} → <UserLink id={entry.target} />
          {d.note ? <span className="text-dim"> · {String(d.note)}</span> : null}
        </>
      );
    case "revoke":
      return (
        <>
          забрал {itemLabel[String(d.item)] ?? String(d.item)} → <UserLink id={entry.target} />
        </>
      );
    case "promo.create":
      return (
        <>
          создал промокод{" "}
          <Link href={routes.admin.promo} className="font-mono text-accent-soft hover:text-fg">
            {entry.target}
          </Link>{" "}
          на {planLabel[String(d.plan)] ?? String(d.plan)}
        </>
      );
    case "promo.disable":
      return (
        <>
          отключил промокод <span className="font-mono">{entry.target}</span>
        </>
      );
    case "buyers.add":
      return <>добавил бывших покупателей: {String(d.added ?? 0)}</>;
    case "buyers.remove":
      return (
        <>
          убрал из бывших покупателей <span className="font-mono">{entry.target}</span>
        </>
      );
    case "lesson.create":
    case "lesson.update": {
      const verb = entry.action === "lesson.create" ? "создал урок" : "изменил урок";
      return (
        <>
          {verb}{" "}
          {entry.target ? (
            <Link href={adminLessonHref(entry.target)} className="font-semibold text-accent-soft hover:text-fg">
              «{String(d.title ?? entry.target)}»
            </Link>
          ) : null}
          {d.draft ? <span className="text-dim"> · черновик</span> : null}
        </>
      );
    }
    case "lesson.delete":
      return <>удалил урок «{String(d.title ?? entry.target)}»</>;
    case "category.create":
      return <>создал раздел «{String(d.title ?? entry.target)}»</>;
    case "category.update":
      return <>изменил раздел «{String(d.title ?? entry.target)}»</>;
    case "category.delete":
      return <>удалил раздел «{String(d.title ?? entry.target)}»</>;
    case "resource.create":
    case "resource.update":
      return (
        <>
          {entry.action === "resource.create" ? "добавил в «Ресурсы»" : "изменил в «Ресурсах»"}{" "}
          {entry.target ? (
            <Link href={adminResourceHref(entry.target)} className="font-semibold text-accent-soft hover:text-fg">
              «{String(d.name ?? entry.target)}»
            </Link>
          ) : null}
        </>
      );
    case "resource.delete":
      return <>удалил из «Ресурсов» «{String(d.name ?? entry.target)}»</>;
    case "resource.import":
      return (
        <>
          импортировал «Ресурсы»: новых {String(d.created ?? 0)}, изменено {String(d.updated ?? 0)}
        </>
      );
  }
}
