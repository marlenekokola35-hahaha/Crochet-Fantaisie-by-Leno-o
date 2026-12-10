import type { Metadata } from 'next';
import { ContentJsonLd } from '@/components/content/ContentParts';
import { ContactView } from '@/components/content/ContentViews';
import { whatsappHref } from '@/components/content/whatsapp';
import { CONTACT } from '@/content/studio-pages';
import { breadcrumbJsonLd, localBusinessJsonLd } from '@/lib/seo/content-json-ld';
import { contentPage, contentSiteUrl } from '@/lib/seo/content-pages';
import { contentMetadata } from '@/lib/seo/content-metadata';
import { getSiteInfo } from '@/server/services/site-info.service';

// Le formulaire de contact de Meëra existe : `ContactForm` (`@/components/shop/ContactForm`, propriété `whatsappHref`), route `POST /api/v1/contact`,
// interrupteur `CONTACT_FORM_ENABLED`. Il n'est volontairement PAS branché ici : il envoie un courriel par Resend, et les e-mails ne sont pas encore configurés
// (plan maj 8, lot Resend). Pour l'afficher : `<ContactView links={…} form={CONTACT_FORM_ENABLED ? <ContactForm whatsappHref={…} /> : undefined} />`.
export const revalidate = 600;

const PAGE = contentPage('/contact');
export const metadata: Metadata = contentMetadata(PAGE);

export default async function ContactPage() {
  const info = await getSiteInfo();
  const siteUrl = contentSiteUrl();
  const socials = [
    { label: 'Instagram', href: info.instagramUrl },
    { label: 'TikTok', href: info.tiktokUrl },
    { label: 'Facebook', href: info.facebookUrl },
  ].filter((social): social is { label: string; href: string } => social.href !== null);
  return (
    <>
      <ContentJsonLd data={breadcrumbJsonLd(siteUrl, [{ name: 'Accueil', path: '/' }, { name: PAGE.label, path: PAGE.path }])} />
      <ContentJsonLd data={localBusinessJsonLd({ siteUrl, name: info.storeName, city: info.city, sameAs: socials.map((social) => social.href) })} />
      <ContactView links={{ whatsappHref: whatsappHref(info.whatsapp, CONTACT.whatsappMessage), socials, email: info.contactEmail, phone: info.contactPhone }} />
    </>
  );
}
