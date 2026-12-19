import "server-only";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { loginHref } from "@/config/routes";
import { getViewer } from "@/lib/server/session";
import type { Viewer } from "@/types/session";

/*
 * Who may use /admin: accounts with `access.admin` (ADMIN_EMAILS, TELEGRAM_ADMIN_IDS), checked on
 * the server for every page and every action. A layout isn't enough: it isn't re-rendered when
 * moving between the panel's pages, and a server action is a public endpoint of its own.
 */

/** A page of /admin: the admin, or the sign-in page (no session), or a plain 404 (not an admin: the panel isn't advertised). */
export async function requireAdmin(path: string): Promise<Viewer> {
  const viewer = await getViewer();
  if (!viewer) redirect(loginHref(path));
  if (!viewer.access.admin) notFound();
  return viewer;
}

const NOINDEX = { index: false, follow: false };

/**
 * A panel page's metadata: its title for an admin, the 404's for anyone else. Next renders a page's
 * metadata even when the page itself answers 404, and «Админка» in the tab would give the panel away.
 */
export function adminMetadata(title: string): () => Promise<Metadata> {
  return async () => {
    const viewer = await getViewer();
    return { title: viewer?.access.admin ? title : "Страница не найдена", robots: NOINDEX };
  };
}

/** An action of /admin: the admin, or null if the caller isn't one (any more). */
export async function adminOrNull(): Promise<Viewer | null> {
  const viewer = await getViewer();
  return viewer?.access.admin ? viewer : null;
}
