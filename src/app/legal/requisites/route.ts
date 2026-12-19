import { edition, requisites } from "@/config/legal";
import { env } from "@/config/env";
import { routes } from "@/config/routes";

/*
 * The operator's requisites as a text file (the offer's last section links here instead of showing
 * them as a table): built from config/legal.ts, so it never goes out of date. Kept out of search
 * engines. UTF-8 with a BOM and Windows line ends: opens right in Notepad too.
 */

export const dynamic = "force-static";

export function GET() {
  const lines = [
    "Реквизиты Исполнителя — IDELUXE",
    env.siteUrl,
    "",
    ...requisites().map((r) => `${r.label}: ${r.value}`),
    "",
    `Публичная оферта: ${env.siteUrl}${routes.legal.offer}`,
    `Редакция документов от ${edition()}`,
  ];
  return new Response(`\ufeff${lines.join("\r\n")}\r\n`, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Content-Disposition": `attachment; filename="IDELUXE-requisites.txt"; filename*=UTF-8''${encodeURIComponent("IDELUXE — реквизиты.txt")}`,
      "X-Robots-Tag": "noindex",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
