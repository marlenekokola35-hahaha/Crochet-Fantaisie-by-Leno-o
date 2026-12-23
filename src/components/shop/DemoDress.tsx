import Link from 'next/link';
import type { DEMO_DRESSES } from '@/content/demo-dresses';
import { CartButtons } from './CartButtons';
import { ProductGallery } from './ProductGallery';

export function DemoDress({ dress }: { dress: (typeof DEMO_DRESSES)[number] }) {
  return (
    <article className="container section pd" aria-labelledby="dress-title">
      <nav className="pd-crumb" aria-label="Fil d’Ariane">
        <Link href="/#collections">← Collection</Link> <span aria-hidden="true">/</span> <span>Toutes</span>
      </nav>
      <div className="pd-grid">
        <div className="pd-info">
          <h1 id="dress-title" className="dress-title pd-title">{dress.name}</h1>
          <p className="pd-price">Prix sur demande</p>
          <p className="pd-desc">Illustration : cette pièce n’est pas encore proposée à la location ni à la vente.</p>
          <div className="pd-buttons">
            <CartButtons dress={{ ...dress, id: dress.slug, image: dress.images[0] ?? null, price24h: null, purchasePrice: null }} first="pd-btn pd-btn--buy" second="pd-btn" />
          </div>
          <ul className="dress-facts">
            <li>Livraison chez vous à Bouaké.</li>
            <li>Essayage sur place, gratuit, une fois le paiement complet reçu.</li>
          </ul>
        </div>
        <div className="dress-media pd-media">
          <ProductGallery images={dress.images} name={dress.name} />
        </div>
      </div>
    </article>
  );
}
