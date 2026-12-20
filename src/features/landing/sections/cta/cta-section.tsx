import Link from "next/link";
import { ArrowRight, UserRoundPlus } from "lucide-react";
import { TelegramIcon } from "@/components/icons";
import { AppTile } from "@/components/ui/app-tile";
import { BackgroundVideo } from "@/components/ui/background-video";
import { landingVideos } from "@/config/media";
import { routes } from "@/config/routes";
import { site } from "@/config/site";

export function CtaSection() {
  return (
    <section data-scene="cta" className="section relative px-4">
      <div className="glass reveal relative mx-auto max-w-6xl overflow-hidden rounded-[2.5rem] px-6 py-16 text-center sm:px-12 sm:py-24">
        {/* «бэк», recoloured into the palette.
            -z-20 keeps the video under the glass rim (::before) but above the card background. */}
        <BackgroundVideo video={landingVideos.back} tone="duotone" className="absolute inset-0 -z-20" mediaClassName="opacity-75">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_60%_65%_at_50%_50%,rgb(var(--rgb-ink)/0.72),rgb(var(--rgb-ink)/0.3)_100%)]" />
        </BackgroundVideo>
        <div
          aria-hidden
          className="absolute inset-0 -z-10 bg-[radial-gradient(60%_80%_at_50%_0%,rgb(var(--rgb-accent)/0.12),transparent_70%)]"
        />
        <div aria-hidden className="pointer-events-none absolute -top-6 -left-6 hidden rotate-[-14deg] opacity-70 md:block">
          <AppTile code="Pr" size={96} />
        </div>
        <div aria-hidden className="pointer-events-none absolute -right-4 -bottom-6 hidden rotate-[12deg] opacity-70 md:block">
          <AppTile code="Ae" size={110} />
        </div>

        <h2 className="mx-auto max-w-3xl font-display text-3xl leading-tight font-semibold text-balance sm:text-5xl">
          Начни <span className="text-gradient">с бесплатного аккаунта</span>
        </h2>
        <p className="mx-auto mt-5 max-w-xl text-muted">Вводные туториалы и программы откроются сразу, без оплаты. Захочешь больше — выбери PACK, BASE или FULL.</p>
        <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Link href={routes.pricing} className="btn btn-primary btn-lg w-full sm:w-auto">
            Выбрать тариф <ArrowRight size={18} />
          </Link>
          <Link href={routes.login} className="btn btn-glass btn-lg w-full sm:w-auto">
            <UserRoundPlus size={18} /> Начать бесплатно
          </Link>
        </div>
        {/* On its own dark plate: the card's video runs bright behind this line */}
        <p className="mt-7 inline-flex items-center gap-2 rounded-full border border-white/10 bg-ink-950/75 px-4 py-2 text-sm text-fg/75 backdrop-blur-md">
          Есть вопрос?
          <a href={site.telegram.personal.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 font-semibold text-accent-soft transition hover:text-fg">
            <TelegramIcon size={14} /> Напиши IDELUXE
          </a>
        </p>
      </div>
    </section>
  );
}
