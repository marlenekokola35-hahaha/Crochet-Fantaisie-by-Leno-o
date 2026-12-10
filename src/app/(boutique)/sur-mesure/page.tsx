import type { Metadata } from 'next';
import { ContentJsonLd } from '@/components/content/ContentParts';
import { CustomOrdersView } from '@/components/content/ContentViews';
import { whatsappHref } from '@/components/content/whatsapp';
import { customParcours } from '@/content/studio-pages';
import { breadcrumbJsonLd } from '@/lib/seo/content-json-ld';
import { contentPage, contentSiteUrl } from '@/lib/seo/content-pages';
import { contentMetadata } from '@/lib/seo/content-metadata';
import { getSiteInfo } from '@/server/services/site-info.service';

// Deux parcours distincts, jamais un même formulaire (D-37, RM-53) : chacun a son bouton et son message WhatsApp.
export const revalidate = 600;

const PAGE = contentPage('/sur-mesure');
export const metadata: Metadata = contentMetadata(PAGE);

export default async function CustomOrdersPage() {
  const info = await getSiteInfo();
  const [location, achat] = customParcours(info.rules);
  return (
    <>
      <ContentJsonLd data={breadcrumbJsonLd(contentSiteUrl(), [{ name: 'Accueil', path: '/' }, { name: PAGE.label, path: PAGE.path }])} />
      <CustomOrdersView rules={info.rules} hrefs={{ location: whatsappHref(info.whatsapp, location?.whatsappMessage ?? ''), achat: whatsappHref(info.whatsapp, achat?.whatsappMessage ?? '') }} />
    </>
  );
}
