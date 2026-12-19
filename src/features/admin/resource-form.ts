/*
 * The «Ресурсы» editor's form as it travels from the browser to the server action: one shape for a
 * program, an add-on (plugin or extension, single or module) and a collection, every field as typed.
 * Turned into a catalog entry only on the server (features/admin/resources.server.ts → checkResource).
 * Shared by both sides, so nothing here may touch the server.
 */

export type ResourceType = "program" | "addon" | "collection";

export type BuildRow = { id: string; label: string; hint: string; win: string; mac: string };

export type ResourceForm = {
  type: ResourceType;
  id: string;
  name: string;
  vendor: string;
  summary: string;
  about: string;
  /** Program: which one of the site's programs it is, its tile, what it's for. */
  programId: string;
  code: string;
  role: string;
  /** Add-on and collection. */
  kind: "plugin" | "extension";
  mark: string;
  category: string;
  /** Program and add-on. */
  os: ("win" | "mac")[];
  license: string;
  site: string;
  /** Add-on. */
  hosts: string[];
  free: boolean;
  setup: string;
  /** The collection it's in ("" — on its own). */
  parent: string;
  /** A program's versions or an add-on's variants; an add-on with one row "main" stores just its links. */
  builds: BuildRow[];
  /** A module's contents. */
  contents: { name: string; note: string }[];
};

export type ResourceOptions = {
  categories: { value: string; label: string }[];
  collections: { id: string; name: string; kind: "plugin" | "extension" }[];
  /** STORAGE_* are set: `s3://` links work. */
  storage: boolean;
};

export const SETUPS = [
  { value: "", label: "По умолчанию" },
  { value: "installer", label: "Установщик" },
  { value: "module", label: "Установщик модуля" },
  { value: "manual", label: "Копирование в папку Adobe" },
  { value: "zxp", label: "Пакет .zxp" },
  { value: "panel", label: "Панель ScriptUI" },
] as const;

export const LICENSES = [
  { value: "", label: "Не указан" },
  { value: "free", label: "Бесплатно" },
  { value: "paid", label: "Платная лицензия" },
  { value: "subscription", label: "По подписке" },
] as const;

export const PROGRAM_IDS = [
  { value: "ae", label: "After Effects", code: "Ae" },
  { value: "pr", label: "Premiere Pro", code: "Pr" },
  { value: "me", label: "Media Encoder", code: "Me" },
  { value: "ps", label: "Photoshop", code: "Ps" },
  { value: "vg", label: "Vegas Pro", code: "Vg" },
] as const;

export const ITEM_ID_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** A build's id from its label: «Deep Glow 2» → "deep-glow-2", «2026» → "2026". */
export function buildId(label: string): string {
  return label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
}

export function emptyResource(type: ResourceType, kind: "plugin" | "extension" = "plugin", parent = ""): ResourceForm {
  return {
    type,
    id: "",
    name: "",
    vendor: "",
    summary: "",
    about: "",
    programId: "ae",
    code: "Ae",
    role: "",
    kind,
    mark: "",
    category: "effects",
    os: ["win", "mac"],
    license: "",
    site: "",
    hosts: ["ae"],
    free: false,
    setup: "",
    parent,
    builds: type === "program" ? [{ id: "", label: "2026", hint: "", win: "", mac: "" }] : [{ id: "main", label: "", hint: "", win: "", mac: "" }],
    contents: [],
  };
}
