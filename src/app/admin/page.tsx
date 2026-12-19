import { routes } from "@/config/routes";
import { OverviewView } from "@/features/admin";
import { adminMetadata, requireAdmin } from "@/features/admin/guard.server";
import { recentLog } from "@/features/admin/log.server";
import { overviewStats } from "@/features/admin/overview.server";

export const generateMetadata = adminMetadata("Админка");

/** The owner's panel (features/admin): admins only, everyone else gets a 404. */
export default async function AdminPage() {
  await requireAdmin(routes.admin.overview);
  return <OverviewView stats={overviewStats()} log={recentLog()} />;
}
