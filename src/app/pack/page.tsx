import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { loginHref, routes } from "@/config/routes";
import { PackView } from "@/features/pack";
import { can } from "@/lib/access-rules";
import { getViewer } from "@/lib/server/session";

export const metadata: Metadata = { title: "IDX PACK", robots: { index: false } };

/**
 * IDX PACK of an account that owns it (features/pack): its modules to download. Only with PACK
 * (or FULL, or admin): without a session — the sign-in page, back here afterwards (proxy.ts sends
 * there too); signed in without the pack — the plans. The space camera hangs the planet on the
 * left (features/backdrop/scene-config.ts → "packPage").
 */
export default async function PackPage() {
  const viewer = await getViewer();
  if (!viewer) redirect(loginHref(routes.pack));
  if (!can(viewer.access, "pack")) redirect(routes.pricing);
  return <PackView />;
}
