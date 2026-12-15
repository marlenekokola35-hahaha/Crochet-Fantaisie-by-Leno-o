import Link from 'next/link';
import type { ReactNode } from 'react';
import { CONDITIONS_UNDER_REVIEW, rentalConditions } from '@/content/rental-conditions';
import type { RentalFaqItem } from '@/content/rental-faq';
import { howItWorksSteps, rulesToKnow } from '@/content/how-it-works';
import { PROCESS } from '@/content/process';
import type { SiteRules } from '@/content/site-rules';
import { CONTACT, CUSTOM_ORDERS, PHOTOGRAPHERS, customParcours } from '@/content/studio-pages';
import { LIVRAISON } from '@/content/help-delivery';
import { contentPage } from '@/lib/seo/content-pages';
import { ContentPage, ContentSection, ContentVideo, FaqList, LinkButton, Notice, WhatsAppButton } from './ContentParts';

// Les six pages de contenu (13 déc. 2026 : Comment ça marche, Espace photographes et Création sur mesure partagent la même mise en page, sans grille), sans accès aux données : tout arrive par les propriétés. Les pages (`src/app/(boutique)/…/page.tsx`) lisent la base,
// posent les métadonnées et les données structurées, puis affichent la vue. C'est ce qui rend les vues testables sans serveur.

const crumbOf = (path: Parameters<typeof contentPage>[0]) => ({ name: contentPage(path).label, path });

/**
 * Comment ça marche (13 déc. 2026) : plus de grille, d'onglets ni de diaporama. Même mise en page que « Création sur mesure » : des sections empilées, chacune avec son titre,
 * son introduction et une liste à puces. Les parcours de Leno'o (achat, location, création personnalisée) ouvrent la page ; les huit étapes de la location et les règles
 * portent les nombres tirés des réglages (délai d'option, remboursement…), jamais écrits en dur.
 */
export function HowItWorksView({ rules, whatsappHref, customHref = null }: { rules: SiteRules; whatsappHref: string | null; customHref?: string | null }) {
  return (
    <ContentPage title="Comment ça marche" lead="Deux façons de vivre l’élégance du crochet : acheter une création ou louer une robe. Leno’o vous accompagne à chaque étape." crumb={crumbOf('/comment-ca-marche')}>
      {PROCESS.tracks.map((track) => (
        <ContentSection key={track.id} title={track.title}>
          <p>{track.lead}</p>
          <ul className="cf-list">
            {track.steps.map((step) => (
              <li key={step.title}>
                <strong className="cf-list__title">{step.title}</strong>
                {step.text}
              </li>
            ))}
          </ul>
        </ContentSection>
      ))}
      <ContentSection title={PROCESS.custom.title}>
        <p>{PROCESS.custom.lead}</p>
        <p>{PROCESS.custom.text}</p>
        <div className="cf-actions">
          {customHref ? (
            <WhatsAppButton href={customHref}>{PROCESS.custom.cta}</WhatsAppButton>
          ) : (
            <LinkButton href="/sur-mesure">{PROCESS.custom.cta}</LinkButton>
          )}
        </div>
      </ContentSection>
      <ContentSection title="La location en détail">
        <ul className="cf-list">
          {howItWorksSteps(rules).map((step) => (
            <li key={step.title}>
              <strong className="cf-list__title">{step.title}</strong>
              {step.text}
            </li>
          ))}
        </ul>
      </ContentSection>
      <ContentSection title="Les règles à connaître">
        <ul className="cf-list">
          {rulesToKnow(rules).map((item) => (
            <li key={item.title}>
              <strong className="cf-list__title">{item.title}</strong>
              {item.text}
            </li>
          ))}
        </ul>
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

/**
 * Espace photographes (texte de Leno'o, 13 déc. 2026) : même mise en page que « Création sur mesure », sans grille ni cartes : un paragraphe d'introduction puis des
 * sections empilées (titre, texte). Aucun tarif affiché : la demande passe par WhatsApp. `showcase` : le carrousel des robes, placé avant le bouton.
 */
export function PhotographersView({ whatsappHref, showcase }: { whatsappHref: string | null; showcase?: ReactNode }) {
  return (
    <ContentPage title={PHOTOGRAPHERS.title} lead={PHOTOGRAPHERS.intro} crumb={crumbOf('/photographes')}>
      <p>{PHOTOGRAPHERS.lead}</p>
      <ContentVideo name="photographes" />
      {PHOTOGRAPHERS.blocks.map((block) => (
        <ContentSection key={block.title} title={block.title}>
          <p>{block.text}</p>
        </ContentSection>
      ))}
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
    <ContentPage title={CUSTOM_ORDERS.title} lead={CUSTOM_ORDERS.lead} crumb={crumbOf('/sur-mesure')}>
      <ContentVideo name="sur-mesure" />
      {customParcours(rules).map((parcours) => (
        <ContentSection key={parcours.id} title={parcours.title}>
          {parcours.lead.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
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

export function DeliveryView({ whatsappHref }: { whatsappHref: string | null }) {
  const groups = [
    { title: 'Location', points: LIVRAISON.points.slice(0, 3) },
    { title: 'Création à acheter', points: LIVRAISON.points.slice(3) },
  ];
  return (
    <ContentPage title={LIVRAISON.title} lead={LIVRAISON.lead} crumb={crumbOf('/livraison')}>
      {groups.map((group) => (
        <ContentSection key={group.title} title={group.title}>
          <ul className="cf-list">
            {group.points.map((point) => (
              <li key={point}>{point}</li>
            ))}
          </ul>
        </ContentSection>
      ))}
      <p>{LIVRAISON.returnNote}</p>
      <div className="cf-actions">
        <WhatsAppButton href={whatsappHref}>{LIVRAISON.cta}</WhatsAppButton>
        <LinkButton href="/conditions-de-location" ghost>
          Voir les conditions
        </LinkButton>
      </div>
    </ContentPage>
  );
}
