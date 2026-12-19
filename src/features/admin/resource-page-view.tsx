import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { routes } from "@/config/routes";
import { ResourceEditor } from "@/features/admin/resource-editor";
import type { ResourceForm, ResourceOptions } from "@/features/admin/resource-form";
import { AdminShell } from "@/features/admin/ui";

/** /admin/resources/new and /admin/resources/<id>: the panel's frame around the editor. */
export function ResourcePageView({
  title,
  previousId,
  initial,
  options,
  collectionItems,
  notice,
}: {
  title: string;
  previousId?: string;
  initial: ResourceForm;
  options: ResourceOptions;
  collectionItems?: { id: string; name: string }[];
  notice?: string;
}) {
  return (
    <AdminShell tab="resources" title={title}>
      <Link href={routes.admin.resources} className="arrive -mt-1 inline-flex items-center gap-1 self-start text-[13px] font-semibold text-muted hover:text-fg [--i:3]">
        <ChevronLeft size={15} aria-hidden /> Все ресурсы
      </Link>
      <ResourceEditor initial={initial} previousId={previousId} options={options} collectionItems={collectionItems} notice={notice} />
    </AdminShell>
  );
}
