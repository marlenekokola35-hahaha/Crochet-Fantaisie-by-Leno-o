import Link from 'next/link';
import type { DEMO_DRESSES } from '@/content/demo-dresses';
import { ProductGallery } from './ProductGallery';

export function DemoDress({ dress }: { dress: (typeof DEMO_DRESSES)[number] }) {
  return (
    <article className="container section pd" aria-labelledby="dress-title">
      <nav className="pd-crumb" aria-label="Fil d’Ariane">
        <Link href="/#collections">← Collection</Link> <span aria-hidden="true">/</span> <span>Toutes</span>
      </nav>
      <div className="pd-grid">
        <div className="pd-info">
          <h1 id="dress-title" className="pd-title">{dress.name}</h1>
          <p className="pd-price">Prix sur demande</p>
          <p className="pd-desc">Illustration : cette pièce n’est pas encore proposée à la location ni à la vente.</p>
          <div className="pd-buttons">
            <button type="button" className="pd-btn" disabled>Ajouter au panier</button>
            <Link href="/contact">Nous contacter</Link>
          </div>
        </div>
        <ProductGallery images={dress.images} name={dress.name} />
      </div>
    </article>
  );
}
