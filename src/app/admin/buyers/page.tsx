import { routes } from "@/config/routes";
import { BuyersView } from "@/features/admin";
import { adminMetadata, requireAdmin } from "@/features/admin/guard.server";
import { activeBuyerChats, lateJoinCount, listPastBuyers, pastBuyerStats } from "@/lib/server/past-buyers";

export const generateMetadata = adminMetadata("Бывшие покупатели · Админка");

export default async function AdminBuyersPage() {
  await requireAdmin(routes.admin.buyers);
  return <BuyersView buyers={listPastBuyers()} stats={{ ...pastBuyerStats(), lateJoins: lateJoinCount() }} chats={activeBuyerChats()} />;
}
