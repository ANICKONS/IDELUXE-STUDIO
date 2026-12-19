import "server-only";
import type { AppCode } from "@/components/ui/app-tile";
import type { AddonKind, Category, License, OS, ProgramId } from "@/content/resource-taxonomy";
import { programName } from "@/content/resource-taxonomy";

/*
 * The «Ресурсы» catalog: programs, plugins and extensions (vocabulary: content/resource-taxonomy.ts).
 * The items live in the database (lib/server/content-store.ts, edited in /admin; the first ones came
 * from content/seed/resources.ts); this file is their shape. Server-only on purpose: `downloads` are the direct links, and the page hands them out only to the
 * accounts an item is open for (features/resources/catalog.server.ts, rules in lib/access-rules.ts).
 *
 *  - A program has `versions` (its years: 2026, 2025…), each with its own downloads.
 *  - A plugin or an extension is for After Effects ADDON_YEAR unless it says otherwise (`hosts`).
 *    Several builds of one (Deep Glow / Deep Glow 2) — `builds`, each with its own downloads;
 *    one build — just `downloads`.
 *  - `contents` makes an add-on a module: several plugins put together by IDELUXE, one download.
 *  - A collection (`items`) groups separate add-ons under one card; each opens and downloads on its own.
 *
 * Their order (`position` in the database) = the «Популярные» order. `downloads: { win, mac }` — direct links per
 * system; without them the button leads to the developer's site (`site`), without that it says the
 * link is coming. `free: true` — open with a free account (programs always are). Installation steps
 * come from `setup` (a template at the bottom) unless the item has its own `install`.
 */

/** The year of the programs the add-ons are built for. */
export const ADDON_YEAR = "2026";

export type InstallStep = {
  text: string;
  /** A folder to copy files to, per system: shown as a copyable path. */
  path?: Partial<Record<OS, string>>;
};

/** How it's installed: the developer's installer, files copied by hand, a .zxp, a ScriptUI panel, a module's installer. */
export type Setup = "installer" | "manual" | "zxp" | "panel" | "module";

export type Compat = { program: ProgramId; year: string };

/** One downloadable build: a program's version (2026) or an add-on's variant (Deep Glow 2). */
export type BuildEntry = {
  id: string;
  label: string;
  /** Small text beside the label, e.g. the version number «v26». */
  hint?: string;
  /** Add-ons: what it runs in; by default the item's `hosts` in ADDON_YEAR. */
  compat?: Compat[];
  downloads?: Partial<Record<OS, string>>;
};

type Common = {
  id: string;
  name: string;
  vendor?: string;
  os: OS[];
  license?: License;
  /** The developer's site (public). */
  site?: string;
  /** One line under the name. */
  summary: string;
  /** «Описание» in the item's window. */
  about: string;
  /** Own installation steps instead of the template. */
  install?: InstallStep[];
};

export type ProgramEntry = Common & { kind: "program"; programId: ProgramId; code: AppCode; role: string; versions: BuildEntry[] };

export type AddonEntry = Common & {
  kind: AddonKind;
  /** Its monogram on the card and in the window (2–3 characters). */
  mark: string;
  category: Category;
  /** The programs it plugs into; After Effects by default. */
  hosts?: ProgramId[];
  /** Open with a free account. */
  free?: boolean;
  setup?: Setup;
  /** Several builds to choose from; without it the item has one, with `downloads`. */
  builds?: BuildEntry[];
  downloads?: Partial<Record<OS, string>>;
  /** What a module holds (makes the item a module). */
  contents?: { name: string; note?: string }[];
};

export type CollectionEntry = {
  kind: AddonKind;
  id: string;
  name: string;
  vendor?: string;
  mark: string;
  category: Category;
  summary: string;
  about: string;
  items: AddonEntry[];
};

/* ── Installation steps ── */

const join = (names: string[]) => (names.length > 1 ? `${names.slice(0, -1).join(", ")} и ${names[names.length - 1]}` : names[0]);

/** The steps for an item: its own, or its setup's template. */
export function installSteps(item: ProgramEntry | AddonEntry): InstallStep[] {
  if (item.install) return item.install;
  if (item.kind === "program") {
    return [
      { text: "Выбери версию и систему и скачай установщик." },
      { text: "Версии разных лет ставятся рядом и друг другу не мешают: старую удалять не обязательно." },
      { text: "Запусти установщик, дождись конца установки и открой программу." },
    ];
  }
  const hosts = join((item.hosts ?? ["ae"]).map((h) => programName[h]));
  const effects = "Открой программу: эффекты появятся в панели Effects & Presets.";
  switch (item.setup ?? (item.kind === "plugin" ? "installer" : "zxp")) {
    case "module":
      return [
        { text: `Закрой ${hosts}.` },
        { text: "Запусти установщик модуля и отметь плагины, которые нужны: можно поставить всё сразу или только часть." },
        { text: effects },
      ];
    case "installer":
      return [
        { text: `Закрой ${hosts}.` },
        { text: `Запусти установщик ${item.name} и отметь программы, в которые его поставить.` },
        { text: item.kind === "plugin" ? effects : "Открой программу: панель — в меню Window → Extensions." },
      ];
    case "manual":
      return [
        { text: `Закрой ${hosts}.` },
        {
          text: "Скопируй файлы плагина в общую папку плагинов Adobe:",
          path: {
            win: "C:\\Program Files\\Adobe\\Common\\Plug-ins\\7.0\\MediaCore",
            mac: "/Library/Application Support/Adobe/Common/Plug-ins/7.0/MediaCore",
          },
        },
        { text: effects },
      ];
    case "zxp":
      return [
        { text: "Установи бесплатный ZXP Installer от aescripts." },
        { text: `Перетащи файл .zxp с ${item.name} в окно установщика.` },
        { text: `Перезапусти ${hosts} и открой Window → Extensions → ${item.name}.` },
      ];
    case "panel":
      return [
        { text: "В After Effects: File → Scripts → Install ScriptUI Panel… и выбери файл .jsx или .jsxbin." },
        {
          text: "Или скопируй его сам в папку панелей (вместо <версия> — год твоей версии):",
          path: {
            win: "C:\\Program Files\\Adobe\\Adobe After Effects <версия>\\Support Files\\Scripts\\ScriptUI Panels",
            mac: "/Applications/Adobe After Effects <версия>/Scripts/ScriptUI Panels",
          },
        },
        { text: "Включи Edit → Preferences → Scripting & Expressions → Allow Scripts to Write Files and Access Network (на macOS — After Effects → Settings)." },
        { text: `Перезапусти After Effects и открой ${item.name} в меню Window.` },
      ];
  }
}

