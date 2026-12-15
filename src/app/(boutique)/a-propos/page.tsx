import { CrochetBackdrop } from '@/components/about/CrochetBackdrop';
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
import '@/styles/a-propos.css';

export const revalidate = 3600;
export const metadata: Metadata = { title: { absolute: SEO.about.title }, description: SEO.about.description, alternates: { canonical: PUBLIC_ROUTES.about } };

/** À propos (CDC §17.8) : fond vert profond, un titre d'un mot par section, photos épinglées en alternance et crochet 3D en fond. */
export default async function AboutPage() {
  const settings = await getPublicSettings();
  const url = absoluteUrl(PUBLIC_ROUTES.about);

  return (
    <div className="apropos">
      <CrochetBackdrop />
      <PageShell kicker={ABOUT.pageTag.replace(/[()]/g, '')} title={ABOUT.pageTitleSwash} intro={ABOUT.tagline}>
      {ABOUT.sections.map((section) => {
        const photo = (
          <figure className="ed__figure apropos__photo">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={cld(section.figure.src, { width: 720 })} alt={section.figure.alt} width={360} height={640} loading={section.id === 'passion' ? 'eager' : 'lazy'} decoding="async" />
          </figure>
        );
        return (
          <section key={section.id} id={section.id} className={`apropos__section apropos__section--${section.side}`} aria-labelledby={`${section.id}-title`}>
            {/* Téléphone : le portrait de la fondatrice ouvre la page ; les autres photos suivent leur texte. */}
            {section.id === 'passion' ? photo : null}
            <div className="apropos__text">
              {section.paragraphs.map((paragraph, index) => (
                <div key={paragraph} className="apropos__beat">
                  {index === 0 ? <h2 id={`${section.id}-title`}><SwashTitle text={section.title} /></h2> : null}
                  <p>{paragraph}</p>
                </div>
              ))}
            </div>
            {section.id === 'passion' ? null : photo}
          </section>
        );
      })}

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
    </div>
  );
}
