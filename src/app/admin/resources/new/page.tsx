import { routes } from "@/config/routes";
import { ResourcePageView } from "@/features/admin";
import { adminMetadata, requireAdmin } from "@/features/admin/guard.server";
import { emptyResource, type ResourceType } from "@/features/admin/resource-form";
import { resourceOptions } from "@/features/admin/resources.server";

export const generateMetadata = adminMetadata("Новая позиция · Админка");

type Props = { searchParams: Promise<{ type?: string; kind?: string; parent?: string }> };

const titles: Record<ResourceType, string> = { program: "Новая программа", addon: "Новая позиция", collection: "Новая коллекция" };

/** ?type=program|addon|collection, ?kind=plugin|extension, ?parent=<collection> (a new item inside it). */
export default async function AdminNewResourcePage({ searchParams }: Props) {
  await requireAdmin(routes.admin.newResource);
  const q = await searchParams;
  const type: ResourceType = q.type === "program" || q.type === "collection" ? q.type : "addon";
  const kind = q.kind === "extension" ? "extension" : "plugin";
  const options = resourceOptions();
  const parent = type === "addon" && options.collections.some((c) => c.id === q.parent && c.kind === kind) ? q.parent! : "";
  const title = type === "addon" ? (kind === "plugin" ? "Новый плагин" : "Новое расширение") : titles[type];
  return <ResourcePageView title={title} initial={emptyResource(type, kind, parent)} options={options} />;
}
