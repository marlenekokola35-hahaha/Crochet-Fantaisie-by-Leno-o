import { PageShell } from '@/components/shop/PageShell';
import type { Metadata } from 'next';
import Link from 'next/link';
import { JsonLd } from '@/components/shop/JsonLd';
import { SwashTitle } from '@/components/shop/SwashText';
import { ABOUT } from '@/content/about';
import { SEO } from '@/content/seo';
import { RESERVATION_ENABLED } from '@/lib/constants/features';
import { PUBLIC_ROUTES } from '@/lib/constants/routes';
import { absoluteUrl } from '@/lib/shop/seo';
import { getPublicSettings } from '@/server/services/catalog.queries';
import { cld } from '@/lib/cloudinary-static';

export const revalidate = 3600;
export const metadata: Metadata = { title: { absolute: SEO.about.title }, description: SEO.about.description, alternates: { canonical: PUBLIC_ROUTES.about } };

/** À propos (CDC §17.8) : mise en page éditoriale en deux colonnes, fond vert profond, un titre d'un mot par section. */
export default async function AboutPage() {
  const settings = await getPublicSettings();
  const url = absoluteUrl(PUBLIC_ROUTES.about);

  return (
    <PageShell kicker={ABOUT.pageTag.replace(/[()]/g, '')} title={ABOUT.pageTitle} intro={ABOUT.tagline}>
      <figure className="ed__figure">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={cld('/brand/lenoo-portrait.webp', { width: 720 })} alt="Portrait de Leno’o" width={360} height={640} decoding="async" />
      </figure>

      {ABOUT.sections.map((section) => (
        <section key={section.id} id={section.id} aria-labelledby={`${section.id}-title`}>
          <h2 id={`${section.id}-title`}><SwashTitle text={section.title} /></h2>
          {section.paragraphs.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
          {'figure' in section ? (
            <figure className="ed__figure">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={cld(section.figure.src, { width: 720 })} alt={section.figure.alt} width={360} height={640} loading="lazy" decoding="async" />
            </figure>
          ) : null}
        </section>
      ))}

      <section id="robes" aria-labelledby="robes-title">
        <h2 id="robes-title"><SwashTitle text={ABOUT.closing.title} /></h2>
        {ABOUT.closing.paragraphs.map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
        <p><em>{ABOUT.closing.signature}</em></p>
        <p>
          <Link href={RESERVATION_ENABLED ? '/collection' : PUBLIC_ROUTES.home}>
            {RESERVATION_ENABLED ? ABOUT.closing.ctaOpen : ABOUT.closing.ctaClosed}
          </Link>
        </p>
      </section>

      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'AboutPage',
          name: SEO.about.title,
          ...(url ? { url } : {}),
          about: { '@type': 'Organization', name: settings.storeName },
        }}
      />
    </PageShell>
  );
}
