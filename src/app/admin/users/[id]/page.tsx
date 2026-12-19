import { notFound } from "next/navigation";
import { adminUserHref } from "@/config/routes";
import { UserView } from "@/features/admin";
import { adminMetadata, requireAdmin } from "@/features/admin/guard.server";
import { userDetail } from "@/features/admin/users.server";

export const generateMetadata = adminMetadata("Аккаунт · Админка");

type Props = { params: Promise<{ id: string }> };

export default async function AdminUserPage({ params }: Props) {
  const { id } = await params;
  await requireAdmin(adminUserHref(id));
  const user = userDetail(id.slice(0, 64));
  if (!user) notFound();
  return <UserView user={user} />;
}
