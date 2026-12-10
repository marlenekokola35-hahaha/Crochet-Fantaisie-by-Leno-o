import type { Metadata } from 'next';
import { ContentJsonLd } from '@/components/content/ContentParts';
import { ConditionsView } from '@/components/content/ContentViews';
import { breadcrumbJsonLd } from '@/lib/seo/content-json-ld';
import { contentPage, contentSiteUrl } from '@/lib/seo/content-pages';
import { contentMetadata } from '@/lib/seo/content-metadata';
import { getSiteInfo } from '@/server/services/site-info.service';

// ❓ Texte provisoire tant que la cliente n'a pas fourni le sien (`RENTAL_TERMS_REVIEWED`, CDC §14.1-10) : la page affiche un bandeau « en cours de validation ».
export const revalidate = 600;

const PAGE = contentPage('/conditions-de-location');
export const metadata: Metadata = contentMetadata(PAGE);

export default async function ConditionsPage() {
  const info = await getSiteInfo();
  return (
    <>
      <ContentJsonLd data={breadcrumbJsonLd(contentSiteUrl(), [{ name: 'Accueil', path: '/' }, { name: PAGE.label, path: PAGE.path }])} />
      <ConditionsView rules={info.rules} />
    </>
  );
}
