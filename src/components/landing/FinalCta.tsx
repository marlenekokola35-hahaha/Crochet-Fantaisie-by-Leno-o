import Link from 'next/link';
import { EditorialSection } from '@/components/ui/EditorialSection';
import { HOME_FINAL } from '@/content/home';
import { CONTACT } from '@/content/studio-pages';
import { COLLECTION_PATH } from '@/lib/constants/routes';

/** Appel final : découvrir la collection (réservation ouverte) ou écrire à Leno'o. */
export function FinalCta({ whatsappHref, reservationOpen }: { whatsappHref: string | null; reservationOpen: boolean }) {
  return (
    <EditorialSection id="contact" title={HOME_FINAL.title} tone="dark">
      <p>{CONTACT.intro}</p>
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
