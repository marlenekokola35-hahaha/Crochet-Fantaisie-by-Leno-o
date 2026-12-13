import Link from 'next/link';
import { BRAND_CONTACT, OPEN_HOME, TEASER } from '@/content/teaser';
import { formatPhoneDisplay } from '@/lib/shop/phone';
import { whatsappLink } from '@/lib/shop/whatsapp';

/**
 * Texte d'introduction posé sur la robe 3D (v0.24, retouché le 13 déc. 2026) : UN SEUL bloc, dans UNE SEULE police (celle du texte courant du site,
 * le numéro et l'e-mail compris), puis le bouton principal. Plus de « à Bouaké » dans l'accroche ni de « assistance » devant le numéro.
 */
export function HomeIntro({ contactEmail, reservationOpen }: { contactEmail: string | null; reservationOpen: boolean }) {
  const whatsapp = whatsappLink(BRAND_CONTACT.phone) ?? '/contact';
  return (
    <section className="home-intro" aria-label="Crochet Fantaisie by Leno’o">
      <div className="home-intro__block">
        <p className="home-intro__lead">Un univers où le savoir-faire artisanal rencontre l’élégance des grandes occasions.</p>
        <p>
          Des robes confectionnées par Leno’o, imaginées pour vos soirées, vos cérémonies et vos plus beaux moments. Découvrez des créations
          singulières, choisissez celle qui vous ressemble et laissez-vous porter par l’expérience By Leno’o.
        </p>
        <p>
          <strong>Une création. Une occasion. Une histoire à vivre.</strong>
        </p>
        <p>{reservationOpen ? OPEN_HOME.lead : TEASER.lead}</p>
        <address className="hero-contact">
          <span>{BRAND_CONTACT.label}</span>
          <a href={whatsapp} target="_blank" rel="noopener noreferrer" data-track="hero_whatsapp">
            {formatPhoneDisplay(BRAND_CONTACT.phone)}
          </a>
          {contactEmail && <a href={`mailto:${contactEmail}`}>{contactEmail}</a>}
        </address>
      </div>
      {reservationOpen ? (
        <Link className="home-intro__cta" href="/collection">
          Réserver maintenant
        </Link>
      ) : (
        <a className="home-intro__cta" href={whatsapp} target="_blank" rel="noopener noreferrer">
          Réserver maintenant
        </a>
      )}
    </section>
  );
}
