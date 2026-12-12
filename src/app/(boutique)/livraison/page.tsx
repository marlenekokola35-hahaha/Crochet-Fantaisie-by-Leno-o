import { PageShell } from '@/components/shop/PageShell';
import type { Metadata } from 'next';
import Link from 'next/link';
import { LIVRAISON } from '@/content/help-delivery';
import { contentPage } from '@/lib/seo/content-pages';
import { getPublicSettings } from '@/server/services/catalog.queries';

export const revalidate = 3600;
const page = contentPage('/livraison');
export const metadata: Metadata = { title: { absolute: page.title }, description: page.description, alternates: { canonical: page.path } };

export default async function LivraisonPage() {
  const settings = await getPublicSettings();
  return (
    <PageShell title={LIVRAISON.title} intro={LIVRAISON.lead}>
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
    </PageShell>
  );
}
