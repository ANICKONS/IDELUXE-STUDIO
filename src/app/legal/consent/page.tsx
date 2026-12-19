import { routes } from "@/config/routes";
import { consentDoc } from "@/content/legal/consent";
import { LegalDocument, legalMetadata } from "@/features/legal/legal-document";

const doc = consentDoc();

export const metadata = legalMetadata(doc);

export default function ConsentPage() {
  return <LegalDocument doc={doc} path={routes.legal.consent} />;
}
