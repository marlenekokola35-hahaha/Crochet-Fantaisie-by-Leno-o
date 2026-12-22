import Link from 'next/link';
import type { DEMO_DRESSES } from '@/content/demo-dresses';
import { PURCHASE } from '@/content/purchase';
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
            <Link href="/contact" className="pd-btn pd-btn--buy">{PURCHASE.buy}</Link>
            <Link href="/contact" className="pd-btn">{PURCHASE.rent}</Link>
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
