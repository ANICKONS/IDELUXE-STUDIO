import { AudioLines, Box, Check, Download, Film, HardDrive, Image, LifeBuoy, SlidersHorizontal, Type } from "lucide-react";
import { TelegramIcon } from "@/components/icons";
import { packDownloadHref } from "@/config/routes";
import { site } from "@/config/site";
import { packDownloads, packModuleFile, packModules, packRelease, packSections, packStats, packUnpackedBytes, packUpdates, type PackModule, type PackSectionId } from "@/content/pack";
import { DownloadAll } from "@/features/pack/download-all";
import { formatMonth, formatNumber, formatSize, pluralRu } from "@/lib/format";

/**
 * IDX PACK of an account that owns it (/pack, from «Мой IDX»; app/pack sends everyone else
 * away): the whole pack and its modules to download, how to unpack them, the updates. While the
 * links aren't wired (packDownloads.open) the files come from IDELUXE in Telegram, and the modules
 * only show their size. `downloads` overrides the flag (a preview of the open state).
 */
export function PackView({ downloads = packDownloads.open }: { downloads?: boolean }) {
  const zipBytes = packModules.reduce((sum, m) => sum + m.bytes, 0);
  const facts = [`Версия ${packRelease.version} · ${formatMonth(packRelease.date)}`, `${packModules.length} ${pluralRu(packModules.length, ["модуль", "модуля", "модулей"])}`, `${formatSize(zipBytes)} в архивах`];

  return (
    <section className="px-4 pt-32 pb-8 sm:pt-36">
      <div className="mx-auto max-w-6xl">
        <header className="max-w-3xl">
          <h1 className="arrive font-display text-[2.35rem] leading-[1.08] font-semibold tracking-tight text-balance [--i:1] sm:text-5xl">
            Твой <span className="text-gradient">IDX PACK</span>
          </h1>
          <p className="arrive mt-3 max-w-2xl leading-relaxed text-pretty text-muted [--i:2]">
            Качай весь пак или только нужные модули: они распаковываются в одну папку. Обновления — бесплатно.
          </p>
          <ul className="arrive mt-5 flex flex-wrap gap-2 [--i:3]">
            {facts.map((f) => (
              <li key={f} className="glass-soft rounded-full px-3 py-1 text-[12.5px] whitespace-nowrap text-fg/80">
                {f}
              </li>
            ))}
          </ul>
        </header>

        <div className="mt-10 grid gap-5 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
          <WholePack downloads={downloads} zipBytes={zipBytes} />
          <HowTo />
        </div>

        <section aria-labelledby="pack-modules" className="mt-14">
          <h2 id="pack-modules" className="arrive font-display text-2xl font-semibold tracking-tight [--i:6] sm:text-3xl">
            Модули
          </h2>
          <p className="arrive mt-2 max-w-2xl text-[15px] leading-relaxed text-muted [--i:6]">Футажи разбиты по темам, остальное — по разделам. Каждый модуль — один архив zip.</p>
          <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {packModules.map((m, i) => (
              <li key={m.id} className="flex">
                <ModuleCard module={m} no={i + 1} downloads={downloads} index={7 + Math.min(i, 8)} />
              </li>
            ))}
          </ul>
        </section>

        <div className="mt-14 grid gap-5 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
          <Updates />
          <Help />
        </div>
      </div>
    </section>
  );
}

const statIcons = [Film, SlidersHorizontal, Image, AudioLines];

/** The whole pack: its size and what's in it, the download. */
function WholePack({ downloads, zipBytes }: { downloads: boolean; zipBytes: number }) {
  // Room for the archives and the unpacked pack together, rounded up to ten
  const room = Math.ceil((zipBytes + packUnpackedBytes) / 1024 ** 3 / 10) * 10;
  return (
    <article className="glass plan-featured arrive relative flex flex-col overflow-hidden rounded-[2rem] p-7 sm:p-8 [--i:4]">
      <p className="kicker">Весь пак</p>
      <p className="mt-4 flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="font-display text-[2.6rem] leading-none font-semibold tracking-tight sm:text-5xl">{formatSize(zipBytes)}</span>
        <span className="text-[14px] text-muted">
          {packModules.length} {pluralRu(packModules.length, ["архив", "архива", "архивов"])} zip
        </span>
      </p>

      <ul className="mt-7 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {packStats.map((s, i) => {
          const Icon = statIcons[i % statIcons.length];
          return (
            <li key={s.label} className="glass-soft rounded-2xl px-3.5 py-3">
              <Icon size={17} className="text-accent" aria-hidden />
              <p className="mt-2.5 font-display text-[1.05rem] leading-none font-semibold tabular-nums">
                {formatNumber(s.value)}
                {s.suffix}
              </p>
              <p className="mt-1 text-[12px] text-muted">{s.label}</p>
            </li>
          );
        })}
      </ul>

      <div className="mt-auto pt-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-4">
          {downloads ? (
            <DownloadAll />
          ) : (
            <a href={site.telegram.personal.url} target="_blank" rel="noopener noreferrer" className="btn btn-primary btn-md">
              <TelegramIcon size={16} /> Получить файлы в Telegram
            </a>
          )}
          <p className="text-[12.5px] leading-relaxed text-dim">
            {downloads ? "Модули скачаются по очереди: браузер может спросить разрешение." : "Скачивание прямо с сайта откроется совсем скоро."}
          </p>
        </div>
        <p className="mt-6 flex gap-2.5 border-t border-white/8 pt-5 text-[13px] leading-relaxed text-muted">
          <HardDrive size={16} className="mt-0.5 shrink-0 text-dim" aria-hidden />
          <span>
            Нужно около {room}&nbsp;ГБ свободного места: архивы и распакованный пак. После распаковки архивы можно удалить — останется {formatSize(packUnpackedBytes)}.
          </span>
        </p>
      </div>
    </article>
  );
}

const steps = [
  { title: "Скачай модули", text: "Весь пак или только нужные: остальные можно докачать позже." },
  { title: "Распакуй в одну папку", text: "7-Zip или WinRAR на Windows, The Unarchiver или Keka на Mac. Модули сложатся в одну папку «IDX PACK»." },
  { title: "Открой «00 Начни здесь»", text: "Там карта пака и инструкция: как ставить пресеты и шрифты, как класть футажи без фона." },
];

function HowTo() {
  return (
    <article className="glass arrive flex flex-col rounded-[2rem] p-7 sm:p-8 [--i:5]">
      <p className="kicker">Как скачать</p>
      <ol className="mt-6 space-y-6">
        {steps.map((s, i) => (
          <li key={s.title} className="flex gap-4">
            <span
              aria-hidden
              className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl border border-accent/30 bg-accent/10 font-mono text-[13px] font-semibold text-accent-soft shadow-[inset_0_1px_0_rgb(255_255_255/0.15)]"
            >
              {i + 1}
            </span>
            <div>
              <p className="text-[15px] font-semibold text-fg">{s.title}</p>
              <p className="mt-1 text-[13.5px] leading-relaxed text-muted">{s.text}</p>
            </div>
          </li>
        ))}
      </ol>
      <div className="mt-auto pt-7">
        <p className="glass-soft rounded-2xl px-4 py-3 text-[12.5px] leading-relaxed text-muted">
          Архиватор пишет об ошибке — значит, архив докачался не до конца. Скачай этот модуль заново.
        </p>
      </div>
    </article>
  );
}

const sectionIcons: Record<PackSectionId, typeof Film> = {
  footage: Film,
  sounds: AudioLines,
  textures: Image,
  presets: SlidersHorizontal,
  fonts: Type,
  "3d": Box,
};

/** Folder chips on a card; the rest as «ещё N». */
const FOLDERS_SHOWN = 4;

function ModuleCard({ module: m, no, downloads, index }: { module: PackModule; no: number; downloads: boolean; index: number }) {
  const Icon = sectionIcons[m.section];
  const more = m.folders.length - FOLDERS_SHOWN;
  return (
    <article className="glass arrive relative flex w-full flex-col overflow-hidden rounded-[1.6rem] p-5" style={{ "--i": index } as React.CSSProperties}>
      <span aria-hidden className="ghost-text pointer-events-none absolute -top-1.5 right-3 -z-10 font-display text-[4.25rem] leading-none font-bold select-none">
        {String(no).padStart(2, "0")}
      </span>
      <span className="inline-flex items-center gap-1.5 self-start rounded-full border border-accent/30 bg-accent/10 px-2.5 py-1 text-[11.5px] font-semibold text-accent-soft">
        <Icon size={13} aria-hidden /> {packSections[m.section]}
      </span>
      <h3 className="mt-5 font-display text-[1.1rem] leading-snug font-semibold tracking-tight text-balance">{m.title}</h3>
      <p className="mt-2 text-[13.5px] leading-relaxed text-muted">{m.line}</p>
      {m.folders.length > 1 && (
        <ul className="mt-4 flex flex-wrap gap-1.5" aria-label="Папки">
          {m.folders.slice(0, FOLDERS_SHOWN).map((f) => (
            <li key={f} className="rounded-md border border-white/8 bg-white/[0.04] px-2 py-0.5 text-[11.5px] text-fg/75">
              {f}
            </li>
          ))}
          {more > 0 && <li className="px-1 py-0.5 text-[11.5px] text-dim">ещё {more}</li>}
        </ul>
      )}

      {/* The archive's size and its download */}
      <div className="mt-auto pt-6">
        <div className="flex min-h-9 items-center justify-between gap-3 border-t border-white/8 pt-4">
          <p className="whitespace-nowrap">
            <span className="font-mono text-[15px] text-fg tabular-nums">{formatSize(m.bytes)}</span> <span className="text-[12px] text-dim">zip</span>
          </p>
          {downloads ? (
            <a href={packDownloadHref(m.id)} title={packModuleFile(m)} className="btn btn-glass btn-sm" aria-label={`Скачать модуль «${m.title}»`}>
              <Download size={15} /> Скачать
            </a>
          ) : (
            <span className="rounded-full bg-white/8 px-2.5 py-1 text-[11px] font-medium whitespace-nowrap text-dim">ссылка скоро</span>
          )}
        </div>
      </div>
    </article>
  );
}

function Updates() {
  return (
    <section aria-labelledby="pack-updates" className="glass arrive rounded-[2rem] p-7 sm:p-8 [--i:16]">
      <h2 id="pack-updates" className="font-display text-xl font-semibold tracking-tight">
        Обновления
      </h2>
      <p className="mt-1.5 text-[13.5px] leading-relaxed text-muted">Бесплатно для всех, у кого есть пак. Новые файлы и модули появятся здесь.</p>
      <ol className="mt-6 space-y-7 border-l border-white/10 pl-6">
        {packUpdates.map((u, i) => (
          <li key={u.version} className="relative">
            <span aria-hidden className="absolute top-1.5 -left-[1.95rem] size-2.5 rotate-45 rounded-[2px] bg-accent shadow-[0_0_10px_1px_rgb(var(--rgb-accent)/0.5)]" />
            <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <span className="font-display text-[15px] font-semibold text-fg">IDX PACK {u.version}</span>
              {i === 0 && <span className="rounded-full border border-accent/30 bg-accent/10 px-2 py-0.5 text-[11px] font-semibold text-accent-soft">текущая</span>}
              <span className="font-mono text-[11.5px] text-dim">{formatMonth(u.date)}</span>
            </p>
            <p className="mt-1.5 text-[14px] font-semibold text-fg/85">{u.title}</p>
            <ul className="mt-2.5 space-y-1.5 text-[13.5px] leading-relaxed text-muted">
              {u.points.map((p) => (
                <li key={p} className="flex gap-2.5">
                  <Check size={15} className="mt-0.5 shrink-0 text-accent" aria-hidden />
                  {p}
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Help() {
  return (
    <aside className="glass arrive flex flex-col rounded-[2rem] p-7 sm:p-8 [--i:17]">
      <span
        aria-hidden
        className="inline-flex size-11 items-center justify-center rounded-2xl border border-accent/30 bg-accent/10 text-accent-soft shadow-[inset_0_1px_0_rgb(255_255_255/0.15)]"
      >
        <LifeBuoy size={21} />
      </span>
      <h2 className="mt-5 font-display text-xl font-semibold tracking-tight">Не скачивается?</h2>
      <p className="mt-2 text-[14px] leading-relaxed text-muted">Если архив не качается или при распаковке пишет об ошибке — напиши IDELUXE, пришлю ссылку заново.</p>
      <div className="mt-auto pt-7">
        <a href={site.telegram.personal.url} target="_blank" rel="noopener noreferrer" className="btn btn-glass btn-md">
          <TelegramIcon size={16} /> Написать {site.telegram.personal.handle}
        </a>
      </div>
    </aside>
  );
}
