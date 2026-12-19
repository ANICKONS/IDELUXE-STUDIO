import { routes } from "@/config/routes";
import { ResourcesView } from "@/features/admin";
import { adminMetadata, requireAdmin } from "@/features/admin/guard.server";
import { resourcesForList } from "@/features/admin/resources.server";
import { storageEnabled } from "@/lib/server/storage";

export const generateMetadata = adminMetadata("Ресурсы · Админка");

export default async function AdminResourcesPage() {
  await requireAdmin(routes.admin.resources);
  return <ResourcesView lists={resourcesForList()} storage={storageEnabled()} />;
}
