import { routes } from "@/config/routes";
import { UsersView } from "@/features/admin";
import { adminMetadata, requireAdmin } from "@/features/admin/guard.server";
import { listUsers, userFilters, type UserFilter } from "@/features/admin/users.server";

export const generateMetadata = adminMetadata("Пользователи · Админка");

type Props = { searchParams: Promise<{ q?: string | string[]; f?: string | string[]; p?: string | string[] }> };

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default async function AdminUsersPage({ searchParams }: Props) {
  await requireAdmin(routes.admin.users);
  const params = await searchParams;
  const query = one(params.q).trim().slice(0, 100);
  const raw = one(params.f);
  const filter: UserFilter = (userFilters as readonly string[]).includes(raw) ? (raw as UserFilter) : "all";
  const page = Number.parseInt(one(params.p), 10) || 1;
  return <UsersView query={query} filter={filter} result={listUsers({ query, filter, page })} />;
}
