import type { Metadata } from "next";
import Link from "next/link";
import { Download, FileText, TriangleAlert } from "lucide-react";
import { env } from "@/config/env";
import { edition, isLegalReady } from "@/config/legal";
import { legalNav } from "@/config/navigation";
import type { Clause, LegalDoc } from "@/content/legal/types";

/** ⟦a gap⟧ or a link: the two things a clause's text may carry besides words. */
const TOKEN = /(⟦[^⟧]+⟧|https?:\/\/[^\s,;)»]+[^\s,;)».:])/g;

/** A clause's text: gaps highlighted, links clickable (this site's own as client-side links). */
function Rich({ text }: { text: string }) {
  return (
    <>
      {text.split(TOKEN).map((part, i) => {
        if (i % 2 === 0) return part;
        if (part.startsWith("⟦")) {
          return (
            <mark key={i} className="rounded-md bg-amber/15 px-1 text-amber">
              {part.slice(1, -1)}
            </mark>
          );
        }
        const own = part.startsWith(env.siteUrl);
        const href = own ? part.slice(env.siteUrl.length) || "/" : part;
        const cls = "break-words text-accent-soft underline decoration-accent/30 underline-offset-2 transition hover:decoration-accent";
        return own ? (
          <Link key={i} href={href} className={cls}>
            {part}
          </Link>
        ) : (
          <a key={i} href={href} target="_blank" rel="noopener noreferrer" className={cls}>
            {part}
          </a>
        );
      })}
    </>
  );
}

function ClauseBody({ clause }: { clause: Clause }) {
  if (typeof clause === "string") return <Rich text={clause} />;
  return (
    <>
      <Rich text={clause.text} />
      <ul className="mt-2 space-y-1.5">
        {clause.list.map((item, i) => (
          <li key={i} className="relative pl-4">
            <span aria-hidden className="absolute top-[0.7em] left-0 size-1 rounded-full bg-accent/70" />
            <Rich text={item} />
          </li>
        ))}
      </ul>
    </>
  );
}

/** Page metadata of a document; drafts (details not filled yet) stay out of search engines. */
export function legalMetadata(doc: LegalDoc): Metadata {
  return {
    title: doc.title,
    description: `${doc.title} IDELUXE: ${doc.subtitle.toLowerCase()}.`,
    ...(isLegalReady() ? {} : { robots: { index: false, follow: true } }),
  };
}

/**
 * A legal document (content/legal): the title and its edition, the contents, then the numbered
 * sections — section «1.», clauses «1.1.» — and the other documents. While the operator's details
 * aren't filled in (config/legal.ts), a note says it's a draft and the gaps are highlighted.
 */
export function LegalDocument({ doc, path }: { doc: LegalDoc; path: string }) {
  const draft = !isLegalReady();
  const others = legalNav.filter((l) => l.href !== path);
  return (
    <section className="px-4 pt-32 pb-8 sm:pt-36">
      <article className="mx-auto max-w-3xl">
        <header className="px-1">
          {/* Phones: sized so «конфиденциальности» fits a line (the display face is wide) */}
          <h1 className="arrive font-display text-[clamp(1.5rem,6.9vw,2rem)] leading-[1.1] font-semibold tracking-tight text-balance break-words hyphens-auto [--i:1] sm:text-5xl">
            {doc.title}
          </h1>
          <p className="arrive mt-3 max-w-2xl leading-relaxed text-pretty text-muted [--i:2]">{doc.subtitle}</p>
          <p className="arrive mt-2 text-[13px] text-dim [--i:2]">
            Редакция от <Rich text={edition()} />
          </p>
        </header>

        {draft && (
          <p className="arrive mt-6 flex items-start gap-3 rounded-2xl border border-amber/30 bg-amber/10 px-4 py-3.5 text-[13.5px] leading-relaxed text-fg/90 [--i:3]">
            <TriangleAlert size={17} aria-hidden className="mt-0.5 shrink-0 text-amber" />
            <span>
              Черновик. Документ вступит в силу, когда здесь появятся реквизиты и дата редакции. Выделено то, что ещё не заполнено.
            </span>
          </p>
        )}

        <nav aria-label="Содержание" className="glass arrive mt-6 rounded-[1.75rem] p-5 sm:p-6 [--i:3]">
          <p className="label">Содержание</p>
          <ol className="mt-3 grid gap-x-6 gap-y-1.5 text-[14px] sm:grid-cols-2">
            {doc.sections.map((s, i) => (
              <li key={s.id}>
                <a href={`#${s.id}`} className="group inline-flex gap-2 text-muted transition hover:text-fg">
                  <span className="w-5 shrink-0 font-mono text-[12px] leading-[1.6] text-dim tabular-nums group-hover:text-accent-soft">{i + 1}.</span>
                  {s.title}
                </a>
              </li>
            ))}
          </ol>
        </nav>

        <div className="glass arrive mt-6 rounded-[2rem] px-5 py-7 sm:px-10 sm:py-10 [--i:4]">
          <div className="space-y-3 text-[15px] leading-relaxed text-fg/90">
            {doc.preamble.map((p, i) => (
              <p key={i}>
                <Rich text={p} />
              </p>
            ))}
          </div>

          {doc.sections.map((s, i) => (
            <section key={s.id} id={s.id} aria-labelledby={`${s.id}-title`} className="mt-10 scroll-mt-28">
              <h2 id={`${s.id}-title`} className="font-display text-xl font-semibold tracking-tight text-fg sm:text-[1.4rem]">
                <span className="mr-2 text-accent-soft">{i + 1}.</span>
                {s.title}
              </h2>
              <ol className="mt-4 space-y-3 text-[15px] leading-relaxed text-muted">
                {s.clauses.map((c, k) => (
                  <li key={k} className="grid grid-cols-[2.6rem_minmax(0,1fr)] gap-1">
                    <span className="pt-px font-mono text-[12.5px] leading-relaxed text-dim tabular-nums">
                      {i + 1}.{k + 1}.
                    </span>
                    <div>
                      <ClauseBody clause={c} />
                    </div>
                  </li>
                ))}
              </ol>
              {s.file && (
                <a href={s.file.href} download className="btn btn-glass btn-sm mt-5 ml-[2.85rem]">
                  <Download size={14} aria-hidden /> {s.file.label}
                </a>
              )}
            </section>
          ))}
        </div>

        {others.length > 0 && (
          <nav aria-label="Другие документы" className="arrive mt-6 flex flex-wrap gap-2 px-1 [--i:5]">
            {others.map((l) => (
              <Link key={l.href} href={l.href} className="btn btn-glass btn-sm">
                <FileText size={14} aria-hidden /> {l.label}
              </Link>
            ))}
          </nav>
        )}
      </article>
    </section>
  );
}
