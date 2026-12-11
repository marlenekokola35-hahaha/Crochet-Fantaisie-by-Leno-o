import type { Metadata } from 'next';
import Link from 'next/link';
import { LIVRAISON } from '@/content/help-delivery';
import { contentPage } from '@/lib/seo/content-pages';
import { getPublicSettings } from '@/server/services/catalog.queries';
import { SwashTitle } from '@/components/shop/SwashText';

export const revalidate = 3600;
const page = contentPage('/livraison');
export const metadata: Metadata = { title: { absolute: page.title }, description: page.description, alternates: { canonical: page.path } };

export default async function LivraisonPage() {
  const settings = await getPublicSettings();
  return (
    <article className="container section page-narrow" aria-labelledby="livraison-title">
      <h1 id="livraison-title"><SwashTitle text={LIVRAISON.title} /></h1>
      <p className="lead">{LIVRAISON.lead}</p>
      <ul>
        {LIVRAISON.points.map((point) => (
          <li key={point}>{point}</li>
        ))}
      </ul>
      <p>{LIVRAISON.returnNote} <Link href="/conditions-de-location">Voir les conditions</Link></p>
      {settings.whatsappLink && (
        <p>
          <a className="btn" href={settings.whatsappLink} target="_blank" rel="noopener noreferrer" data-track="whatsapp_page">{LIVRAISON.cta}</a>
        </p>
      )}
    </article>
  );
}
