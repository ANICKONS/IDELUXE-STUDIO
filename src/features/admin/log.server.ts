import "server-only";
import { getDb } from "@/lib/server/db";
import type { Viewer } from "@/types/session";

/** What admins do in the panel, in the table `admin_log` (lib/server/db.ts): who, what, to whom, when. */

export type AdminAction =
  | "grant"
  | "revoke"
  | "promo.create"
  | "promo.disable"
  | "buyers.add"
  | "buyers.remove"
  | "lesson.create"
  | "lesson.update"
  | "lesson.delete"
  | "category.create"
  | "category.update"
  | "category.delete"
  | "resource.create"
  | "resource.update"
  | "resource.delete"
  | "resource.import";

export type LogEntry = {
  id: number;
  actorName: string | null;
  action: AdminAction;
  target: string | null;
  details: Record<string, unknown> | null;
  createdAt: number;
};

export function logAdmin(actor: Viewer, action: AdminAction, target: string | null, details?: Record<string, unknown>): void {
  getDb()
    .prepare("INSERT INTO admin_log (actor_id, actor_name, action, target, details, created_at) VALUES (?, ?, ?, ?, ?, ?)")
    .run(actor.user.id, actor.user.name, action, target, details ? JSON.stringify(details) : null, Date.now());
}

export function recentLog(limit = 20): LogEntry[] {
  const rows = getDb()
    .prepare("SELECT id, actor_name, action, target, details, created_at FROM admin_log ORDER BY id DESC LIMIT ?")
    .all(limit) as { id: number; actor_name: string | null; action: AdminAction; target: string | null; details: string | null; created_at: number }[];
  return rows.map((r) => ({
    id: r.id,
    actorName: r.actor_name,
    action: r.action,
    target: r.target,
    details: r.details ? (JSON.parse(r.details) as Record<string, unknown>) : null,
    createdAt: r.created_at,
  }));
}
