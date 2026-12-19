import { NextResponse, type NextRequest } from "next/server";
import { loginHref, resourceHref, routes } from "@/config/routes";
import type { OS } from "@/content/resource-taxonomy";
import { findDownload, recordDownload } from "@/features/resources/downloads.server";
import { canOpenResource } from "@/lib/access-rules";
import { consumeDailyQuota } from "@/lib/server/rate-limit";
import { getViewer } from "@/lib/server/session";
import { storageLink } from "@/lib/server/storage";

/*
 * GET /api/resources/download?item=<id>&build=<id>&os=win|mac — a «Ресурсы» file. The account must
 * be signed in and the item open to it (lib/access-rules.ts → canOpenResource); then the download
 * is written down (features/resources/downloads.server.ts) and the browser goes on to the file: a
 * presigned storage link for `s3://…` (15 minutes), otherwise the link itself. Anything wrong sends
 * back to the item's window on /resources, which explains (sign in, the plan, no file yet).
 */

/** Downloads an account may start a day: plenty for a person, a wall for a script. */
const DAILY_DOWNLOADS = 150;

const ID_RE = /^[a-z0-9][a-z0-9-]{0,79}$/;

const noStore = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" };

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams;
  const item = q.get("item") ?? "";
  const build = q.get("build") ?? "";
  const os = q.get("os") as OS;
  const back = (path: string) => NextResponse.redirect(new URL(path, request.url), { status: 303, headers: noStore });

  if (!ID_RE.test(item) || !ID_RE.test(build) || (os !== "win" && os !== "mac")) return back(routes.resources);
  const page = resourceHref(item);

  const viewer = await getViewer();
  if (!viewer) return back(loginHref(page));
  const target = findDownload(item, build, os);
  if (!target || !canOpenResource(viewer.access, target.entry)) return back(page);

  const url = storageLink(target.url) ?? (/^https:\/\//i.test(target.url) ? target.url : null);
  if (!url) {
    console.error(`[resources] «${item}» / ${build} / ${os}: the link is neither https nor a storage file (or storage isn't set up)`);
    return back(page);
  }
  if (!consumeDailyQuota(`download:${viewer.user.id}`, DAILY_DOWNLOADS).allowed) {
    return new NextResponse("Слишком много скачиваний за сутки. Попробуй завтра.", { status: 429, headers: { ...noStore, "Content-Type": "text/plain; charset=utf-8" } });
  }

  recordDownload(viewer.user.id, item, build, os);
  return NextResponse.redirect(url, { status: 302, headers: noStore });
}
