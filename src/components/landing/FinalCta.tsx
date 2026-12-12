import Link from 'next/link';
import { LandingContactForm } from '@/components/landing/LandingContactForm';
import { EditorialSection } from '@/components/ui/EditorialSection';
import { HOME_FINAL } from '@/content/home';
import { CONTACT } from '@/content/studio-pages';
import { CONTACT_FORM_ENABLED } from '@/lib/constants/features';
import { COLLECTION_PATH } from '@/lib/constants/routes';

/**
 * Bloc « Contact » de l'accueil : une phrase, le formulaire minimal (si `NEXT_PUBLIC_CONTACT_FORM_ENABLED` n'est pas à 0), puis les liens :
 * découvrir la collection (réservation ouverte) et écrire à Leno'o sur WhatsApp. Le formulaire vit ici, sur l'accueil : il n'y a pas de page à part.
 */
export function FinalCta({ whatsappHref, reservationOpen }: { whatsappHref: string | null; reservationOpen: boolean }) {
  return (
    <EditorialSection id="contact" title={HOME_FINAL.title} tone="dark">
      <p>{CONTACT.intro}</p>
      {CONTACT_FORM_ENABLED ? <LandingContactForm whatsappHref={whatsappHref} /> : null}
      <div className="ed__links">
        {reservationOpen ? (
          <Link className="ed__link" href={COLLECTION_PATH} data-track="collection_link">
            {HOME_FINAL.ctaCollection}
          </Link>
        ) : null}
        {whatsappHref ? (
          <a className="ed__link" href={whatsappHref} target="_blank" rel="noopener noreferrer" data-track="whatsapp_final">
            {HOME_FINAL.ctaWhatsapp}
          </a>
        ) : null}
      </div>
    </EditorialSection>
  );
}
