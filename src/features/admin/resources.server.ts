import "server-only";
import type { AppCode } from "@/components/ui/app-tile";
import { categories, type Category, type License, type OS, type ProgramId } from "@/content/resource-taxonomy";
import type { AddonEntry, BuildEntry, CollectionEntry, ProgramEntry, Setup } from "@/content/resources";
import { buildId, ITEM_ID_RE, LICENSES, PROGRAM_IDS, SETUPS, type ResourceForm, type ResourceOptions } from "@/features/admin/resource-form";
import { downloadCounts } from "@/features/resources/downloads.server";
import { getResources, type ResourceEntry } from "@/lib/server/content-store";
import { parseStorageLink, storageEnabled } from "@/lib/server/storage";

/*
 * The «Ресурсы» editor on the server: a stored item as the form shows it, where every item is, the
 * pickers' options, and the check that turns what was typed into a catalog entry (every field,
 * every limit: the action is a public endpoint).
 */

/** Addresses the panel uses itself (/admin/resources/new, /import, /export): an item can't take them. */
const RESERVED = new Set(["new", "import", "export"]);

const LIMITS = { name: 80, vendor: 80, summary: 160, about: 4000, role: 60, mark: 3, url: 1000, builds: 12, label: 40, hint: 20, contents: 60, contentName: 80 };

/** Every item with where it sits: on its own, or inside a collection. */
export function locateItem(id: string): { entry: ResourceEntry; parent: CollectionEntry | null } | null {
  const { programs, addons } = getResources();
  const program = programs.find((p) => p.id === id);
  if (program) return { entry: program, parent: null };
  for (const a of addons) {
    if (a.id === id) return { entry: a, parent: null };
    if ("items" in a) {
      const item = a.items.find((i) => i.id === id);
      if (item) return { entry: item, parent: a };
    }
  }
  return null;
}

/** Every id in use (items inside collections too). */
function takenIds(): Set<string> {
  const { programs, addons } = getResources();
  return new Set([...programs.map((p) => p.id), ...addons.flatMap((a) => ("items" in a ? [a.id, ...a.items.map((i) => i.id)] : [a.id]))]);
}

export function resourceOptions(): ResourceOptions {
  const { addons } = getResources();
  return {
    categories: (Object.keys(categories) as Category[]).map((c) => ({ value: c, label: categories[c].label })),
    collections: addons.filter((a): a is CollectionEntry => "items" in a).map((c) => ({ id: c.id, name: c.name, kind: c.kind })),
    storage: storageEnabled(),
  };
}

const row = (b: BuildEntry) => ({ id: b.id, label: b.label, hint: b.hint ?? "", win: b.downloads?.win ?? "", mac: b.downloads?.mac ?? "" });

export function resourceToForm(entry: ResourceEntry, parent: string | null): ResourceForm {
  const common = { id: entry.id, name: entry.name, vendor: entry.vendor ?? "", summary: entry.summary, about: entry.about, parent: parent ?? "", contents: [] as ResourceForm["contents"] };
  const blank = { programId: "ae", code: "Ae", role: "", kind: "plugin" as const, mark: "", category: "effects", os: ["win", "mac"] as OS[], license: "", site: "", hosts: ["ae"], free: false, setup: "" };
  if (entry.kind === "program") {
    return { ...blank, ...common, type: "program", programId: entry.programId, code: entry.code, role: entry.role, os: entry.os, license: entry.license ?? "", site: entry.site ?? "", builds: entry.versions.map(row) };
  }
  if ("items" in entry) {
    return { ...blank, ...common, type: "collection", kind: entry.kind, mark: entry.mark, category: entry.category, builds: [] };
  }
  return {
    ...blank,
    ...common,
    type: "addon",
    kind: entry.kind,
    mark: entry.mark,
    category: entry.category,
    os: entry.os,
    license: entry.license ?? "",
    site: entry.site ?? "",
    hosts: entry.hosts ?? ["ae"],
    free: entry.free === true,
    setup: entry.setup ?? "",
    builds: entry.builds ? entry.builds.map(row) : [{ id: "main", label: "", hint: "", win: entry.downloads?.win ?? "", mac: entry.downloads?.mac ?? "" }],
    contents: (entry.contents ?? []).map((c) => ({ name: c.name, note: c.note ?? "" })),
  };
}

export type CheckResult = { ok: true; entry: ResourceEntry; parent: string | null } | { ok: false; message: string };

const text = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\r\n?/g, "\n").trim().slice(0, max + 1) : "");
const list = (v: unknown, max: number): unknown[] => (Array.isArray(v) ? v.slice(0, max + 1) : []);

const isHttps = (v: string) => {
  try {
    return new URL(v).protocol === "https:";
  } catch {
    return false;
  }
};

/** A download link: https, or a file in the storage (`s3://bucket/key`). */
const isDownloadLink = (v: string) => isHttps(v) || parseStorageLink(v) !== null;

/**
 * What the editor (or the import) sent → a catalog entry and where it goes, or the first thing
 * wrong, in words. `previousId` — the item being edited: its own id doesn't count as taken.
 * `keep` — the stored item, for what the form doesn't show (own install steps, builds' compat).
 */
export function checkResource(raw: unknown, previousId: string | undefined, keep?: ResourceEntry): CheckResult {
  const f = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const fail = (message: string): CheckResult => ({ ok: false, message });
  const type = f.type;
  if (type !== "program" && type !== "addon" && type !== "collection") return fail("Непонятно, что это: программа, плагин или коллекция.");
  if (keep && (keep.kind === "program") !== (type === "program")) return fail("Программу нельзя превратить в плагин и наоборот: создай новую позицию.");
  if (keep && ("items" in keep) !== (type === "collection")) return fail("Коллекцию нельзя превратить в отдельную позицию и наоборот.");

  const name = text(f.name, LIMITS.name);
  if (!name) return fail("Впиши название.");
  if (name.length > LIMITS.name) return fail(`Название длиннее ${LIMITS.name} знаков.`);
  const id = text(f.id, 60).toLowerCase();
  if (!ITEM_ID_RE.test(id) || id.length < 2) return fail("Id: латинские буквы и цифры через дефис, например deep-glow.");
  if (RESERVED.has(id)) return fail(`Id «${id}» занят самой админкой.`);
  if (id !== previousId && takenIds().has(id)) return fail(`Id «${id}» уже занят.`);
  const vendor = text(f.vendor, LIMITS.vendor);
  if (vendor.length > LIMITS.vendor) return fail(`Разработчик длиннее ${LIMITS.vendor} знаков.`);
  const summary = text(f.summary, LIMITS.summary);
  if (!summary) return fail("Впиши строку под названием.");
  if (summary.length > LIMITS.summary) return fail(`Строка под названием длиннее ${LIMITS.summary} знаков.`);
  const about = text(f.about, LIMITS.about);
  if (!about) return fail("Впиши описание.");
  if (about.length > LIMITS.about) return fail(`Описание длиннее ${LIMITS.about} знаков.`);
  const common = { id, name, ...(vendor ? { vendor } : {}), summary, about };

  // Program and add-on: systems, access, site, builds
  const os = [...new Set(list(f.os, 2).filter((o): o is OS => o === "win" || o === "mac"))];
  const license = text(f.license, 20);
  if (license && !LICENSES.some((l) => l.value === license)) return fail("Непонятный доступ.");
  const site = text(f.site, LIMITS.url);
  if (site && !isHttps(site)) return fail("Сайт разработчика: ссылка https://…");
  const access = { os, ...(license ? { license: license as License } : {}), ...(site ? { site } : {}) };

  const builds = (): BuildEntry[] | string => {
    const rows = list(f.builds, LIMITS.builds);
    if (rows.length > LIMITS.builds) return `Версий больше ${LIMITS.builds}.`;
    const out: BuildEntry[] = [];
    for (const [i, value] of rows.entries()) {
      const r = (value ?? {}) as Record<string, unknown>;
      const label = text(r.label, LIMITS.label) || (type === "addon" ? name : "");
      const hint = text(r.hint, LIMITS.hint);
      const bid = text(r.id, 40) || buildId(label);
      if (!label) return `Версия ${i + 1}: впиши название (например 2026).`;
      if (label.length > LIMITS.label || hint.length > LIMITS.hint) return `Версия «${label}»: слишком длинные подписи.`;
      if (!/^[a-z0-9][a-z0-9-]{0,39}$/.test(bid)) return `Версия «${label}»: нужен латинский id (впиши название латиницей или цифрами).`;
      if (out.some((b) => b.id === bid)) return `Две версии с одним id «${bid}».`;
      const downloads: Partial<Record<OS, string>> = {};
      for (const system of ["win", "mac"] as const) {
        const link = text(r[system], LIMITS.url);
        if (!link) continue;
        if (!isDownloadLink(link)) return `Версия «${label}», ${system === "win" ? "Windows" : "macOS"}: ссылка https://… или файл хранилища s3://бакет/путь.`;
        if (!os.includes(system)) return `Версия «${label}»: ссылка для ${system === "win" ? "Windows" : "macOS"}, а эта система не отмечена.`;
        downloads[system] = link;
      }
      const before = keep && keep.kind !== "program" && !("items" in keep) ? keep.builds?.find((b) => b.id === bid) : keep?.kind === "program" ? keep.versions.find((b) => b.id === bid) : undefined;
      out.push({ id: bid, label, ...(hint ? { hint } : {}), ...(before?.compat ? { compat: before.compat } : {}), ...(Object.keys(downloads).length ? { downloads } : {}) });
    }
    return out;
  };

  if (type === "program") {
    const programId = text(f.programId, 4) as ProgramId;
    const program = PROGRAM_IDS.find((p) => p.value === programId);
    if (!program) return fail("Выбери, какая это программа.");
    const role = text(f.role, LIMITS.role);
    if (!role) return fail("Впиши, для чего программа (строка на карточке).");
    if (!os.length) return fail("Отметь хотя бы одну систему.");
    const versions = builds();
    if (typeof versions === "string") return fail(versions);
    if (!versions.length) return fail("Добавь хотя бы одну версию.");
    const entry: ProgramEntry = {
      kind: "program",
      ...common,
      programId,
      code: program.code as AppCode,
      role,
      ...access,
      versions,
      ...(keep?.kind === "program" && keep.install ? { install: keep.install } : {}),
    };
    return { ok: true, entry, parent: null };
  }

  const kind = f.kind === "extension" ? "extension" : f.kind === "plugin" ? "plugin" : null;
  if (!kind) return fail("Выбери: плагин или расширение.");
  const mark = text(f.mark, LIMITS.mark);
  if (!mark || mark.length > LIMITS.mark) return fail("Монограмма на иконке: 1–3 знака, например DG.");
  const category = text(f.category, 20) as Category;
  if (!(category in categories)) return fail("Выбери категорию.");

  if (type === "collection") {
    const entry: CollectionEntry = { kind, ...common, mark, category, items: keep && "items" in keep ? keep.items : [] };
    return { ok: true, entry, parent: null };
  }

  const parentId = text(f.parent, 60);
  let parent: string | null = null;
  if (parentId) {
    const host = getResources().addons.find((a): a is CollectionEntry => a.id === parentId && "items" in a);
    if (!host) return fail("Такой коллекции нет.");
    if (host.kind !== kind) return fail(`Коллекция «${host.name}» — для ${host.kind === "plugin" ? "плагинов" : "расширений"}.`);
    parent = host.id;
  }
  if (!os.length) return fail("Отметь хотя бы одну систему.");
  const hosts = [...new Set(list(f.hosts, 6).filter((h): h is ProgramId => typeof h === "string" && PROGRAM_IDS.some((p) => p.value === h)))];
  if (!hosts.length) return fail("Отметь хотя бы одну программу, в которой это работает.");
  const setup = text(f.setup, 20);
  if (setup && !SETUPS.some((s) => s.value === setup)) return fail("Непонятный способ установки.");
  const variants = builds();
  if (typeof variants === "string") return fail(variants);
  const contentRows = list(f.contents, LIMITS.contents);
  if (contentRows.length > LIMITS.contents) return fail(`В модуле больше ${LIMITS.contents} позиций.`);
  const contents: { name: string; note?: string }[] = [];
  for (const value of contentRows) {
    const r = (value ?? {}) as Record<string, unknown>;
    const cname = text(r.name, LIMITS.contentName);
    const note = text(r.note, LIMITS.contentName);
    if (!cname) continue;
    if (cname.length > LIMITS.contentName || note.length > LIMITS.contentName) return fail(`«Что внутри»: «${cname.slice(0, 30)}…» — слишком длинно.`);
    contents.push({ name: cname, ...(note ? { note } : {}) });
  }

  // One variant called "main" is just the item's own links
  const single = variants.length <= 1 && (variants[0]?.id ?? "main") === "main";
  const keepAddon = keep && keep.kind !== "program" && !("items" in keep) ? keep : undefined;
  const entry: AddonEntry = {
    kind,
    ...common,
    mark,
    category,
    ...(hosts.length === 1 && hosts[0] === "ae" ? {} : { hosts }),
    ...access,
    ...(f.free === true ? { free: true } : {}),
    ...(setup ? { setup: setup as Setup } : {}),
    ...(single ? (variants[0]?.downloads ? { downloads: variants[0].downloads } : {}) : { builds: variants }),
    ...(contents.length ? { contents } : {}),
    ...(keepAddon?.install ? { install: keepAddon.install } : {}),
  };
  return { ok: true, entry, parent };
}

export type ListedItem = {
  id: string;
  name: string;
  vendor?: string;
  kind: "program" | "plugin" | "extension";
  form: "single" | "module" | "collection";
  code?: AppCode;
  mark?: string;
  tint?: string;
  free: boolean;
  os: OS[];
  /** Links filled / slots there are (builds × systems). */
  links: { filled: number; slots: number };
  downloads: { total: number; month: number };
  items?: ListedItem[];
};

/** The panel's list: programs, plugins, extensions (collections with their items), each in its order. */
export function resourcesForList(): { programs: ListedItem[]; plugins: ListedItem[]; extensions: ListedItem[] } {
  const { programs, addons } = getResources();
  const counts = downloadCounts();
  const zero = { total: 0, month: 0 };
  const links = (os: OS[], bs: BuildEntry[]) => ({
    filled: bs.reduce((n, b) => n + os.filter((o) => b.downloads?.[o]).length, 0),
    slots: bs.length * os.length,
  });
  const addon = (a: AddonEntry): ListedItem => ({
    id: a.id,
    name: a.name,
    vendor: a.vendor,
    kind: a.kind,
    form: a.contents ? "module" : "single",
    mark: a.mark,
    tint: categories[a.category].tint,
    free: a.free === true,
    os: a.os,
    links: links(a.os, a.builds ?? [{ id: "main", label: a.name, downloads: a.downloads }]),
    downloads: counts.get(a.id) ?? zero,
  });
  const all: ListedItem[] = addons.map((a) =>
    "items" in a
      ? {
          id: a.id,
          name: a.name,
          vendor: a.vendor,
          kind: a.kind,
          form: "collection",
          mark: a.mark,
          tint: categories[a.category].tint,
          free: a.items.some((i) => i.free),
          os: [...new Set(a.items.flatMap((i) => i.os))],
          links: a.items.map(addon).reduce((s, i) => ({ filled: s.filled + i.links.filled, slots: s.slots + i.links.slots }), { filled: 0, slots: 0 }),
          downloads: a.items.reduce((s, i) => ({ total: s.total + (counts.get(i.id)?.total ?? 0), month: s.month + (counts.get(i.id)?.month ?? 0) }), zero),
          items: a.items.map(addon),
        }
      : addon(a),
  );
  return {
    programs: programs.map((p) => ({
      id: p.id,
      name: p.name,
      vendor: p.vendor,
      kind: "program",
      form: "single",
      code: p.code,
      free: true,
      os: p.os,
      links: links(p.os, p.versions),
      downloads: counts.get(p.id) ?? zero,
    })),
    plugins: all.filter((a) => a.kind === "plugin"),
    extensions: all.filter((a) => a.kind === "extension"),
  };
}
