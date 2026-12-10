import type { Metadata } from 'next';
import { rentalFaqItems } from '@/content/rental-faq';
import { ContentJsonLd } from '@/components/content/ContentParts';
import { FaqView } from '@/components/content/ContentViews';
import { whatsappHref } from '@/components/content/whatsapp';
import { breadcrumbJsonLd, faqPageJsonLd } from '@/lib/seo/content-json-ld';
import { contentPage, contentSiteUrl } from '@/lib/seo/content-pages';
import { contentMetadata } from '@/lib/seo/content-metadata';
import { getSiteInfo } from '@/server/services/site-info.service';

export const revalidate = 600;

const PAGE = contentPage('/faq');
export const metadata: Metadata = contentMetadata(PAGE);

export default async function FaqPage() {
  const info = await getSiteInfo();
  const items = rentalFaqItems(info.rules);
  return (
    <>
      <ContentJsonLd data={breadcrumbJsonLd(contentSiteUrl(), [{ name: 'Accueil', path: '/' }, { name: PAGE.label, path: PAGE.path }])} />
      <ContentJsonLd data={faqPageJsonLd(items)} />
      <FaqView items={items} whatsappHref={whatsappHref(info.whatsapp, 'Bonjour Leno’o, j’ai une question sur la location de robes.')} />
    </>
  );
}
