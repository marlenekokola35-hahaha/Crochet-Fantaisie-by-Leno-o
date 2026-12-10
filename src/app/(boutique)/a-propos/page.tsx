import type { Metadata } from 'next';
import Link from 'next/link';
import { JsonLd } from '@/components/shop/JsonLd';
import { EditorialSection } from '@/components/ui/EditorialSection';
import { ABOUT } from '@/content/about';
import { SEO } from '@/content/seo';
import { RESERVATION_ENABLED } from '@/lib/constants/features';
import { PUBLIC_ROUTES } from '@/lib/constants/routes';
import { absoluteUrl } from '@/lib/shop/seo';
import { getPublicSettings } from '@/server/services/catalog.queries';

export const revalidate = 3600;
export const metadata: Metadata = { title: { absolute: SEO.about.title }, description: SEO.about.description, alternates: { canonical: PUBLIC_ROUTES.about } };

/** À propos (CDC §17.8) : mise en page éditoriale en deux colonnes, fond vert profond, un titre d'un mot par section. */
export default async function AboutPage() {
  const settings = await getPublicSettings();
  const url = absoluteUrl(PUBLIC_ROUTES.about);

  return (
    <article className="ed-page">
      <EditorialSection id="about" as="h1" title={ABOUT.pageTitle} tag={ABOUT.pageTag}>
        <p className="ed__signature">{ABOUT.tagline}</p>
      </EditorialSection>

      {ABOUT.sections.map((section) => (
        <EditorialSection key={section.id} id={section.id} title={section.title}>
          {section.paragraphs.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
          {'figure' in section ? (
            <figure className="ed__figure">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={section.figure.src} alt={section.figure.alt} width={360} height={640} loading="lazy" decoding="async" />
            </figure>
          ) : null}
        </EditorialSection>
      ))}

      <EditorialSection id="robes" title={ABOUT.closing.title}>
        <p className="ed__signature">{ABOUT.closing.signature}</p>
        <Link className="ed__link" href={RESERVATION_ENABLED ? '/collection' : PUBLIC_ROUTES.home}>
          {RESERVATION_ENABLED ? ABOUT.closing.ctaOpen : ABOUT.closing.ctaClosed}
        </Link>
      </EditorialSection>

      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'AboutPage',
          name: SEO.about.title,
          ...(url ? { url } : {}),
          about: { '@type': 'Organization', name: settings.storeName },
        }}
      />
    </article>
  );
}
