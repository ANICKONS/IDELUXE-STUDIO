import Link from "next/link";
import { Check, ChevronLeft, Minus } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { routes } from "@/config/routes";
import { revokeItem } from "@/features/admin/actions";
import { formatAgo, formatDateTime, itemLabel, planLabel, providerLabel, sourceLabel } from "@/features/admin/format";
import { ConfirmButton, GrantForm } from "@/features/admin/forms";
import { AdminShell, Card, Chip, Table, cell } from "@/features/admin/ui";
import type { UserDetail } from "@/features/admin/users.server";
import { cn } from "@/lib/utils";

/** /admin/users/<id>: who it is, what it owns (give or take back), its purchase history, codes and lessons. */
export function UserView({ user }: { user: UserDetail }) {
  const { access } = user;
  const owned = new Set(user.purchases.filter((p) => !p.revokedAt).map((p) => p.item));
  const parts = (["base", "pack"] as const).map((item) => ({ item, active: access[item], bought: owned.has(item) }));

  return (
    <AdminShell tab="users" title={user.name}>
      <Link href={routes.admin.users} className="arrive -mt-1 inline-flex items-center gap-1 self-start text-[13px] font-semibold text-muted hover:text-fg [--i:3]">
        <ChevronLeft size={15} aria-hidden /> Все пользователи
      </Link>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <Card index={3}>
          <div className="flex items-center gap-4">
            <Avatar name={user.name} src={user.avatarUrl} size={56} />
            <div className="min-w-0">
              <p className="truncate font-display text-xl font-semibold">{user.name}</p>
              <p className="truncate text-sm text-muted">{user.email ?? (user.telegramId ? `Telegram ${user.telegramId}` : "—")}</p>
            </div>
          </div>
          <dl className="mt-6 grid gap-x-6 gap-y-4 text-sm sm:grid-cols-2">
            <Row label="Вход">{user.providers.map((p) => providerLabel(p.provider)).join(", ") || "—"}</Row>
            <Row label="Аккаунт создан">{formatDateTime(user.createdAt)}</Row>
            <Row label="Был на сайте">{user.lastSeen ? `${formatAgo(user.lastSeen)} · ${formatDateTime(user.lastSeen)}` : "—"}</Row>
            <Row label="Активных сессий">{user.activeSessions}</Row>
            <Row label="Уроки">
              начато {user.lessons.started}, досмотрено {user.lessons.watched}
            </Row>
            <Row label="Id аккаунта">
              <span className="font-mono text-[12.5px] break-all text-fg/80">{user.id}</span>
            </Row>
            {user.telegramId && (
              <Row label="Telegram">
                <a href={`tg://user?id=${user.telegramId}`} className="font-mono text-accent-soft hover:text-fg">
                  {user.telegramId}
                </a>
              </Row>
            )}
          </dl>
        </Card>

        <Card title="Доступ" index={4}>
          {access.admin && (
            <p className="mb-4 rounded-2xl border border-accent/30 bg-accent/[0.07] px-4 py-3 text-[13px] leading-relaxed text-accent-soft">
              Администратор: открыто всё по настройкам сервера (ADMIN_EMAILS или TELEGRAM_ADMIN_IDS), без покупок.
            </p>
          )}
          <ul className="divide-y divide-white/[0.06]">
            {parts.map(({ item, active, bought }) => (
              <li key={item} className="flex items-center justify-between gap-4 py-3.5">
                <span className="flex items-center gap-3">
                  <span
                    aria-hidden
                    className={cn("inline-flex size-6 items-center justify-center rounded-full", active ? "bg-accent/15 text-accent" : "bg-white/5 text-dim")}
                  >
                    {active ? <Check size={14} strokeWidth={2.5} /> : <Minus size={14} />}
                  </span>
                  <span>
                    <span className="block text-sm font-semibold">{itemLabel[item]}</span>
                    <span className="block text-[12.5px] text-dim">{bought ? "Есть, навсегда" : active ? "Открыт как админу" : "Нет"}</span>
                  </span>
                </span>
                {bought && <ConfirmButton action={revokeItem} fields={{ userId: user.id, item }} label="Забрать" confirm="Забрать?" />}
              </li>
            ))}
          </ul>
          <div className="mt-6 border-t border-white/8 pt-6">
            <h3 className="label mb-4">Выдать тариф</h3>
            <GrantForm userId={user.id} />
          </div>
        </Card>
      </div>

      <Card title="История покупок" index={5}>
        <Table head={["Что", "Откуда", "Заметка", "Когда", "Статус"]} empty={user.purchases.length ? undefined : "Покупок и выдач нет."}>
          {user.purchases.map((p) => (
            <tr key={p.id}>
              <td className={cn(cell, "font-semibold")}>{itemLabel[p.item]}</td>
              <td className={cn(cell, "text-muted")}>{sourceLabel(p.source)}</td>
              <td className={cn(cell, "max-w-72 truncate text-muted")} title={p.note ?? undefined}>
                {p.note ?? "—"}
              </td>
              <td className={cn(cell, "whitespace-nowrap text-muted")}>{formatDateTime(p.createdAt)}</td>
              <td className={cell}>
                {p.revokedAt ? (
                  <span className="text-[12.5px] text-rose" title={formatDateTime(p.revokedAt)}>
                    Забран {formatDateTime(p.revokedAt)}
                    {p.revokedBy ? ` · ${p.revokedBy}` : ""}
                  </span>
                ) : (
                  <Chip tone="teal">Действует</Chip>
                )}
              </td>
            </tr>
          ))}
        </Table>
      </Card>

      {user.promos.length > 0 && (
        <Card title="Промокоды" index={6}>
          <ul className="divide-y divide-white/[0.05] text-sm">
            {user.promos.map((p) => (
              <li key={p.code} className="flex items-center justify-between gap-4 py-3">
                <span className="font-mono tracking-[0.08em] text-fg/90">{p.code}</span>
                <span className="text-muted">{planLabel[p.plan]}</span>
                <span className="text-[13px] text-dim">{formatDateTime(p.redeemedAt)}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </AdminShell>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-[12.5px] text-dim">{label}</dt>
      <dd className="mt-0.5 text-fg/90">{children}</dd>
    </div>
  );
}
