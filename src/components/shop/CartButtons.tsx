'use client';

import { PURCHASE } from '@/content/purchase';
import { openRent } from './ShopDrawers';
import { useOptionalPurchaseCart } from './PurchaseCartProvider';

interface Item { id: string; slug: string; name: string; image: { url: string; alt: string } | null; price24h: number | null; purchasePrice: number | null }

/** « Louer » et « Acheter » : les deux ajoutent au panier. */
export function CartButtons({ dress, first, second }: { dress: Item; first: string; second: string }) {
  const cart = useOptionalPurchaseCart();
  const id = dress.slug.startsWith('illustration-') ? dress.slug : dress.id;
  const push = (mode?: 'rent') =>
    cart?.add({ productId: id, slug: dress.slug, name: dress.name, imageUrl: dress.image?.url ?? null, imageAlt: dress.image?.alt ?? dress.name, size: null, unitPrice: mode ? dress.price24h : dress.purchasePrice, ...(mode && { mode }) });
  return (
    <>
      <button type="button" className={first} onClick={() => openRent({ productId: id, slug: dress.slug, name: dress.name, imageUrl: dress.image?.url ?? null, price24h: dress.price24h })}>{PURCHASE.rent}</button>
      <button type="button" className={second} onClick={() => push()}>{PURCHASE.buy}</button>
    </>
  );
}
