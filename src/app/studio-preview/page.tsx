// TEMPORARY: design preview of «Мой IDX» without signing in (the way into /pack). Delete after review.
// ?pack=1 — an account with IDX PACK; without it — a free account.
import { notFound } from "next/navigation";
import { Dashboard } from "@/features/account";

export default async function StudioPreview({ searchParams }: { searchParams: Promise<{ pack?: string }> }) {
  if (process.env.NODE_ENV !== "development") notFound();
  const { pack } = await searchParams;
  return (
    <Dashboard
      viewer={{
        user: { id: "preview", name: "Превью", email: "", avatarUrl: null, telegramId: null },
        access: { pack: pack === "1", base: false, admin: false },
      }}
      learn={{ total: 0, watched: 0, sections: [], streak: 0, resume: null }}
    />
  );
}
