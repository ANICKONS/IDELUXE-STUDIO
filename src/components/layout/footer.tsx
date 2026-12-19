import Link from "next/link";
import { Mail } from "lucide-react";
import { DiscordIcon, LogoMark, TelegramIcon } from "@/components/icons";
import { operator } from "@/config/legal";
import { HashLink } from "@/components/layout/hash-link";
import { FooterNav } from "@/components/layout/footer-nav";
import { FOOTER_ID } from "@/components/layout/layout-ids";
import { footerContacts, footerNav, legalNav } from "@/config/navigation";
import { anchorHref, landingAnchors, routes } from "@/config/routes";
import { site, hasDiscord } from "@/config/site";
import { NewYearSnowCap, NewYearStockings } from "@/features/new-year";

/**
 * A glass band across the whole width at the bottom of every page. Its content lines up with the
 * landing's blocks (72rem × --landing-zoom, styles/base.css). Desktop: the side padding keeps the
 * assistant's launcher (fixed, bottom-right) clear of the text; phones: an empty strip at the bottom.
 * The seller's details aren't repeated here: they are in the offer and its requisites file.
 */
export function Footer() {
  const year = new Date().getFullYear();

  return (
    // overflow-x-clip: the band's glass rim reaches a pixel past the screen's edge (a horizontal
    // scrollbar); clip, not hidden, keeps the snow above the top edge visible
    <footer id={FOOTER_ID} className="relative mt-24 overflow-x-clip">
      <div className="glass relative rounded-t-[1.75rem] rounded-b-none border-x-0 border-b-0 px-5 pt-9 pb-24 sm:px-8 lg:rounded-t-[2.25rem] lg:px-24 lg:pb-7">
        {/* New Year theme (features/new-year): the band as a mantelpiece, snow on top, two stockings on its edge */}
        <NewYearStockings className="right-8 sm:right-12 lg:right-28" />
        <NewYearSnowCap variant="soft" lumps={48} seed={11} />
        <div className="mx-auto max-w-[calc(72rem*var(--landing-zoom))]">
          <div className="grid gap-8 md:grid-cols-[1.4fr_1fr_1fr_1.2fr]">
            <div>
              <HashLink href={anchorHref(landingAnchors.top)} className="inline-flex items-center gap-2.5">
                <LogoMark height={19} />
                <span className="font-display text-base font-semibold tracking-[0.08em]">{site.name}</span>
              </HashLink>
              <p className="mt-4 max-w-xs text-sm leading-relaxed text-muted">
                Платформа монтажёра IDELUXE: разборы эффектов, пак материалов и ассистент — в одном месте.
              </p>
            </div>

            {footerNav.map((column) => (
              <FooterNav key={column.title} title={column.title} links={column.links} guestOnly={column.guestOnly} />
            ))}

            <div>
              <h2 className="font-display text-sm font-semibold text-fg">Связь</h2>
              <ul className="mt-3 space-y-2">
                {footerContacts.map((c) => (
                  <li key={c.handle}>
                    <a
                      href={c.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 text-sm text-muted transition hover:text-fg"
                    >
                      <TelegramIcon size={15} className="text-accent" />
                      {c.handle}
                    </a>
                  </li>
                ))}
                {operator.email && (
                  <li>
                    <a href={`mailto:${operator.email}`} className="inline-flex items-center gap-2 text-sm text-muted transition hover:text-fg">
                      <Mail size={15} className="text-accent" aria-hidden />
                      {operator.email}
                    </a>
                  </li>
                )}
                {hasDiscord && (
                <li>
                  <a
                    href={site.discord.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 text-sm text-muted transition hover:text-fg"
                  >
                    <DiscordIcon size={15} className="text-accent" />
                    {site.discord.hint}
                  </a>
                </li>
                )}
              </ul>
              <p className="mt-3 text-xs text-dim">По всем вопросам — в личные сообщения{operator.email ? " или на почту" : ""}.</p>
            </div>
          </div>

          <div className="mt-8 flex flex-col gap-4 border-t border-white/6 pt-5 text-xs text-dim md:flex-row md:items-center md:justify-between">
            <p>
              © {year} {site.name}. Все права защищены.
            </p>
            <ul className="flex flex-wrap gap-x-5 gap-y-2">
              {legalNav.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="transition hover:text-muted">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          {/* On every page: not a course (the offer, section «Это не курсы и не обучение»), then the trademarks */}
          <p className="mt-3 text-xs leading-relaxed text-dim">
            {site.name} — не онлайн-школа и не курсы: здесь авторские разборы эффектов и материалы для монтажа, без обучения, аттестации и
            гарантий результата.{" "}
            <Link href={`${routes.legal.offer}#not-a-course`} className="underline underline-offset-2 transition hover:text-muted">
              Подробнее в оферте
            </Link>
          </p>
          <p className="mt-2 text-xs leading-relaxed text-dim">
            Adobe, After Effects, Premiere Pro, Media Encoder — товарные знаки Adobe Inc. Vegas Pro — товарный знак MAGIX. Проект
            не аффилирован с правообладателями.
          </p>
        </div>
      </div>
    </footer>
  );
}
