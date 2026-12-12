import { BRAND_CONTACT, OPEN_HOME, TEASER } from '@/content/teaser';
import { formatPhoneDisplay } from '@/lib/shop/phone';
import { whatsappLink } from '@/lib/shop/whatsapp';
import { HeroLogoDock } from './HeroLogoDock';
import { plainSwash } from './SwashText';

interface TeaserProps {
  contactEmail: string | null;
  /** Réservation ouverte : l'accueil mène à la collection. Fermée (valeur `0` de l'interrupteur) : message court, sans liste d'attente. */
  reservationOpen?: boolean;
}

/**
 * Héros de l'accueil (12 déc. 2026, version simple) : fond vert (ou photo plein écran quand elle sera fournie), le logo en grand au centre et,
 * dessous, l'accroche de la marque. Le logo est celui de l'en-tête : en défilant il monte, rétrécit et se fixe dans l'en-tête (voir
 * `HeroLogoDock`) ; ici on ne réserve que son emplacement. Le titre de la page reste dans le HTML, masqué à l'écran (lecteurs d'écran, référencement).
 * Dessous, le bloc d'introduction : texte court, puis les coordonnées (WhatsApp/assistance et e-mail) alignées à droite.
 * La classe `hero-bleed` fait passer la page sous l'en-tête.
 */
export function Teaser({ contactEmail, reservationOpen = false }: TeaserProps) {
  const content = reservationOpen ? OPEN_HOME : TEASER;
  return (
    <>
      <section className="teaser hero-bleed" aria-labelledby="teaser-title">
        <div className="teaser-photo" aria-hidden="true" style={TEASER.heroImage ? { backgroundImage: `url(${TEASER.heroImage})` } : undefined} />
        <h1 id="teaser-title" className="visually-hidden">
          {plainSwash(content.heroTitle)}
        </h1>
        <div className="hero-logo-stage">
          <span className="hero-logo-slot" data-hero-logo-slot aria-hidden="true" />
          <p className="hero-logo-tagline">{content.tagline}</p>
        </div>
        <HeroLogoDock />
      </section>

      <section className="hero-intro" aria-label="Présentation">
        <p className="hero-intro__lead">{content.lead}</p>
        <address className="hero-contact">
          <span>{BRAND_CONTACT.label}</span>
          <a href={whatsappLink(BRAND_CONTACT.phone) ?? undefined} target="_blank" rel="noopener noreferrer" data-track="hero_whatsapp">
            {formatPhoneDisplay(BRAND_CONTACT.phone)}
          </a>
          {contactEmail && <a href={`mailto:${contactEmail}`}>{contactEmail}</a>}
        </address>
      </section>
    </>
  );
}
