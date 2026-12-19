import { routes } from "@/config/routes";
import { PromoView } from "@/features/admin";
import { adminMetadata, requireAdmin } from "@/features/admin/guard.server";
import { listPromoCodes } from "@/features/admin/promo.server";

export const generateMetadata = adminMetadata("Промокоды · Админка");

export default async function AdminPromoPage() {
  await requireAdmin(routes.admin.promo);
  return <PromoView codes={listPromoCodes()} />;
}
