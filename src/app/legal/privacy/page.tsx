import { routes } from "@/config/routes";
import { privacyDoc } from "@/content/legal/privacy";
import { LegalDocument, legalMetadata } from "@/features/legal/legal-document";

const doc = privacyDoc();

export const metadata = legalMetadata(doc);

export default function PrivacyPage() {
  return <LegalDocument doc={doc} path={routes.legal.privacy} />;
}
