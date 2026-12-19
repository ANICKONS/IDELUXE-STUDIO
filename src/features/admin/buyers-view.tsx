import { removeBuyer } from "@/features/admin/actions";
import { formatDate, formatDateTime } from "@/features/admin/format";
import { BuyersAddForm, ConfirmButton } from "@/features/admin/forms";
import { AdminShell, Card, Chip, Stat, Table, cell } from "@/features/admin/ui";
import { formatNumber } from "@/lib/format";
import type { BuyerChat, PastBuyer } from "@/lib/server/past-buyers";
import { cn } from "@/lib/utils";

type BuyerRow = PastBuyer & { source: string; addedAt: number; code: string | null; usedAt: number | null };

const sourceNames: Record<string, string> = { group: "проверка в группе", manual: "вручную в боте", file: "файлом в боте", admin: "админка" };

/**
 * /admin/buyers: those who bought IDX PACK before the site (lib/server/past-buyers.ts). The bot
 * puts people here itself when it finds them in the buyers' group; here they're added by hand.
 */
export function BuyersView({
  buyers,
  stats,
  chats,
}: {
  buyers: BuyerRow[];
  stats: { buyers: number; codes: number; used: number; lateJoins: number };
  chats: BuyerChat[];
}) {
  return (
    <AdminShell
      tab="buyers"
      title="Бывшие покупатели"
      lead="Купившие IDX PACK раньше получают в боте личный код −50 % на новый пак. Бот сам добавляет тех, кого находит в группе покупателей; здесь можно добавить вручную."
    >
      <Card index={3}>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Stat label="В списке" value={formatNumber(stats.buyers)} />
          <Stat label="Получили код" value={formatNumber(stats.codes)} />
          <Stat label="Использовали код" value={formatNumber(stats.used)} hint="Когда заработает оплата" />
          <Stat label="Вступили в группу позже бота" value={formatNumber(stats.lateJoins)} hint="Скидку не получают" />
        </div>
        <p className="mt-5 text-[13px] text-muted">
          {chats.length ? (
            <>
              Группа покупателей:{" "}
              {chats.map((c, i) => (
                <span key={c.chatId}>
                  {i > 0 && ", "}
                  <span className="text-fg/90">{c.title ?? c.chatId}</span>
                  {!c.isAdmin && <span className="text-rose"> (бот не админ)</span>}
                </span>
              ))}
            </>
          ) : (
            <span className="text-rose">Бот ещё не добавлен в группу покупателей.</span>
          )}
        </p>
      </Card>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)]">
        <Card title="Добавить" index={4} className="self-start">
          <BuyersAddForm />
        </Card>

        <Card title={`Список · ${formatNumber(buyers.length)}`} index={5}>
          <Table head={["Telegram", "Имя", "Откуда", "Добавлен", "Код −50 %", ""]} empty={buyers.length ? undefined : "Список пуст."}>
            {[...buyers].reverse().map((b) => (
              <tr key={b.id}>
                <td className={cell}>
                  <span className="block font-mono text-[13px] text-fg/90">{b.id}</span>
                  {b.username && (
                    <a href={`https://t.me/${encodeURIComponent(b.username)}`} target="_blank" rel="noopener noreferrer" className="text-[12.5px] text-accent-soft hover:text-fg">
                      @{b.username}
                    </a>
                  )}
                </td>
                <td className={cn(cell, "max-w-44 truncate text-muted")}>{b.name ?? "—"}</td>
                <td className={cn(cell, "text-[13px] text-muted")}>{sourceNames[b.source] ?? b.source}</td>
                <td className={cn(cell, "text-[13px] whitespace-nowrap text-muted")} title={formatDateTime(b.addedAt)}>
                  {formatDate(b.addedAt)}
                </td>
                <td className={cell}>
                  {b.code ? (
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[12.5px] text-fg/85">{b.code}</span>
                      {b.usedAt && <Chip tone="teal">Использован</Chip>}
                    </span>
                  ) : (
                    <span className="text-[13px] text-dim">Не запрашивал</span>
                  )}
                </td>
                <td className={cn(cell, "text-right")}>
                  <ConfirmButton action={removeBuyer} fields={{ telegramId: String(b.id) }} label="Убрать" confirm="Убрать?" />
                </td>
              </tr>
            ))}
          </Table>
        </Card>
      </div>
    </AdminShell>
  );
}
