import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { routes } from "@/config/routes";
import { adminMetadata, requireAdmin } from "@/features/admin/guard.server";
import { ResourcesImport } from "@/features/admin/resources-import";
import { AdminShell } from "@/features/admin/ui";

export const generateMetadata = adminMetadata("Импорт ресурсов · Админка");

/** What each column of the table means (features/admin/resources-csv.server.ts → COLUMNS). */
const columns = [
  { name: "type", hint: "program, plugin, extension или collection; нужен только новой позиции" },
  { name: "parent", hint: "id коллекции, в которой лежит позиция" },
  { name: "id", hint: "латиница через дефис: deep-glow. По нему позиция находится" },
  { name: "name · vendor", hint: "название и разработчик" },
  { name: "kind", hint: "у коллекции: plugin или extension" },
  { name: "category", hint: "light, effects, 3d, glitch, color, depth, retime, enhance, tracking, reframe, motion, presets, sound, workflow" },
  { name: "mark", hint: "монограмма на иконке, 1–3 знака" },
  { name: "program · role", hint: "у программы: ae, pr, me, ps, vg и для чего она" },
  { name: "os", hint: "win, mac или оба через запятую" },
  { name: "license", hint: "free, paid или subscription — как раздаёт разработчик" },
  { name: "site", hint: "сайт разработчика" },
  { name: "hosts", hint: "программы, где работает: ae, pr…" },
  { name: "free", hint: "«да» — открыт в бесплатном аккаунте" },
  { name: "setup", hint: "installer, module, manual, zxp или panel" },
  { name: "summary · about", hint: "строка под названием и описание" },
  { name: "build · build_label · build_hint", hint: "версия: id, название (2026, Deep Glow 2) и подпись (v26)" },
  { name: "win · mac", hint: "ссылки: https://… или s3://бакет/путь/файл.zip" },
];

export default async function AdminResourcesImportPage() {
  await requireAdmin(routes.admin.importResources);
  return (
    <AdminShell tab="resources" title="Импорт и экспорт" lead="Выгрузи каталог таблицей, заполни ссылки и новые позиции в Google Таблицах или Excel, загрузи обратно.">
      <Link href={routes.admin.resources} className="arrive -mt-1 inline-flex items-center gap-1 self-start text-[13px] font-semibold text-muted hover:text-fg [--i:3]">
        <ChevronLeft size={15} aria-hidden /> Все ресурсы
      </Link>
      <ResourcesImport exportHref={routes.admin.exportResources} columns={columns} />
    </AdminShell>
  );
}
