import Link from 'next/link';
import { PURCHASE } from '@/content/purchase';
import { dressPath } from '@/lib/constants/routes';
import { formatFcfa } from '@/lib/money';
import type { DressCardData } from '@/server/services/rental-catalog.queries';
import { ReservedUntil } from './ReservedUntil';
import { CartButtons } from './CartButtons';
import { CardImages } from './CardImages';
import { FavoriteButton } from './FavoriteButton';

const CARD_SIZES = '(min-width: 1100px) 22vw, (min-width: 700px) 30vw, 46vw';

/**
 * Carte d'une robe (v0.47, collection et accueil) : photos en balayage, badge « Nouveau », cœur des favoris, nom en capitales, pastille de couleur,
 * prix de location et d'achat, boutons Louer et Acheter (vers la fiche, adresse /robe/<lien>). Robe réservée en ce moment : photos en noir et blanc
 * et bandeau « Réservé » en rouge ; le mot reste écrit (la couleur ne porte jamais seule l'information).
 */
export function DressCardView({ dress, priority = false }: { dress: DressCardData; priority?: boolean }) {
  const reserved = dress.availability.reserved;
  const href = dressPath(dress.slug);
  const images = dress.images && dress.images.length > 0 ? dress.images : dress.image ? [dress.image] : [];
  return (
    <article className="dc">
      <div className={reserved ? 'dc__media is-reserved' : 'dc__media'}>
        {dress.isNew && <span className="dc__new">Nouveau</span>}
        <CardImages images={images} href={href} sizes={CARD_SIZES} priority={priority} reserved={reserved} />
        {reserved && <span className="dc__reserved">{PURCHASE.reserved}</span>}
        <FavoriteButton slug={dress.slug} name={dress.name} />
      </div>
      <div className="dc__body">
        <div className="dc__row">
          <h3 className="dc__name">
            <Link href={href} data-track="dress_card">
              {dress.name}
            </Link>
          </h3>
          {dress.colorHex && <span className="dc__dot" style={{ backgroundColor: dress.colorHex }} role="img" aria-label={`Couleur ${dress.colorHex}`} />}
        </div>
        {dress.price24h === null && dress.purchasePrice === null ? (
          <p className="dc__price">Prix sur demande</p>
        ) : (
          <>
        <p className="dc__price">
          {dress.regularPrice24h ? <s aria-label={`Ancien prix ${formatFcfa(dress.regularPrice24h)}`}>{formatFcfa(dress.regularPrice24h)} </s> : null}
          {dress.price24h !== null ? `${PURCHASE.rent} dès ${formatFcfa(dress.price24h)} / 24 h` : `${PURCHASE.rent} · tarif à confirmer`}
        </p>
        <p className="dc__buy">{dress.purchasePrice !== null ? `${PURCHASE.buy} ${formatFcfa(dress.purchasePrice)}` : `${PURCHASE.buy} ${PURCHASE.priceOnRequest.toLowerCase()}`}</p>
          </>
        )}
        {reserved ? (
          <ReservedUntil iso={dress.availability.availableAtIso} />
        ) : (
          <div className="dc__cta">
          <CartButtons dress={dress} first="dc__btn" second="dc__btn dc__btn--ghost" />
        </div>
        )}
      </div>
    </article>
  );
}

/** Une robe dans une liste (`<ul>`). */
export function DressTile({ dress, priority = false }: { dress: DressCardData; priority?: boolean }) {
  return (
    <li className="dc-item">
      <DressCardView dress={dress} priority={priority} />
    </li>
  );
}
