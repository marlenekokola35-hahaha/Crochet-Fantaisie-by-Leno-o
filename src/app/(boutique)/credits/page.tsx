import { SwashTitle } from '@/components/shop/SwashText';
import type { Metadata } from 'next';
import Link from 'next/link';
import { SEO } from '@/content/seo';
import { AKATECH_NAME, AKATECH_URL } from '@/lib/constants/credits';
import { PUBLIC_ROUTES } from '@/lib/constants/routes';
import { LegalHeader } from '@/components/shop/LegalHeader';

// Page mince : pas dans le sitemap, pas indexée. Ne nomme que ce qui est confirmé (textes v1.0 : « Site réalisé par AKATech Studio »).
export const metadata: Metadata = { title: { absolute: SEO.credits.title }, description: SEO.credits.description, robots: { index: false, follow: true } };

export default function CreditsPage() {
  return (
    <div className="legal-page">
      <LegalHeader kicker="Réalisation du site" title="Crédits" />
      <div className="legal-body">
        <section aria-labelledby="section-conception">
          <h2 id="section-conception"><SwashTitle text="Conception du site" /></h2>
          <p>
            Site créé par{' '}
            <a href={AKATECH_URL} target="_blank" rel="noopener noreferrer">
              {AKATECH_NAME}
              <span className="visually-hidden"> (s’ouvre dans un nouvel onglet)</span>
            </a>
            .
          </p>
        </section>
        <p className="legal-body__back">
          <Link className="btn" href={PUBLIC_ROUTES.home}>
            Retour à l’accueil
          </Link>
        </p>
      </div>
    </div>
  );
}
