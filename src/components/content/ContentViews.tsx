import Link from 'next/link';
import type { ReactNode } from 'react';
import { CONDITIONS_UNDER_REVIEW, rentalConditions } from '@/content/rental-conditions';
import type { RentalFaqItem } from '@/content/rental-faq';
import { howItWorksSteps, rulesToKnow } from '@/content/how-it-works';
import { ProcessBlock } from '@/components/landing/ProcessBlock';
import type { SiteRules } from '@/content/site-rules';
import { CONTACT, PHOTOGRAPHERS, customParcours } from '@/content/studio-pages';
import { contentPage } from '@/lib/seo/content-pages';
import { ContentPage, ContentSection, FaqList, LinkButton, Notice, RuleCards, StepList, WhatsAppButton } from './ContentParts';

// Les six pages de contenu, sans accès aux données : tout arrive par les propriétés. Les pages (`src/app/(boutique)/…/page.tsx`) lisent la base,
// posent les métadonnées et les données structurées, puis affichent la vue. C'est ce qui rend les vues testables sans serveur.

const crumbOf = (path: Parameters<typeof contentPage>[0]) => ({ name: contentPage(path).label, path });

export function HowItWorksView({ rules, whatsappHref }: { rules: SiteRules; whatsappHref: string | null }) {
  return (
    <ContentPage title="Comment ça marche" lead="Deux façons de vivre l’élégance du crochet : acheter une création ou louer une robe. Leno’o vous accompagne à chaque étape." crumb={crumbOf('/comment-ca-marche')}>
      {/* 12 déc. 2026 : les deux parcours de Leno'o (achat, location), animés, ouvrent la page (ProcessBlock). Les huit étapes de la location restent
          dessous : elles portent les règles tirées des réglages (délai d'option, remboursement…), jamais écrites en dur. */}
      <ContentSection title="Les parcours">
        <ProcessBlock embedded customHref={whatsappHref} />
      </ContentSection>
      <ContentSection title="La location en détail">
        <StepList steps={howItWorksSteps(rules)} />
      </ContentSection>
      <ContentSection title="Les règles à connaître">
        <RuleCards items={rulesToKnow(rules)} />
        <p className="cf-more">
          Le détail figure dans les <Link href="/conditions-de-location">conditions de location</Link> et dans la <Link href="/faq">foire aux questions</Link>.
        </p>
      </ContentSection>
      <div className="cf-actions">
        <LinkButton href="/collection">Découvrir la collection</LinkButton>
        <WhatsAppButton href={whatsappHref}>Poser une question sur WhatsApp</WhatsAppButton>
      </div>
    </ContentPage>
  );
}

export function FaqView({ items, whatsappHref }: { items: readonly RentalFaqItem[]; whatsappHref: string | null }) {
  return (
    <ContentPage title="Questions fréquentes" lead="Les réponses aux questions que l’on pose le plus souvent sur la location de robes à Bouaké." crumb={crumbOf('/faq')}>
      <FaqList items={items} />
      <div className="cf-actions">
        <LinkButton href="/comment-ca-marche" ghost>
          Voir comment ça marche
        </LinkButton>
        <WhatsAppButton href={whatsappHref}>Une autre question ? Écrivez à Leno’o</WhatsAppButton>
      </div>
    </ContentPage>
  );
}

export function ConditionsView({ rules }: { rules: SiteRules }) {
  return (
    <ContentPage title="Conditions de location" lead="Les règles qui encadrent la location d’une robe Crochet Fantaisie à Bouaké." crumb={crumbOf('/conditions-de-location')}>
      {CONDITIONS_UNDER_REVIEW && <Notice>Ces conditions sont en cours de validation par Leno’o. Elles reprennent les règles de location déjà arrêtées ; le texte définitif les remplacera.</Notice>}
      {rentalConditions(rules).map((section) => (
        <ContentSection key={section.title} title={section.title}>
          {section.paragraphs.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
        </ContentSection>
      ))}
      <div className="cf-actions">
        <LinkButton href="/faq" ghost>
          Questions fréquentes
        </LinkButton>
      </div>
    </ContentPage>
  );
}

export function PhotographersView({ whatsappHref, showcase }: { whatsappHref: string | null; showcase?: ReactNode }) {
  return (
    <ContentPage title="Espace photographes" lead={PHOTOGRAPHERS.intro} crumb={crumbOf('/photographes')}>
      <div className="cf-rules">
        {PHOTOGRAPHERS.blocks.map((block) => (
          <article key={block.title}>
            <h3>{block.title}</h3>
            <p>{block.text}</p>
          </article>
        ))}
      </div>
      {showcase}
      <div className="cf-actions">
        <WhatsAppButton href={whatsappHref}>{PHOTOGRAPHERS.cta}</WhatsAppButton>
        <LinkButton href="/collection" ghost>
          Voir la collection
        </LinkButton>
      </div>
    </ContentPage>
  );
}

export function CustomOrdersView({ rules, hrefs }: { rules: SiteRules; hrefs: Record<'location' | 'achat', string | null> }) {
  return (
    <ContentPage
      title="Création sur mesure"
      lead="Deux possibilités, deux parcours distincts : faire confectionner une robe pour la louer, ou commander une création à acheter."
      crumb={crumbOf('/sur-mesure')}
    >
      {customParcours(rules).map((parcours) => (
        <ContentSection key={parcours.id} title={parcours.title}>
          <p>{parcours.lead}</p>
          <ul className="cf-list">
            {parcours.points.map((point) => (
              <li key={point}>{point}</li>
            ))}
          </ul>
          <div className="cf-actions">
            <WhatsAppButton href={hrefs[parcours.id]}>{parcours.cta}</WhatsAppButton>
          </div>
        </ContentSection>
      ))}
    </ContentPage>
  );
}

export interface ContactLinks {
  whatsappHref: string | null;
  socials: ReadonlyArray<{ label: string; href: string }>;
  email: string | null;
  phone: string | null;
}

/** `form` : emplacement du formulaire de contact de Meëra (Resend), s'il existe encore : voir `contact/page.tsx`. */
export function ContactView({ links, form }: { links: ContactLinks; form?: ReactNode }) {
  return (
    <ContentPage title="Contact" lead={CONTACT.intro} crumb={crumbOf('/contact')}>
      <div className="cf-actions cf-actions--first">
        <WhatsAppButton href={links.whatsappHref}>Écrire à Leno’o sur WhatsApp</WhatsAppButton>
      </div>
      {(links.socials.length > 0 || links.email || links.phone) && (
        <ContentSection title="Autres moyens de nous joindre">
          <ul className="cf-list">
            {links.socials.map((social) => (
              <li key={social.label}>
                <a href={social.href} target="_blank" rel="noopener noreferrer">
                  {social.label}
                </a>
              </li>
            ))}
            {links.email && (
              <li>
                <a href={`mailto:${links.email}`}>{links.email}</a>
              </li>
            )}
            {links.phone && <li>{links.phone}</li>}
          </ul>
        </ContentSection>
      )}
      {form && <ContentSection title="Nous écrire">{form}</ContentSection>}
      <ContentSection title="Zone de service">
        <p>{CONTACT.zone}</p>
        <p>{CONTACT.privacy}</p>
      </ContentSection>
    </ContentPage>
  );
}
