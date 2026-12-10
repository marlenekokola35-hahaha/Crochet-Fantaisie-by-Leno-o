import type { Metadata } from 'next';
import { LegalDocument } from '@/components/shop/LegalDocument';
import { TERMS_TEXTS_VALIDATED } from '@/content/legal-status';
import { TERMS_CGU_TITLE, termsCguSections, termsCguIntro } from '@/content/terms-pages';
import { PUBLIC_ROUTES } from '@/lib/constants/routes';
import { getLegalIdentity, getPublicSettings } from '@/server/services/catalog.queries';
import { getSiteInfo } from '@/server/services/site-info.service';

export const revalidate = 3600;
// Pas indexée tant que le texte n'est pas validé par la cliente et par un juriste (CDC §14.2, docs/CONFORMITE-LEGALE.md §8).
export const metadata: Metadata = {
  title: TERMS_CGU_TITLE,
  alternates: { canonical: PUBLIC_ROUTES.cgu },
  robots: TERMS_TEXTS_VALIDATED ? { index: true, follow: true } : { index: false, follow: true },
};

export default async function Page() {
  const [settings, identity, info] = await Promise.all([getPublicSettings(), getLegalIdentity(), getSiteInfo()]);
  return (
    <LegalDocument
      title={TERMS_CGU_TITLE}
      intro={termsCguIntro(settings.storeName)}
      sections={termsCguSections({ storeName: settings.storeName, rules: info.rules })}
      settings={settings}
      identity={{ storeName: settings.storeName, legalName: identity.legalName, address: identity.address, contactPhone: settings.contactPhone }}
      validated={TERMS_TEXTS_VALIDATED}
    />
  );
}
