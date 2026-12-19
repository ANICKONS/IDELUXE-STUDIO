import { disablePromo } from "@/features/admin/actions";
import { formatDate, formatDateTime, planLabel } from "@/features/admin/format";
import { ConfirmButton, PromoCreateForm } from "@/features/admin/forms";
import type { PromoRow, PromoState } from "@/features/admin/promo.server";
import { AdminShell, Card, Chip, Table, cell } from "@/features/admin/ui";
import { cn } from "@/lib/utils";

const stateChip: Record<PromoState, { tone: "teal" | "plain" | "rose"; label: string }> = {
  active: { tone: "teal", label: "Действует" },
  used_up: { tone: "plain", label: "Использован" },
  expired: { tone: "rose", label: "Не действует" },
};

/**
 * /admin/promo: codes that give a plan for good (profile → «Промокод»). Each account uses a code
 * once; «Сколько аккаунтов» limits how many accounts in total.
 */
export function PromoView({ codes }: { codes: PromoRow[] }) {
  return (
    <AdminShell tab="promo" title="Промокоды" lead="Код открывает тариф навсегда. Человек вводит его в профиле, каждый аккаунт — один раз.">
      <div className="grid gap-5 lg:grid-cols-[21rem_minmax(0,1fr)]">
        <Card title="Новый код" index={3} className="self-start">
          <PromoCreateForm />
        </Card>

        <Card title="Все коды" index={4}>
          <Table head={["Код", "Тариф", "Использован", "Срок", "Статус", ""]} empty={codes.length ? undefined : "Кодов пока нет."}>
            {codes.map((c) => (
              <tr key={c.code}>
                <td className={cell} title={`Создан ${formatDateTime(c.createdAt)}`}>
                  <span className="block font-mono text-[13px] tracking-[0.06em] whitespace-nowrap text-fg/90">{c.code}</span>
                  {c.note && <span className="block max-w-48 truncate text-[12.5px] text-dim">{c.note}</span>}
                </td>
                <td className={cn(cell, "whitespace-nowrap")}>{planLabel[c.plan]}</td>
                <td className={cn(cell, "text-muted tabular-nums")}>
                  {c.uses}
                  {c.maxUses !== null ? ` из ${c.maxUses}` : " · без ограничения"}
                </td>
                <td className={cn(cell, "whitespace-nowrap text-muted")}>{c.expiresAt ? `до ${formatDate(c.expiresAt)}` : "бессрочно"}</td>
                <td className={cell}>
                  <Chip tone={stateChip[c.state].tone}>{stateChip[c.state].label}</Chip>
                </td>
                <td className={cn(cell, "text-right")}>
                  {c.state === "active" && <ConfirmButton action={disablePromo} fields={{ code: c.code }} label="Отключить" confirm="Отключить?" />}
                </td>
              </tr>
            ))}
          </Table>
        </Card>
      </div>
    </AdminShell>
  );
}
