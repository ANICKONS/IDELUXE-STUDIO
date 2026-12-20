import type { Metadata } from "next";
import { AuthForm } from "@/features/auth";

export const metadata: Metadata = { title: "Вход", robots: { index: false } };

/* The planet has gone below the screen on this page (features/backdrop/scene-config.ts → "space"):
   the card floats alone in open space, centred on the screen. */
export default function LoginPage() {
  return (
    <section className="flex min-h-dvh items-center justify-center px-4 pt-28 pb-12">
      <AuthForm />
    </section>
  );
}
