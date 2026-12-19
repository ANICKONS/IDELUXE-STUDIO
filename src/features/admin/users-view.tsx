import Form from "next/form";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { adminUserHref, routes } from "@/config/routes";
import { formatAgo, formatDate, formatDateTime, providerLabel } from "@/features/admin/format";
import { AdminShell, Card, Chip, Table, cell } from "@/features/admin/ui";
import type { UserFilter, UserRow } from "@/features/admin/users.server";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";

const filterLabels: Record<UserFilter, string> = { all: "Все", base: "С BASE", pack: "С PACK", free: "Без покупок" };

function listHref({ q, f, p }: { q: string; f: UserFilter; p?: number }): string {
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (f !== "all") params.set("f", f);
  if (p && p > 1) params.set("p", String(p));
  const s = params.toString();
  return s ? `${routes.admin.users}?${s}` : routes.admin.users;
}

/** /admin/users: search (name, e-mail, Telegram id), what they own, newest first, 50 a page. */
export function UsersView({
  query,
  filter,
  result,
}: {
  query: string;
  filter: UserFilter;
  result: { rows: UserRow[]; total: number; page: number; pages: number; now: number };
}) {
  const { now } = result;
  return (
    <AdminShell tab="users" title="Пользователи">
      <Card
        index={3}
        title={`${formatNumber(result.total)} ${query || filter !== "all" ? "найдено" : "всего"}`}
        aside={
          <div className="flex flex-wrap items-center gap-3">
            <ul className="inline-flex rounded-full border border-white/8 bg-ink-950/40 p-1">
              {(Object.keys(filterLabels) as UserFilter[]).map((f) => (
                <li key={f}>
                  <Link
                    href={listHref({ q: query, f })}
                    aria-current={f === filter ? "true" : undefined}
                   
                    className={cn(
                      "inline-flex h-8 items-center rounded-full border px-3 text-[12.5px] font-semibold transition-colors",
                      f === filter ? "border-white/14 bg-white/[0.09] text-fg" : "border-transparent text-fg/65 hover:text-fg",
                    )}
                  >
                    {filterLabels[f]}
                  </Link>
                </li>
              ))}
            </ul>
            <Form action={routes.admin.users} className="relative">
              {filter !== "all" && <input type="hidden" name="f" value={filter} />}
              <Search size={16} aria-hidden className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-dim" />
              <input
                name="q"
                type="search"
                defaultValue={query}
                maxLength={100}
                autoComplete="off"
                spellCheck={false}
                placeholder="Имя, почта или Telegram id"
                aria-label="Поиск аккаунта"
                className="field h-10 w-72 rounded-full pr-4 pl-10 text-sm"
              />
            </Form>
          </div>
        }
      >
        <Table head={["Аккаунт", "Вход", "Доступ", "Создан", "Был на сайте"]} empty={result.rows.length ? undefined : "Никого не нашлось."}>
          {result.rows.map((u) => (
            <tr key={u.id} className="transition-colors hover:bg-white/[0.025]">
              <td className={cell}>
                <Link href={adminUserHref(u.id)} className="flex min-w-0 items-center gap-3">
                  <Avatar name={u.name} src={u.avatarUrl} size={34} />
                  <span className="min-w-0">
                    <span className="block truncate font-semibold text-fg">{u.name}</span>
                    <span className="block truncate text-[12.5px] text-dim">{u.email ?? (u.telegramId ? `Telegram ${u.telegramId}` : "—")}</span>
                  </span>
                </Link>
              </td>
              <td className={cn(cell, "text-[13px] text-muted")}>{u.providers.map(providerLabel).join(", ") || "—"}</td>
              <td className={cell}>
                <span className="flex flex-wrap gap-1.5">
                  {u.admin ? (
                    <Chip tone="accent">Админ</Chip>
                  ) : (
                    <>
                      {u.base && <Chip tone="accent">BASE</Chip>}
                      {u.pack && <Chip tone="teal">PACK</Chip>}
                      {!u.base && !u.pack && <span className="text-[13px] text-dim">Бесплатный</span>}
                    </>
                  )}
                </span>
              </td>
              <td className={cn(cell, "text-[13px] whitespace-nowrap text-muted")} title={formatDateTime(u.createdAt)}>
                {formatDate(u.createdAt)}
              </td>
              <td className={cn(cell, "text-[13px] whitespace-nowrap text-muted")} title={u.lastSeen ? formatDateTime(u.lastSeen) : undefined}>
                {u.lastSeen ? formatAgo(u.lastSeen, now) : "—"}
              </td>
            </tr>
          ))}
        </Table>

        {result.pages > 1 && (
          <nav aria-label="Страницы" className="mt-5 flex items-center justify-between gap-4">
            <PageLink href={result.page > 1 ? listHref({ q: query, f: filter, p: result.page - 1 }) : null}>
              <ChevronLeft size={16} aria-hidden /> Назад
            </PageLink>
            <span className="text-[13px] text-dim tabular-nums">
              {result.page} из {result.pages}
            </span>
            <PageLink href={result.page < result.pages ? listHref({ q: query, f: filter, p: result.page + 1 }) : null}>
              Дальше <ChevronRight size={16} aria-hidden />
            </PageLink>
          </nav>
        )}
      </Card>
    </AdminShell>
  );
}

function PageLink({ href, children }: { href: string | null; children: React.ReactNode }) {
  if (!href) return <span className="btn btn-glass btn-sm pointer-events-none opacity-40">{children}</span>;
  return (
    <Link href={href} className="btn btn-glass btn-sm">
      {children}
    </Link>
  );
}
