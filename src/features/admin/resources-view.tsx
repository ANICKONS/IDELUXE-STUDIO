import Link from "next/link";
import { ArrowDown, ArrowUp, CornerDownRight, FileSpreadsheet, Plus } from "lucide-react";
import { AppTile } from "@/components/ui/app-tile";
import { adminNewResourceHref, adminResourceHref, routes } from "@/config/routes";
import { moveResourceAction } from "@/features/admin/resource-actions";
import type { ListedItem } from "@/features/admin/resources.server";
import { AdminShell, Card, Chip, Table, cell } from "@/features/admin/ui";
import { OsGlyph } from "@/features/resources/glyphs";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";

/**
 * /admin/resources: the catalog as it stands — programs, plugins, extensions (collections with
 * their items under them), each in its order (↑ ↓), how many download links are filled in, how
 * many downloads each had.
 */
export function ResourcesView({ lists, storage }: { lists: { programs: ListedItem[]; plugins: ListedItem[]; extensions: ListedItem[] }; storage: boolean }) {
  const groups = [
    { title: "Программы", items: lists.programs, add: [{ label: "Программа", href: adminNewResourceHref("program") }] },
    {
      title: "Плагины",
      items: lists.plugins,
      add: [
        { label: "Плагин", href: adminNewResourceHref("addon", "plugin") },
        { label: "Коллекция", href: adminNewResourceHref("collection", "plugin") },
      ],
    },
    {
      title: "Расширения",
      items: lists.extensions,
      add: [
        { label: "Расширение", href: adminNewResourceHref("addon", "extension") },
        { label: "Коллекция", href: adminNewResourceHref("collection", "extension") },
      ],
    },
  ];
  const all = [...lists.programs, ...lists.plugins, ...lists.extensions].flatMap((i) => (i.items ? i.items : [i]));
  const missing = all.filter((i) => i.links.filled === 0).length;

  return (
    <AdminShell
      tab="resources"
      title="Ресурсы"
      lead="Порядок здесь — порядок «Популярные» на сайте. Ссылки на скачивание не попадают на страницу: сайт проверяет доступ и только потом отдаёт файл."
    >
      <div className="arrive flex flex-wrap items-center justify-between gap-4 [--i:3]">
        <Link href={routes.admin.importResources} className="btn btn-glass btn-md">
          <FileSpreadsheet size={17} aria-hidden /> Импорт и экспорт таблицей
        </Link>
        <span className="text-[13px] text-dim">
          Без ссылок: {formatNumber(missing)} из {formatNumber(all.length)}
          {storage ? " · хранилище подключено" : " · хранилище не подключено: ссылки s3:// не работают"}
        </span>
      </div>

      {groups.map((g, gi) => (
        <Card
          key={g.title}
          title={`${g.title} · ${g.items.length}`}
          index={4 + gi}
          aside={
            <div className="flex flex-wrap gap-2">
              {g.add.map((a) => (
                <Link key={a.label} href={a.href} className="btn btn-glass btn-sm">
                  <Plus size={15} aria-hidden /> {a.label}
                </Link>
              ))}
            </div>
          }
        >
          <Table head={["Позиция", "Системы", "Ссылки", "Скачивания", ""]} empty={g.items.length ? undefined : "Пока пусто."}>
            {g.items.map((item, i) => (
              <Rows key={item.id} item={item} first={i === 0} last={i === g.items.length - 1} />
            ))}
          </Table>
        </Card>
      ))}
    </AdminShell>
  );
}

function Rows({ item, first, last }: { item: ListedItem; first: boolean; last: boolean }) {
  return (
    <>
      <Row item={item} first={first} last={last} />
      {item.items?.map((child, i) => (
        <Row key={child.id} item={child} first={i === 0} last={i === item.items!.length - 1} nested />
      ))}
      {item.form === "collection" && (
        <tr>
          <td colSpan={5} className={cn(cell, "pt-0")}>
            <Link href={adminNewResourceHref("addon", item.kind === "extension" ? "extension" : "plugin", item.id)} className="ml-12 inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-accent-soft hover:text-fg">
              <Plus size={14} aria-hidden /> В «{item.name}»
            </Link>
          </td>
        </tr>
      )}
    </>
  );
}

function Row({ item, first, last, nested = false }: { item: ListedItem; first: boolean; last: boolean; nested?: boolean }) {
  const { filled, slots } = item.links;
  return (
    <tr className="transition-colors hover:bg-white/[0.025]">
      <td className={cell}>
        <Link href={adminResourceHref(item.id)} className={cn("flex min-w-0 items-center gap-3", nested && "pl-6")}>
          {nested && <CornerDownRight size={14} aria-hidden className="shrink-0 text-dim" />}
          {item.code ? <AppTile code={item.code} size={34} /> : <AppTile mark={item.mark ?? "?"} tint={item.tint ?? "200 196 188"} size={34} />}
          <span className="min-w-0">
            <span className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-fg">{item.name}</span>
              {item.form === "module" && <Chip>Модуль</Chip>}
              {item.form === "collection" && <Chip>Коллекция</Chip>}
              {item.free && item.kind !== "program" && item.form !== "collection" && <Chip tone="teal">Бесплатно</Chip>}
            </span>
            {item.vendor && <span className="block truncate text-[12.5px] text-dim">{item.vendor}</span>}
          </span>
        </Link>
      </td>
      <td className={cn(cell, "text-muted")}>
        <span className="flex gap-1.5">
          {item.os.map((o) => (
            <OsGlyph key={o} os={o} size={13} />
          ))}
        </span>
      </td>
      <td className={cn(cell, "text-[13px] whitespace-nowrap tabular-nums")}>
        {slots === 0 ? (
          <span className="text-dim">—</span>
        ) : (
          <span className={filled === 0 ? "text-rose" : filled < slots ? "text-accent-soft" : "text-teal"}>
            {filled} из {slots}
          </span>
        )}
      </td>
      <td className={cn(cell, "text-[13px] whitespace-nowrap text-muted tabular-nums")} title="Всего · за 30 дней">
        {formatNumber(item.downloads.total)}
        {item.downloads.month > 0 && <span className="text-dim"> · {formatNumber(item.downloads.month)} за месяц</span>}
      </td>
      <td className={cn(cell, "text-right")}>
        <form action={moveResourceAction} className="inline-flex gap-1">
          <input type="hidden" name="id" value={item.id} />
          <button type="submit" name="dir" value="up" disabled={first} aria-label={`«${item.name}» выше`} className="btn btn-glass size-8 rounded-xl p-0 disabled:opacity-30">
            <ArrowUp size={15} aria-hidden />
          </button>
          <button type="submit" name="dir" value="down" disabled={last} aria-label={`«${item.name}» ниже`} className="btn btn-glass size-8 rounded-xl p-0 disabled:opacity-30">
            <ArrowDown size={15} aria-hidden />
          </button>
        </form>
      </td>
    </tr>
  );
}
