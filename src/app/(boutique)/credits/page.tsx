import { SwashTitle } from '@/components/shop/SwashText';
import type { Metadata } from 'next';
import Link from 'next/link';
import { SEO } from '@/content/seo';
import { AKATECH_NAME, AKATECH_URL } from '@/lib/constants/credits';
import { PUBLIC_ROUTES } from '@/lib/constants/routes';
import { LegalHeader } from '@/components/shop/LegalHeader';
import '@/styles/credits.css';

// Page mince : pas dans le sitemap, pas indexée. Ne nomme que ce qui est confirmé (textes v1.0 : « Site réalisé par AKATech Studio »).
export const metadata: Metadata = { title: { absolute: SEO.credits.title }, description: SEO.credits.description, robots: { index: false, follow: true } };

const PARTS = [
  ['design', 'Design & direction artistique', 'Imaginer une identité visuelle élégante et cohérente, inspirée de l’univers artisanal de By Leno’o. Chaque choix graphique contribue à mettre en valeur les créations et à construire une expérience visuelle singulière.'],
  ['3d', 'Modélisation 3D & expérience immersive', 'Donner vie à une création emblématique de la marque à travers une robe modélisée en 3D. Une expérience interactive qui accompagne la navigation et révèle progressivement la pièce au fil du défilement.'],
  ['ux', 'Expérience utilisateur & développement', 'Concevoir une navigation fluide, intuitive et responsive, pensée pour faciliter la découverte des collections, la réservation des robes et les demandes de création sur mesure.'],
] as const;

export default function CreditsPage() {
  return (
    <div className="legal-page">
      <LegalHeader kicker="La conception derrière l’expérience" title="Crédits" />
      <div className="legal-body">
        <section aria-label="Présentation">
          <p>De l’idée à l’expérience numérique, Crochet Fantaisie by Leno’o a été imaginé, conçu et développé par AKATech Studio.</p>
          <p>Un projet qui associe direction artistique, création 3D et expérience utilisateur pour donner une nouvelle dimension à l’univers de Leno’o.</p>
        </section>
        <section className="credits-studio" aria-label={AKATECH_NAME}>
          <img src="/brand/akatech-logo.webp" alt="Logo AKATech Studio" width={160} height={176} />
          <p><strong>{AKATECH_NAME}</strong><br />Conception &amp; réalisation numérique<br />Côte d’Ivoire</p>
        </section>
        {PARTS.map(([id, title, text]) => (
          <section key={id} aria-labelledby={`section-${id}`}>
            <h2 id={`section-${id}`}><SwashTitle text={title} /></h2>
            <p>{text}</p>
          </section>
        ))}
        <section className="credits-studio" aria-label="Signature">
          <p><strong>{AKATECH_NAME}</strong><br />Innovation · Création · Qualité</p>
          <a className="btn" href={AKATECH_URL} target="_blank" rel="noopener noreferrer">
            Visiter AKATech Studio<span className="visually-hidden"> (s’ouvre dans un nouvel onglet)</span>
          </a>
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
