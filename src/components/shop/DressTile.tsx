import Link from 'next/link';
import { PURCHASE } from '@/content/purchase';
import { dressPath } from '@/lib/constants/routes';
import { formatFcfa } from '@/lib/money';
import type { DressCardData } from '@/server/services/rental-catalog.queries';
import { ProductImage } from './ProductImage';

/**
 * Carte d'une robe de la page collection (v0.21, modèle de la référence) : packshot sur fond clair, nom en capitales, prix, pastille de couleur à droite.
 * Robe réservée en ce moment (toutes les tailles) : photo en noir et blanc et bandeau « Réservé » en rouge ; le mot reste écrit (la couleur ne porte
 * jamais seule l'information). Prix : l'achat s'il est renseigné, puis la location pour 24 h.
 */
export function DressTile({ dress, priority = false }: { dress: DressCardData; priority?: boolean }) {
  const reserved = dress.availability.reserved;
  return (
    <li className="tile">
      <Link href={dressPath(dress.slug)} className="tile__link" data-track="dress_card">
        <span className={reserved ? 'tile__media is-reserved' : 'tile__media'}>
          <ProductImage image={dress.image} sizes="(min-width: 900px) 30vw, 46vw" priority={priority} className="tile__img" />
          {reserved && <span className="tile__reserved">{PURCHASE.reserved}</span>}
        </span>
        <span className="tile__meta">
          <span className="tile__text">
            <span className="tile__name">{dress.name}</span>
            <span className="tile__price">{dress.purchasePrice !== null ? `${PURCHASE.buy} ${formatFcfa(dress.purchasePrice)}` : `${PURCHASE.buy} ${PURCHASE.priceOnRequest.toLowerCase()}`}</span>
            <span className="tile__price tile__price--rent">{dress.regularPrice24h ? <s aria-label={`Ancien prix ${formatFcfa(dress.regularPrice24h)}`}>{formatFcfa(dress.regularPrice24h)} </s> : null}{dress.price24h !== null ? `${PURCHASE.rent} dès ${formatFcfa(dress.price24h)} / 24 h` : `${PURCHASE.rent} · tarif à confirmer`}</span>
          </span>
          {dress.colorHex && <span className="tile__dot" style={{ backgroundColor: dress.colorHex }} role="img" aria-label={`Couleur ${dress.colorHex}`} />}
        </span>
      </Link>
    </li>
  );
}
