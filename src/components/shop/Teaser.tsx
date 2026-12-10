import Link from 'next/link';
import { OPEN_HOME, TEASER } from '@/content/teaser';
import { COLLECTION_PATH } from '@/lib/constants/routes';

interface TeaserProps {
  whatsappHref: string | null;
  contactEmail: string | null;
  /** Réservation ouverte : l'accueil mène à la collection. Fermée (valeur `0` de l'interrupteur) : message court et WhatsApp, sans liste d'attente. */
  reservationOpen?: boolean;
}

/**
 * Accueil provisoire (en attendant la landing complète, CDC §17.2) : photo plein écran (fond vert du logo tant que la vraie photo n'est pas fournie),
 * filigrane « By Leno'o », texte court et boutons. Le teaser avec liste d'attente est abandonné (décision du 6 déc. 2026) : le code de la liste
 * d'attente reste en place, dormant. La classe `hero-bleed` fait passer la page sous l'en-tête translucide.
 */
export function Teaser({ whatsappHref, contactEmail, reservationOpen = false }: TeaserProps) {
  const hasContact = Boolean(whatsappHref || contactEmail);
  return (
    <>
      <section className="teaser hero-bleed" aria-labelledby="teaser-title">
        <div className="teaser-photo" aria-hidden="true" style={TEASER.heroImage ? { backgroundImage: `url(${TEASER.heroImage})` } : undefined} />
        <div className="teaser-body">
          <p className="teaser-kicker">{TEASER.kicker}</p>
          <p className="teaser-mark" aria-hidden="true">
            {TEASER.mark}
          </p>
          <p className="teaser-tagline">{reservationOpen ? OPEN_HOME.tagline : TEASER.tagline}</p>
          <h1 id="teaser-title" className="teaser-title">
            {reservationOpen ? OPEN_HOME.title : TEASER.title}
          </h1>
          <p className="teaser-lead">{reservationOpen ? OPEN_HOME.lead : TEASER.lead}</p>
          {reservationOpen && (
            <div className="teaser-actions">
              <Link className="btn btn-block" href={COLLECTION_PATH}>
                {OPEN_HOME.collectionLabel}
              </Link>
            </div>
          )}
          {whatsappHref && (
            <div className="teaser-actions">
              <a className="btn btn-ghost btn-block" href={whatsappHref} target="_blank" rel="noopener noreferrer">
                {TEASER.whatsappLabel}
              </a>
            </div>
          )}
        </div>
      </section>

      {hasContact && (
        <section id={TEASER.contactId} className="teaser-contact" aria-label="Contact">
          <p>
            {whatsappHref && (
              <a href={whatsappHref} target="_blank" rel="noopener noreferrer">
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
