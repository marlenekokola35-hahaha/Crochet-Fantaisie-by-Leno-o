'use client';

import { CART } from '@/content/purchase';
import { usePurchaseCart } from './PurchaseCartProvider';

function BagIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M5.5 8.5h13l-1 11.5h-11z" />
      <path d="M9 8.5V7a3 3 0 0 1 6 0v1.5" />
    </svg>
  );
}

/** Icône du panier dans l'en-tête, à côté de « Réserver » : ouvre le tiroir du panier. La pastille n'apparaît qu'avec au moins un article. */
export function CartButton() {
  const { itemCount, hydrated, openCart } = usePurchaseCart();
  const count = hydrated ? itemCount : 0;
  return (
    <button type="button" className="cart-btn" onClick={openCart} aria-haspopup="dialog" aria-label={count > 0 ? `${CART.open} (${count})` : CART.open} data-track="header_cart">
      <BagIcon />
      {count > 0 && (
        <span className="cart-btn__count" aria-hidden="true">
          {count}
        </span>
      )}
    </button>
  );
}
