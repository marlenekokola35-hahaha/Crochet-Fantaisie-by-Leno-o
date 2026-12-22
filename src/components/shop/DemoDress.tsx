import Link from 'next/link';
import type { DEMO_DRESSES } from '@/content/demo-dresses';
import { ProductGallery } from './ProductGallery';

export function DemoDress({ dress }: { dress: (typeof DEMO_DRESSES)[number] }) {
  return (
    <article className="container section pd-demo" aria-labelledby="dress-title">
      <ProductGallery images={dress.images} name={dress.name} />
      <div>
        <h1 id="dress-title">{dress.name}</h1>
        <p>Illustration : cette pièce n’est pas encore proposée à la location.</p>
        <p>
          <Link href="/contact">Nous contacter</Link> · <Link href="/#collections">Retour à la collection</Link>
        </p>
      </div>
    </article>
  );
}
