import { routes } from "@/config/routes";
import { offerDoc } from "@/content/legal/offer";
import { LegalDocument, legalMetadata } from "@/features/legal/legal-document";

const doc = offerDoc();

export const metadata = legalMetadata(doc);

export default function OfferPage() {
  return <LegalDocument doc={doc} path={routes.legal.offer} />;
}
