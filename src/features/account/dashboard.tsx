import Link from "next/link";
import { ArrowRight, ArrowUpRight, Check, Clapperboard, FolderDown, Lock, Package, Play, Sparkles, Ticket } from "lucide-react";
import { TelegramIcon } from "@/components/icons";
import { lessonHref, routes } from "@/config/routes";
import { site } from "@/config/site";
import { freeTier, plans } from "@/content/plans";
import { planName } from "@/features/account/format";
import { OpenChatButton } from "@/features/chat";
import type { LearnStats } from "@/features/learn/stats.server";
import { can, type Feature } from "@/lib/access-rules";
import { cn } from "@/lib/utils";
import type { AccessInfo, Viewer } from "@/types/session";

/**
 * «Моя студия» — "/" for a signed-in account (proxy.ts → app/home): the plan (bought for good) and
 * what to add next, then the four parts of the platform, each open or showing what opens it.
 * Rendered on the server from the account's real access.
 */
export function Dashboard({ viewer, learn }: { viewer: Viewer; learn: LearnStats }) {
  const { user, access } = viewer;
  const firstName = user.name.split(/\s+/)[0] || user.name;

  return (
    <section className="px-4 pt-32 pb-8 sm:pt-36">
      <div className="mx-auto max-w-6xl">
        <header>
          <h1 className="arrive font-display text-[2.35rem] leading-[1.08] font-semibold tracking-tight text-balance [--i:1] sm:text-6xl">
            Привет, <span className="text-gradient">{firstName}</span>
          </h1>
          <p className="arrive mt-4 max-w-2xl text-muted [--i:2] sm:text-lg">{lead(access)}</p>
        </header>

        <div className="mt-10 grid gap-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <PlanCard access={access} />
          <ul className="grid gap-5 sm:grid-cols-2">
            {tiles.map((tile, i) => (
              <li key={tile.feature} className="flex">
                <Tile {...tile} open={can(access, tile.feature)} index={4 + i} learn={tile.feature === "tutorials" ? learn : undefined} />
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

function lead(access: AccessInfo): string {
  if (access.admin) return "Аккаунт администратора: открыто всё.";
  if (access.base && access.pack) return "Открыто всё: туториалы, ресурсы, ассистент и твой IDX PACK.";
  if (access.base) return "Платформа открыта: туториалы, ресурсы и ассистент. Материалы — в IDX PACK.";
  return access.pack
    ? "IDX PACK твой. Сайт в бесплатном режиме: вводные туториалы, программы и часть плагинов. Остальное — в IDX BASE."
    : "Бесплатный режим: вводные туториалы, программы и часть плагинов. Остальное открывают IDX BASE и IDX PACK.";
}

function openNow(access: AccessInfo): string[] {
  if (access.admin) return ["Туториалы, ресурсы и ассистент", "Материалы IDX PACK"];
  if (access.base) return plans.base.bullets;
  return freeTier.bullets;
}

/** What to buy next: the plan(s) the account doesn't have yet. */
function nextStep(access: AccessInfo): string | null {
  if (access.admin || (access.base && access.pack)) return null;
  if (access.base) return "Докупить PACK";
  if (access.pack) return "Докупить BASE";
  return "Выбрать тариф";
}

function PlanCard({ access }: { access: AccessInfo }) {
  const next = nextStep(access);
  return (
    <article className={cn("glass arrive flex flex-col rounded-[2rem] p-7 sm:p-8 [--i:3]", access.base && access.pack && "plan-featured")}>
      <p className="kicker">Мой тариф</p>
      <h2 className="mt-3 font-display text-3xl font-bold tracking-tight">{planName(access)}</h2>
      {(access.base || access.pack) && !access.admin && <p className="mt-2 text-sm text-muted">Навсегда, без продлений</p>}

      {/* What the plan opens: the same lines as its card on /pricing */}
      <ul className="mt-6 space-y-2 border-t border-white/8 pt-6 text-[14.5px] text-muted">
        {openNow(access).map((line) => (
          <li key={line} className="flex gap-2.5">
            <Check size={17} className="mt-0.5 shrink-0 text-accent" aria-hidden />
            {line}
          </li>
        ))}
      </ul>

      <p className={cn("mt-5 flex items-center gap-2 text-sm", access.pack ? "text-fg" : "text-dim")}>
        <FolderDown size={17} className={access.pack ? "text-accent" : ""} aria-hidden />
        {access.pack ? "IDX PACK — твой навсегда" : "IDX PACK не куплен"}
      </p>

      <div className="mt-auto flex flex-col gap-2.5 pt-8 sm:flex-row lg:flex-col xl:flex-row">
        {next && (
          <Link href={routes.pricing} className="btn btn-primary btn-md">
            {next} <ArrowRight size={16} />
          </Link>
        )}
        <Link href={routes.profile} className="btn btn-glass btn-md">
          <Ticket size={16} /> Промокод
        </Link>
      </div>
    </article>
  );
}

type TileProps = {
  feature: Feature;
  icon: React.ReactNode;
  title: string;
  /** The tag on a locked tile: the plan that opens it (FULL includes both). */
  plan: string;
  /** With access / without it. */
  text: [string, string];
};

const tiles: TileProps[] = [
  {
    feature: "tutorials",
    icon: <Clapperboard size={22} />,
    plan: "BASE",
    title: "Туториалы",
    text: ["Все разборы по разделам и новые выпуски.", "Вводные разборы открыты, все — в IDX BASE."],
  },
  {
    feature: "resources",
    icon: <Package size={22} />,
    plan: "BASE",
    title: "Ресурсы",
    text: ["Программы, плагины и расширения с инструкциями.", "Программы и часть плагинов открыты, весь каталог — в IDX BASE."],
  },
  {
    feature: "ai",
    icon: <Sparkles size={22} />,
    plan: "BASE",
    title: "ИИ-ассистент",
    text: ["Вопрос по монтажу, экспорту или ошибке рендера — ответ сразу.", "Ассистент по монтажу 24/7 — в IDX BASE."],
  },
  {
    feature: "pack",
    icon: <FolderDown size={22} />,
    plan: "PACK",
    title: "IDX PACK",
    text: ["Футажи, пресеты, звуки и текстуры с обновлениями.", "Футажи, пресеты, звуки и текстуры — навсегда, одним платежом."],
  },
];

function Tile({ feature, icon, title, plan, text, open, index, learn }: TileProps & { open: boolean; index: number; learn?: LearnStats }) {
  return (
    <article className="glass arrive flex w-full flex-col rounded-[2rem] p-6" style={{ "--i": index } as React.CSSProperties}>
      <div className="flex items-center gap-3.5">
        <span
          aria-hidden
          className={cn(
            "inline-flex size-11 shrink-0 items-center justify-center rounded-2xl border shadow-[inset_0_1px_0_rgb(255_255_255/0.15)]",
            open ? "border-accent/30 bg-accent/10 text-accent-soft" : "border-white/10 bg-white/5 text-dim",
          )}
        >
          {icon}
        </span>
        <h2 className="font-display text-lg font-semibold whitespace-nowrap">{title}</h2>
        {!open && (
          <span className="ml-auto inline-flex shrink-0 items-center gap-1 rounded-full border border-white/12 bg-white/[0.04] px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap text-fg/75">
            <Lock size={11} aria-hidden /> {plan}
          </span>
        )}
      </div>
      <p className="mt-4 text-[14.5px] leading-relaxed text-muted">{open ? text[0] : text[1]}</p>
      {/* Tutorials: how much is watched (the profile has the details) */}
      {learn && learn.watched > 0 && (
        <div className="mt-4">
          <p className="flex items-baseline justify-between gap-3 text-[12.5px] text-dim">
            Просмотрено <span className="font-mono text-fg/80 tabular-nums">{learn.watched}/{learn.total}</span>
          </p>
          <div aria-hidden className="mt-1.5 h-1 overflow-hidden rounded-full bg-white/8">
            <div className="h-full rounded-full bg-gradient-to-r from-accent-strong/70 via-accent to-accent-soft" style={{ width: `${(learn.watched / Math.max(1, learn.total)) * 100}%` }} />
          </div>
        </div>
      )}
      <div className="mt-auto pt-6">
        {learn?.resume ? (
          <Link href={lessonHref(learn.resume.slug)} className={cn(linkClass, "max-w-full")}>
            <Play size={14} className="shrink-0" fill="currentColor" aria-hidden /> <span className="truncate">Продолжить «{learn.resume.title}»</span>
          </Link>
        ) : (
          <TileAction feature={feature} open={open} />
        )}
      </div>
    </article>
  );
}

const linkClass = "inline-flex items-center gap-1.5 text-sm font-semibold text-accent-soft transition hover:text-fg";

function TileAction({ feature, open }: { feature: Feature; open: boolean }) {
  if (feature === "ai") {
    return open ? (
      <OpenChatButton className={cn(linkClass, "rounded-md")}>
        Задать вопрос <ArrowUpRight size={16} />
      </OpenChatButton>
    ) : (
      <Link href={routes.pricing} className={linkClass}>
        Открыть с BASE <ArrowUpRight size={16} />
      </Link>
    );
  }
  if (feature === "pack") {
    // Pack files are handed out by IDELUXE until downloads move to the site
    return open ? (
      <a href={site.telegram.personal.url} target="_blank" rel="noopener noreferrer" className={linkClass}>
        <TelegramIcon size={14} /> Получить файлы
      </a>
    ) : (
      <Link href={routes.pricing} className={linkClass}>
        Купить PACK <ArrowUpRight size={16} />
      </Link>
    );
  }
  const href = feature === "tutorials" ? routes.learn : routes.resources;
  return (
    <Link href={href} className={linkClass}>
      {open ? "Открыть" : "Бесплатная часть"} <ArrowUpRight size={16} />
    </Link>
  );
}
