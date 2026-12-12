import type { Metadata } from 'next';
import { ContentJsonLd } from '@/components/content/ContentParts';
import { DressShowcase } from '@/components/shop/DressShowcase';
import { PhotographersView } from '@/components/content/ContentViews';
import { whatsappHref } from '@/components/content/whatsapp';
import { PHOTOGRAPHERS } from '@/content/studio-pages';
import { breadcrumbJsonLd } from '@/lib/seo/content-json-ld';
import { contentPage, contentSiteUrl } from '@/lib/seo/content-pages';
import { contentMetadata } from '@/lib/seo/content-metadata';
import { getSiteInfo } from '@/server/services/site-info.service';

// Aucun tarif affiché : les formules photographe n'ont pas de montants confirmés (CDC §14.1-5). La demande passe par WhatsApp.
export const revalidate = 600;

const PAGE = contentPage('/photographes');
export const metadata: Metadata = contentMetadata(PAGE);

export default async function PhotographersPage() {
  const info = await getSiteInfo();
  return (
    <>
      <ContentJsonLd data={breadcrumbJsonLd(contentSiteUrl(), [{ name: 'Accueil', path: '/' }, { name: PAGE.label, path: PAGE.path }])} />
      <PhotographersView
        whatsappHref={whatsappHref(info.whatsapp, PHOTOGRAPHERS.whatsappMessage)}
        showcase={<DressShowcase title="Les robes pour vos séances" lead="Touchez une robe pour ouvrir sa fiche et voir ses disponibilités." />}
      />
    </>
  );
}
