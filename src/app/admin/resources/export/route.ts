import { NextResponse } from "next/server";
import { exportCsv } from "@/features/admin/resources-csv.server";
import { getViewer } from "@/lib/server/session";

/** GET /admin/resources/export — the whole «Ресурсы» catalog as a table (features/admin/resources-csv.server.ts). Admins only. */
export async function GET() {
  const viewer = await getViewer();
  if (!viewer?.access.admin) return new NextResponse("Not found", { status: 404 });
  const day = new Date(Date.now() + 3 * 3_600_000).toISOString().slice(0, 10);
  return new NextResponse(exportCsv(), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="ideluxe-resources-${day}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
