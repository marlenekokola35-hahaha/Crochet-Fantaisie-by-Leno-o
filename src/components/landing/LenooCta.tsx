import Link from 'next/link';
import { SwashTitle } from '@/components/shop/SwashText';
import { HOME_CTA } from '@/content/home';
import { COLLECTION_PATH, HOW_IT_WORKS_PATH } from '@/lib/constants/routes';
import { ProcessLinkLabel } from './ProcessLinkLabel';

/**
 * Appel à l'action placé juste avant le formulaire de contact (14 déc. 2026, réf. : CTA de Meëra) : plein écran (30 déc. 2026) : photo 16:9 sur ordinateur, portrait sur téléphone, sans dégradé, placé après le contact,
 * avec titre, texte, bouton principal « Réserver maintenant » (la collection ; WhatsApp si la réservation est fermée) et bouton secondaire
 * « Découvrir notre processus » (page /comment-ca-marche, sans flèche). Même dégradé que le bas du héros (process-cta.css).
 */
export function LenooCta({ whatsappHref, reservationOpen }: { whatsappHref: string | null; reservationOpen: boolean }) {
  return (
    <section className="cta-lenoo" aria-labelledby="cta-lenoo-title">
      <div className="cta-lenoo__photo" data-header-light="">
        {/* Chemins locaux : ces deux images sont servies par le site, sans synchro Cloudinary. */}
        <picture>
          <source media="(min-width: 900px)" srcSet="/brand/cta-lenoo-large.webp" width={2572} height={941} />
          <img src="/brand/cta-lenoo-portrait.webp" alt={HOME_CTA.photoAlt} width={1440} height={1280} loading="lazy" />
        </picture>
      </div>
      <div className="cta-lenoo__body">
        <h2 id="cta-lenoo-title">
          <SwashTitle text={HOME_CTA.title} />
        </h2>
        <p className="cta-lenoo__text">{HOME_CTA.text}</p>
        <div className="cta-lenoo__actions">
          {reservationOpen || !whatsappHref ? (
            <Link className="hero-collection" href={reservationOpen ? COLLECTION_PATH : '/contact'} data-track="cta_reserve">
              {HOME_CTA.primary}
            </Link>
          ) : (
            <a className="hero-collection" href={whatsappHref} target="_blank" rel="noopener noreferrer" data-track="cta_reserve">
              {HOME_CTA.primary}
            </a>
          )}
          <Link className="btn-secondary btn-process" href={HOW_IT_WORKS_PATH} data-track="cta_process">
            <ProcessLinkLabel />
          </Link>
        </div>
      </div>
    </section>
  );
}
