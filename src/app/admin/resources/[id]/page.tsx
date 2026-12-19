import { notFound } from "next/navigation";
import { adminResourceHref } from "@/config/routes";
import { ResourcePageView } from "@/features/admin";
import { adminMetadata, requireAdmin } from "@/features/admin/guard.server";
import { locateItem, resourceOptions, resourceToForm } from "@/features/admin/resources.server";

export const generateMetadata = adminMetadata("Ресурс · Админка");

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string }> };

export default async function AdminResourcePage({ params, searchParams }: Props) {
  const { id } = await params;
  await requireAdmin(adminResourceHref(id));
  const found = locateItem(id);
  if (!found) notFound();
  const { saved } = await searchParams;
  const notice = saved === "created" ? "Позиция создана." : saved === "moved" ? "Сохранено. Id изменён." : undefined;
  const { entry, parent } = found;
  return (
    <ResourcePageView
      key={id}
      title={entry.name}
      previousId={entry.id}
      initial={resourceToForm(entry, parent?.id ?? null)}
      options={resourceOptions()}
      collectionItems={"items" in entry ? entry.items.map((i) => ({ id: i.id, name: i.name })) : undefined}
      notice={notice}
    />
  );
}
