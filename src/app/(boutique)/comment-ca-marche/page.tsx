import type { Metadata } from 'next';
import { ContentJsonLd } from '@/components/content/ContentParts';
import { HowItWorksView } from '@/components/content/ContentViews';
import { whatsappHref } from '@/components/content/whatsapp';
import { PROCESS } from '@/content/process';
import { contentPage, contentSiteUrl } from '@/lib/seo/content-pages';
import { contentMetadata } from '@/lib/seo/content-metadata';
import { breadcrumbJsonLd } from '@/lib/seo/content-json-ld';
import { getSiteInfo } from '@/server/services/site-info.service';

// Étape 8 : les nombres (acompte, blocage, pénalité, restitution) viennent des réglages de la location ; la page se met à jour d'elle-même.
export const revalidate = 600;

const PAGE = contentPage('/comment-ca-marche');
export const metadata: Metadata = contentMetadata(PAGE);

export default async function HowItWorksPage() {
  const info = await getSiteInfo();
  return (
    <>
      <ContentJsonLd data={breadcrumbJsonLd(contentSiteUrl(), [{ name: 'Accueil', path: '/' }, { name: PAGE.label, path: PAGE.path }])} />
      <HowItWorksView
        rules={info.rules}
        whatsappHref={whatsappHref(info.whatsapp, 'Bonjour Leno’o, j’ai une question sur la location d’une robe.')}
        customHref={whatsappHref(info.whatsapp, PROCESS.custom.whatsappMessage)}
      />
    </>
  );
}
