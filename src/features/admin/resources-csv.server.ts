import "server-only";
import { emptyResource, type BuildRow, type ResourceForm, type ResourceType } from "@/features/admin/resource-form";
import { buildId } from "@/features/admin/resource-form";
import { checkResource, locateItem, resourceToForm } from "@/features/admin/resources.server";
import { getResources, saveResource, type ResourceEntry } from "@/lib/server/content-store";

/*
 * «Ресурсы» as a table, both ways (/admin/resources/import):
 *  - export: the whole catalog, one row per build (a program's version, an add-on's variant; an
 *    add-on with one set of links — build "main"), semicolons, UTF-8 with a BOM so Excel and Google
 *    Sheets open it as is;
 *  - import: the same columns (any order; «;», «,» or tabs). A known id is updated — only the cells
 *    that aren't empty, the rest stays; a new id is created. Rows with the same id are one item, each
 *    with its build. Checked first as a whole (planImport), applied only when nothing is wrong.
 * A module's contents and own install steps aren't in the table: the import keeps them as they are.
 */

const COLUMNS = [
  "type",
  "parent",
  "id",
  "name",
  "vendor",
  "kind",
  "category",
  "mark",
  "program",
  "role",
  "os",
  "license",
  "site",
  "hosts",
  "free",
  "setup",
  "summary",
  "about",
  "build",
  "build_label",
  "build_hint",
  "win",
  "mac",
] as const;

type Column = (typeof COLUMNS)[number];
type Cells = Partial<Record<Column, string>>;

const MAX_ROWS = 3000;
/** Server actions take up to 1 MB (Next's default): a catalog of hundreds of items is a fraction of it. */
export const MAX_CSV_BYTES = 900_000;

/* ── Export ── */

function quote(v: string): string {
  return /[;"\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
}

function rowsOf(entry: ResourceEntry, parent: string): Cells[] {
  const f = resourceToForm(entry, parent || null);
  const base: Cells = {
    type: f.type === "addon" ? f.kind : f.type,
    parent,
    id: f.id,
    name: f.name,
    vendor: f.vendor,
    kind: f.type === "program" ? "" : f.kind,
    category: f.type === "program" ? "" : f.category,
    mark: f.type === "program" ? "" : f.mark,
    program: f.type === "program" ? f.programId : "",
    role: f.role,
    os: f.type === "collection" ? "" : f.os.join(","),
    license: f.license,
    site: f.site,
    hosts: f.type === "addon" ? f.hosts.join(",") : "",
    free: f.type === "addon" && f.free ? "да" : "",
    setup: f.setup,
    summary: f.summary,
    about: f.about,
  };
  if (!f.builds.length) return [base];
  return f.builds.map((b) => ({ ...base, build: b.id, build_label: b.id === "main" ? "" : b.label, build_hint: b.hint, win: b.win, mac: b.mac }));
}

export function exportCsv(): string {
  const { programs, addons } = getResources();
  const rows: Cells[] = [...programs.flatMap((p) => rowsOf(p, ""))];
  for (const a of addons) {
    rows.push(...rowsOf(a, ""));
    if ("items" in a) for (const i of a.items) rows.push(...rowsOf(i, a.id));
  }
  const lines = [COLUMNS.join(";"), ...rows.map((r) => COLUMNS.map((c) => quote(r[c] ?? "")).join(";"))];
  return `\uFEFF${lines.join("\r\n")}\r\n`;
}

/* ── Import ── */

/** RFC 4180-ish: quoted cells may hold the separator, quotes ("") and line breaks. */
function parseCsv(input: string): string[][] {
  const text = input.replace(/^\uFEFF/, "");
  const firstLine = text.slice(0, text.search(/\r?\n|$/));
  const sep = [";", "\t", ","].map((s) => ({ s, n: firstLine.split(s).length })).sort((a, b) => b.n - a.n)[0].s;
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"' && cell === "") quoted = true;
    else if (c === sep) {
      row.push(cell);
      cell = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += c;
  }
  if (cell !== "" || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ""));
}

const truthy = (v: string) => /^(да|yes|true|1|\+)$/i.test(v.trim());
const listOf = (v: string) =>
  v
    .split(/[,\s/]+/)
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
const OS_ALIASES: Record<string, "win" | "mac"> = { win: "win", windows: "win", mac: "mac", macos: "mac", osx: "mac" };

export type PlannedItem = { id: string; action: "create" | "update"; type: ResourceType; name: string; form: ResourceForm; previousId?: string; existing?: ResourceEntry; rows: number[] };
export type ImportPlan = { items: PlannedItem[]; errors: { rows: number[]; id: string; message: string }[] };

/** Applies one row's builds cells onto the form's builds. */
function mergeBuild(form: ResourceForm, cells: Cells): void {
  const has = ["build", "build_label", "build_hint", "win", "mac"].some((k) => (cells[k as Column] ?? "").trim());
  if (!has) return;
  const label = (cells.build_label ?? "").trim();
  const id = (cells.build ?? "").trim().toLowerCase() || (form.type === "addon" && !label ? "main" : buildId(label));
  let b = form.builds.find((x) => x.id === id) ?? (label ? form.builds.find((x) => x.label === label) : undefined);
  if (!b) {
    // An item whose only build is still empty (a new one): the first build in the table takes its place
    const only = form.builds.length === 1 ? form.builds[0] : undefined;
    if (only && !only.win && !only.mac && !only.hint && (only.id === "" || only.id === "main")) {
      b = only;
      b.id = id;
    } else {
      b = { id, label: "", hint: "", win: "", mac: "" } satisfies BuildRow;
      form.builds.push(b);
    }
  }
  if (label) b.label = label;
  else if (!b.label && id !== "main") b.label = (cells.build ?? "").trim();
  if ((cells.build_hint ?? "").trim()) b.hint = cells.build_hint!.trim();
  if ((cells.win ?? "").trim()) b.win = cells.win!.trim();
  if ((cells.mac ?? "").trim()) b.mac = cells.mac!.trim();
}

/** The table → what would be created and changed, and everything wrong (by row number, counting the header as 1). */
export function planImport(csv: string): ImportPlan {
  const table = parseCsv(csv);
  const errors: ImportPlan["errors"] = [];
  if (table.length < 2) return { items: [], errors: [{ rows: [1], id: "", message: "В таблице нет строк под заголовком." }] };
  if (table.length - 1 > MAX_ROWS) return { items: [], errors: [{ rows: [1], id: "", message: `Больше ${MAX_ROWS} строк: раздели таблицу.` }] };
  const header = table[0].map((h) => h.trim().toLowerCase());
  const unknown = header.filter((h) => h && !(COLUMNS as readonly string[]).includes(h));
  if (unknown.length) return { items: [], errors: [{ rows: [1], id: "", message: `Неизвестные столбцы: ${unknown.join(", ")}. Возьми заголовок из выгрузки.` }] };
  if (!header.includes("id")) return { items: [], errors: [{ rows: [1], id: "", message: "Нет столбца id." }] };

  // Rows by id, in the table's order
  const groups = new Map<string, { rows: number[]; cells: Cells[] }>();
  table.slice(1).forEach((r, i) => {
    const cells: Cells = {};
    header.forEach((h, j) => {
      if (h) cells[h as Column] = (r[j] ?? "").trim();
    });
    const id = (cells.id ?? "").toLowerCase();
    if (!id) {
      errors.push({ rows: [i + 2], id: "", message: "Пустой id." });
      return;
    }
    const g = groups.get(id) ?? { rows: [], cells: [] };
    g.rows.push(i + 2);
    g.cells.push(cells);
    groups.set(id, g);
  });

  const items: PlannedItem[] = [];
  for (const [id, g] of groups) {
    const first = Object.assign({}, ...g.cells.map((c) => Object.fromEntries(Object.entries(c).filter(([, v]) => v !== "")))) as Cells;
    const found = locateItem(id);
    const typeCell = (first.type ?? "").toLowerCase();
    const type: ResourceType = found
      ? found.entry.kind === "program"
        ? "program"
        : "items" in found.entry
          ? "collection"
          : "addon"
      : typeCell === "program"
        ? "program"
        : typeCell === "collection"
          ? "collection"
          : "addon";
    if (!found && !["program", "collection", "plugin", "extension"].includes(typeCell)) {
      errors.push({ rows: g.rows, id, message: "Новой позиции нужен type: program, plugin, extension или collection." });
      continue;
    }
    const kind = (first.kind || (typeCell === "plugin" || typeCell === "extension" ? typeCell : "")) as "plugin" | "extension" | "";
    const form: ResourceForm = found ? resourceToForm(found.entry, found.parent?.id ?? null) : emptyResource(type, kind === "extension" ? "extension" : "plugin");
    if (!found) {
      form.id = id;
      form.builds = type === "program" ? [] : type === "addon" ? [{ id: "main", label: "", hint: "", win: "", mac: "" }] : [];
    }
    const take = (key: Column, apply: (v: string) => void) => {
      const v = first[key];
      if (v) apply(v);
    };
    take("name", (v) => (form.name = v));
    take("vendor", (v) => (form.vendor = v));
    take("summary", (v) => (form.summary = v));
    take("about", (v) => (form.about = v));
    take("parent", (v) => (form.parent = v.toLowerCase()));
    take("kind", (v) => (form.kind = v.toLowerCase() === "extension" ? "extension" : "plugin"));
    take("category", (v) => (form.category = v.toLowerCase()));
    take("mark", (v) => (form.mark = v));
    take("program", (v) => (form.programId = v.toLowerCase()));
    take("role", (v) => (form.role = v));
    take("os", (v) => (form.os = [...new Set(listOf(v).map((o) => OS_ALIASES[o]).filter(Boolean))]));
    take("license", (v) => (form.license = v.toLowerCase()));
    take("site", (v) => (form.site = v));
    take("hosts", (v) => (form.hosts = listOf(v)));
    take("free", (v) => (form.free = truthy(v)));
    take("setup", (v) => (form.setup = v.toLowerCase()));
    if (type !== "collection") for (const cells of g.cells) mergeBuild(form, cells);

    // A new collection in this same table may hold new items: they're checked without it and go in after it
    const parentInTable = form.parent && !found?.parent && groups.has(form.parent) && !locateItem(form.parent);
    const checked = checkResource(parentInTable ? { ...form, parent: "" } : form, found?.entry.id, found?.entry);
    if (!checked.ok) {
      errors.push({ rows: g.rows, id, message: checked.message });
      continue;
    }
    items.push({ id, action: found ? "update" : "create", type, name: form.name, form, previousId: found?.entry.id, existing: found?.entry, rows: g.rows });
  }
  return { items, errors };
}

/** Saves a checked plan: collections first (new items may go into them), then the rest, in the table's order. */
export function applyImport(plan: ImportPlan): { created: number; updated: number; errors: { id: string; message: string }[] } {
  let created = 0;
  let updated = 0;
  const errors: { id: string; message: string }[] = [];
  const ordered = [...plan.items.filter((i) => i.type === "collection"), ...plan.items.filter((i) => i.type !== "collection")];
  for (const item of ordered) {
    const checked = checkResource(item.form, item.previousId, item.existing);
    if (!checked.ok) {
      errors.push({ id: item.id, message: checked.message });
      continue;
    }
    saveResource(checked.entry, { previousId: item.previousId, parent: checked.parent });
    if (item.action === "create") created++;
    else updated++;
  }
  return { created, updated, errors };
}
