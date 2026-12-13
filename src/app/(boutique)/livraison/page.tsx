import type { Metadata } from 'next';
import { DeliveryView } from '@/components/content/ContentViews';
import { contentPage } from '@/lib/seo/content-pages';
import { getPublicSettings } from '@/server/services/catalog.queries';

export const revalidate = 3600;
const page = contentPage('/livraison');
export const metadata: Metadata = { title: { absolute: page.title }, description: page.description, alternates: { canonical: page.path } };

export default async function LivraisonPage() {
  const settings = await getPublicSettings();
  return <DeliveryView whatsappHref={settings.whatsappLink} />;
}
