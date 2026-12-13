import Link from 'next/link';
import { formatFcfa } from '@/lib/money';
import { dressPath } from '@/lib/constants/routes';
import type { DressCardData } from '@/server/services/rental-catalog.queries';
import { ProductImage } from './ProductImage';

/** Carte d'une robe (CDC §17.3) : photo 4:5, nom, référence, prix pour 24 h. Un tarif non renseigné s'affiche « à confirmer ». */
export function DressCard({ dress, priority = false }: { dress: DressCardData; priority?: boolean }) {
  return (
    <li className="dress-card">
      <Link href={dressPath(dress.slug)} className="dress-card-link" data-track="dress_card">
        <ProductImage image={dress.image} sizes="(min-width: 900px) 30vw, 46vw" priority={priority} className="dress-card-img" />
        <span className="dress-card-name">{dress.name}</span>
        <span className="dress-card-meta">
          {dress.reference ? `${dress.reference} · ` : ''}
          {dress.regularPrice24h ? <s aria-label={`Ancien prix ${formatFcfa(dress.regularPrice24h)}`}>{formatFcfa(dress.regularPrice24h)} </s> : null}
          {dress.price24h !== null ? `dès ${formatFcfa(dress.price24h)} / 24 h` : 'tarif à confirmer'}
        </span>
      </Link>
    </li>
  );
}
