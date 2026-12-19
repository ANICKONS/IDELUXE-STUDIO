import { routes } from "@/config/routes";
import { StatsView } from "@/features/admin";
import { adminMetadata, requireAdmin } from "@/features/admin/guard.server";
import { statPeriods, statsReport, type StatPeriod } from "@/features/admin/stats.server";

export const generateMetadata = adminMetadata("Статистика · Админка");

type Props = { searchParams: Promise<{ p?: string | string[] }> };

/** /admin/stats?p=7|30|90|all (30 by default). */
export default async function AdminStatsPage({ searchParams }: Props) {
  await requireAdmin(routes.admin.stats);
  const raw = [(await searchParams).p].flat()[0] ?? "";
  const period: StatPeriod = (statPeriods as readonly string[]).includes(raw) ? (raw as StatPeriod) : "30";
  return <StatsView report={statsReport(period)} />;
}
