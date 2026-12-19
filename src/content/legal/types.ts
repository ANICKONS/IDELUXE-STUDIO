/**
 * A legal document as data (rendered by features/legal/legal-document.tsx): sections and their
 * clauses, numbered by the renderer (1., 1.1., …), so inserting a clause never breaks the numbers.
 * In the text: ⟦…⟧ is a gap still to fill (config/legal.ts → gap), https://… becomes a link.
 */
export type Clause = string | { text: string; list: string[] };

export type LegalSection = {
  /** Anchor on the page (#refund), stable: other documents and the FAQ may link to it. */
  id: string;
  title: string;
  clauses: Clause[];
  /** A file to download after the clauses (the requisites): a button, not the details on the page. */
  file?: { href: string; label: string };
};

export type LegalDoc = {
  title: string;
  /** Under the title: what the document is in legal terms. */
  subtitle: string;
  /** Unnumbered paragraphs before the first section. */
  preamble: string[];
  sections: LegalSection[];
};
