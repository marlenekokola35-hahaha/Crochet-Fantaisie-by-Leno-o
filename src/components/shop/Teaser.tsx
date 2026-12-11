import Link from 'next/link';
import { OPEN_HOME, TEASER } from '@/content/teaser';
import { COLLECTION_PATH } from '@/lib/constants/routes';
import { SwashText } from './SwashText';

interface TeaserProps {
  whatsappHref: string | null;
  contactEmail: string | null;
  /** Réservation ouverte : l'accueil mène à la collection. Fermée (valeur `0` de l'interrupteur) : message court et WhatsApp, sans liste d'attente. */
  reservationOpen?: boolean;
}

/**
 * Héros de l'accueil, sur le modèle de la maquette de référence (10 déc. 2026) : photo plein écran (fond vert du logo tant que la vraie
 * photo n'est pas fournie), en-tête posé dessus, très grand titre en capitales avec des lettres calligraphiées, une pilule ivoire.
 * Dessous, le bloc d'introduction de la maquette : monogramme, accroche, texte court en capitales, filet vertical, pilule contour.
 * La classe `hero-bleed` fait passer la page sous l'en-tête.
 */
export function Teaser({ whatsappHref, contactEmail, reservationOpen = false }: TeaserProps) {
  const hasContact = Boolean(whatsappHref || contactEmail);
  const content = reservationOpen ? OPEN_HOME : TEASER;
  return (
    <>
      <section className="teaser hero-bleed" aria-labelledby="teaser-title">
        <div className="teaser-photo" aria-hidden="true" style={TEASER.heroImage ? { backgroundImage: `url(${TEASER.heroImage})` } : undefined} />
        <div className="teaser-body">
          <h1 id="teaser-title" className="teaser-title">
            <SwashText text={content.heroTitle} />
          </h1>
          {reservationOpen ? (
            <div className="teaser-actions">
              <Link className="btn btn-arrow" href={COLLECTION_PATH} data-track="hero_collection">
                {OPEN_HOME.collectionLabel}
              </Link>
            </div>
          ) : (
            whatsappHref && (
              <div className="teaser-actions">
                <a className="btn btn-arrow" href={whatsappHref} target="_blank" rel="noopener noreferrer" data-track="hero_whatsapp">
                  {TEASER.whatsappLabel}
                </a>
              </div>
            )
          )}
        </div>
      </section>

      <section className="hero-intro" aria-label="Présentation">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="hero-intro__mark" src="/brand/logo-mark-transparent.png" alt="" width={176} height={176} loading="lazy" />
        <p className="hero-intro__tagline">{content.tagline}</p>
        <p className="hero-intro__lead">{content.lead}</p>
        {reservationOpen && whatsappHref && (
          <>
            <span className="hero-intro__line" aria-hidden="true" />
            <a className="btn btn-ghost btn-arrow" href={whatsappHref} target="_blank" rel="noopener noreferrer" data-track="hero_whatsapp">
              {TEASER.whatsappLabel}
            </a>
          </>
        )}
      </section>

      {hasContact && (
        <section id={TEASER.contactId} className="teaser-contact" aria-label="Contact">
          <p>
            {whatsappHref && (
              <a href={whatsappHref} target="_blank" rel="noopener noreferrer" data-track="hero_whatsapp">
                WhatsApp
              </a>
            )}
            {whatsappHref && contactEmail && ' · '}
            {contactEmail && <a href={`mailto:${contactEmail}`}>{contactEmail}</a>}
          </p>
        </section>
      )}
    </>
  );
}
