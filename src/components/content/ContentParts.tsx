import Link from 'next/link';
import type { ReactNode } from 'react';
import type { RentalFaqItem } from '@/content/rental-faq';
import type { HowStep, RuleItem } from '@/content/how-it-works';
import { jsonLdScript } from '@/lib/seo/content-json-ld';
import '@/styles/content-pages.css';
import { LegalHeader } from '@/components/shop/LegalHeader';
import { LoopVideo } from '@/components/shop/LoopVideo';
import { SwashTitle } from '@/components/shop/SwashText';

// Briques des pages de contenu (étape 8). Du HTML simple, sans JavaScript côté navigateur : les réponses de la FAQ sont des <details> natifs,
// donc lisibles et accessibles même quand le script ne charge pas (réseau mobile instable). Styles : `src/styles/content-pages.css`.

export interface Crumb {
  name: string;
  path: string;
}

export function ContentPage({ title, lead, crumb, children }: { title: string; lead?: string; crumb: Crumb; children: ReactNode }) {
  return (
    <main className="cf-content legal-page" id="contenu">
        <nav className="cf-crumbs" aria-label="Fil d’Ariane">
          <ol>
            <li>
              <Link href="/">Accueil</Link>
            </li>
            <li aria-current="page">{crumb.name}</li>
          </ol>
        </nav>
        <LegalHeader title={title} intro={lead} />
        <div className="cf-content__inner legal-body">{children}</div>
    </main>
  );
}

export function ContentSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="cf-section">
      <h2><SwashTitle text={title} /></h2>
      {children}
    </section>
  );
}

/** Vidéo d'une page de contenu (15 déc. 2026) : WebM lu depuis Cloudinary, muette et en boucle, d'un bord à l'autre sur téléphone. Styles : `content-pages.css`. */
export function ContentVideo({ name }: { name: 'sur-mesure' | 'photographes' }) {
  return (
    <div className="cf-video">
      <LoopVideo src={`/video/${name}.webm`} poster={`/video/${name}-poster.webp`} className="cf-video__el" />
    </div>
  );
}

export function StepList({ steps }: { steps: readonly HowStep[] }) {
  return (
    <ol className="cf-steps">
      {steps.map((step, index) => (
        <li key={step.title}>
          <span className="cf-steps__n" aria-hidden="true">
            {index + 1}
          </span>
          <div>
            <h3>{step.title}</h3>
            <p>{step.text}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

export function RuleCards({ items }: { items: readonly RuleItem[] }) {
  return (
    <div className="cf-rules">
      {items.map((item) => (
        <article key={item.title}>
          <h3>{item.title}</h3>
          <p>{item.text}</p>
        </article>
      ))}
    </div>
  );
}

export function FaqList({ items }: { items: readonly RentalFaqItem[] }) {
  return (
    <div className="cf-faq">
      {items.map((item) => (
        <details key={item.id} id={item.id} className="cf-faq__item" {...{ name: 'faq' }}>
          <summary>{item.question}</summary>
          <p>{item.answer}</p>
        </details>
      ))}
    </div>
  );
}

/** Bouton WhatsApp : absent si le numéro de Leno'o n'est pas renseigné (aucun lien cassé). */
export function WhatsAppButton({ href, children }: { href: string | null; children: ReactNode }) {
  if (!href) return null;
  return (
    <a className="cf-btn" href={href} target="_blank" rel="noopener noreferrer" data-track="whatsapp_page">
      {children}
    </a>
  );
}

export function LinkButton({ href, children, ghost = false }: { href: string; children: ReactNode; ghost?: boolean }) {
  return (
    <Link className={ghost ? 'cf-btn cf-btn--ghost' : 'cf-btn'} href={href}>
      {children}
    </Link>
  );
}

export function Notice({ children }: { children: ReactNode }) {
  return (
    <p className="cf-notice" role="note">
      {children}
    </p>
  );
}

export function ContentJsonLd({ data }: { data: Record<string, unknown> }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(data) }} />;
}
