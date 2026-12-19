/**
 * Who runs IDELUXE and sells its plans, for the legal documents (content/legal), the footer
 * and the sign-in. Fill it in before payments open: the payment service checks these details on
 * the site. Until the required fields are set, the documents show the gaps highlighted (⟦ИНН⟧) and
 * a «Черновик» note, and the footer shows no requisites line.
 */

/** ИП, самозанятый (налог на профессиональный доход) or ООО. */
export type OperatorForm = "ip" | "npd" | "ooo";

export const operator = {
  form: "npd" as OperatorForm | null,
  /** ФИО полностью (ИП, самозанятый) или полное название (ООО). */
  name: "Жолдошов Дамир Куатбекович",
  inn: "505030090195",
  /** ОГРНИП (ИП) или ОГРН (ООО); самозанятому не нужен. */
  ogrn: "",
  /** Адрес для писем и претензий (почтовый). */
  address: "141195, Московская область, г. Фрязино, Полевая улица, д. 3",
  /** E-mail для обращений, претензий и запросов по персональным данным. */
  email: "damir2302225@gmail.com",
};

/**
 * Services that get personal data on the operator's behalf (the policy and the consent name them),
 * by name. Kinescope and the sign-in providers are fixed in the texts.
 */
export const processors = {
  /**
   * Where the site's server and database run. The server is abroad (Germany) by the owner's decision:
   * so the policy makes no claim about where the database is (152-ФЗ, ч. 5 ст. 18 — a known risk, PLAN.md).
   */
  // From the server's IP record (RIPE: Senko Digital LLC); the seller's name may differ
  hosting: "Senko Digital LLC",
  /** The payment service. */
  payments: "ЮKassa",
  /** The file storage the «Ресурсы» downloads come from (STORAGE_ENDPOINT). Empty: not chosen yet, the documents leave it out. */
  storage: "",
};

/** The edition of the documents: the date they apply from, e.g. «15 декабря 2026 г.». Set it when publishing. */
const legalEdition = "14 декабря 2026 г.";

/**
 * The version of the personal data consent a sign-in records (lib/server/consent.ts). Bump it
 * whenever the consent's text changes in substance: the new version is recorded on the next sign-in.
 */
export const CONSENT_VERSION = "1";
/** The sign-in page's checkbox leaves this cookie (its value: CONSENT_VERSION) for the provider's callback, 15 minutes. */
export const CONSENT_COOKIE = "idx_pd_consent";
export const CONSENT_COOKIE_MAX_AGE = 15 * 60;

/* ── For the texts ── */

/** A gap to fill: the documents render it highlighted (features/legal). */
const gap = (label: string) => `⟦${label}⟧`;

const or = (value: string, label: string) => value.trim() || gap(label);

/** The operator in one line, as the documents name it at the start. */
export function operatorTitle(): string {
  const name = or(operator.name, operator.form === "ooo" ? "название организации" : "ФИО");
  const inn = or(operator.inn, "ИНН");
  switch (operator.form) {
    case "ip":
      return `индивидуальный предприниматель ${name} (ИНН ${inn}, ОГРНИП ${or(operator.ogrn, "ОГРНИП")})`;
    case "npd":
      return `${name} (ИНН ${inn}), применяющий специальный налоговый режим «Налог на профессиональный доход»`;
    case "ooo":
      return `${name} (ИНН ${inn}, ОГРН ${or(operator.ogrn, "ОГРН")})`;
    default:
      return `${gap("ФИО или название и статус: ИП, самозанятый или ООО")} (ИНН ${inn})`;
  }
}

export const operatorEmail = () => or(operator.email, "e-mail");
export const operatorAddress = () => or(operator.address, "почтовый адрес");
export const processor = (key: keyof typeof processors, label: string) => or(processors[key], label);
export const edition = () => or(legalEdition, "дата");

/** The requisites as label/value pairs: the file the offer links to (app/legal/requisites). */
export function requisites(): { label: string; value: string }[] {
  const rows = [
    { label: operator.form === "ooo" ? "Организация" : "Исполнитель", value: or(operator.name, operator.form === "ooo" ? "название" : "ФИО") },
    {
      label: "Статус",
      value: operator.form === "ip" ? "Индивидуальный предприниматель" : operator.form === "npd" ? "Самозанятый (НПД)" : operator.form === "ooo" ? "Общество с ограниченной ответственностью" : gap("ИП, самозанятый или ООО"),
    },
    { label: "ИНН", value: or(operator.inn, "ИНН") },
  ];
  if (operator.form !== "npd") rows.push({ label: operator.form === "ooo" ? "ОГРН" : "ОГРНИП", value: or(operator.ogrn, operator.form === "ooo" ? "ОГРН" : "ОГРНИП") });
  rows.push({ label: "Адрес для писем", value: operatorAddress() }, { label: "E-mail", value: operatorEmail() });
  return rows;
}

/** All the required details are set: the documents are final, the footer shows the requisites. */
export function isLegalReady(): boolean {
  const o = operator;
  return Boolean(o.form && o.name.trim() && o.inn.trim() && (o.form === "npd" || o.ogrn.trim()) && o.address.trim() && o.email.trim() && legalEdition.trim() && processors.hosting.trim());
}
