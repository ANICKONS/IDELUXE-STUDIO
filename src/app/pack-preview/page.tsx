// TEMPORARY: design preview of /pack without signing in. Delete after review.
// ?s=open — downloads on; ?s=none — an account without the pack (sent to the plans, like /pack does).
import { notFound, redirect } from "next/navigation";
import { routes } from "@/config/routes";
import { PackView } from "@/features/pack";

export default async function PackPreview({ searchParams }: { searchParams: Promise<{ s?: string }> }) {
  if (process.env.NODE_ENV !== "development") notFound();
  const { s } = await searchParams;
  if (s === "none") redirect(routes.pricing);
  return <PackView downloads={s === "open"} />;
}
