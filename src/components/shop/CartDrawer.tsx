'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { CART } from '@/content/purchase';
import { COLLECTION_PATH, dressPath } from '@/lib/constants/routes';
import { cloudinaryTransform } from '@/lib/cloudinary-url';
import { formatFcfa } from '@/lib/money';
import { buildPurchaseMessage, purchaseSubtotal } from '@/lib/shop/purchase-cart';
import { CHECKOUT_ENABLED } from '@/lib/constants/features';
import { whatsappLink } from '@/lib/shop/whatsapp';
import { usePurchaseCart } from './PurchaseCartProvider';

const FOCUSABLE = 'a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])';

/**
 * Tiroir du panier (v0.21), sur le modèle de la référence « BAG ITEMS » : panneau clair qui entre par la droite, une ligne par création
 * (photo, nom, taille, quantité × prix, mention « sur commande », [ RETIRER ]), pied gris avec le sous-total et deux boutons.
 * « Commander » ouvre WhatsApp avec le récapitulatif : rien n'est enregistré avant que Leno'o confirme prix, délai et avance.
 * Se ferme : croix, fond, Échap, changement de page. Le focus reste dans le tiroir tant qu'il est ouvert, puis retourne au bouton.
 */
export function CartDrawer() {
  const [delivery, setDelivery] = useState('Livraison à Bouaké');
  const { open, closeCart, cart, setQuantity, remove, storeName, whatsappNumber } = usePurchaseCart();
  const pathname = usePathname();
  const panelRef = useRef<HTMLElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);

  useEffect(() => {
    closeCart();
  }, [pathname, closeCart]);

  useEffect(() => {
    if (!open) return undefined;
    returnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    document.documentElement.classList.add('cd-open');
    const focusTimer = window.setTimeout(() => closeRef.current?.focus({ preventScroll: true }), 30);
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closeCart();
        return;
      }
      if (event.key !== 'Tab' || !panelRef.current) return;
      const items = Array.from(panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((node) => node.offsetParent !== null);
      const first = items[0];
      const last = items[items.length - 1];
      if (!first || !last) return;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener('keydown', onKey);
      document.documentElement.classList.remove('cd-open');
      returnFocus.current?.focus({ preventScroll: true });
    };
  }, [open, closeCart]);

  const count = cart.lines.reduce((sum, line) => sum + line.quantity, 0);
  const { total, hasUnpriced } = purchaseSubtotal(cart);
  const checkoutHref = cart.lines.length > 0 ? whatsappLink(whatsappNumber, `${buildPurchaseMessage(cart, storeName)}\n\nRéception : ${delivery}.`) : null;

  return (
    <div className="cd-root" data-open={open ? 'true' : 'false'} aria-hidden={open ? undefined : true}>
      <button type="button" className="cd-backdrop" tabIndex={-1} aria-label={CART.close} onClick={closeCart} />
      <aside ref={panelRef} className="cd-panel" role="dialog" aria-modal="true" aria-labelledby="cd-title" data-lenis-prevent="">
        <header className="cd-head">
          <h2 id="cd-title" className="cd-title">
            {CART.title} ( {count} )
          </h2>
          <button ref={closeRef} type="button" className="cd-close" onClick={closeCart} aria-label={CART.close}>
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true" focusable="false">
              <path d="M5 5l14 14M19 5L5 19" />
            </svg>
          </button>
        </header>

        {cart.lines.length === 0 ? (
          <div className="cd-empty">
            <p>{CART.empty}</p>
            {/* Même bouton que « Voir notre collection » du héros (pilule), et non plus un bouton carré (13 déc. 2026). */}
            <Link href={COLLECTION_PATH} className="btn hero-collection" onClick={closeCart}>
              {CART.emptyCta}
            </Link>
          </div>
        ) : (
          <>
            <ul className="cd-lines">
              {cart.lines.map((line) => (
                <li key={line.key} className="cd-line">
                  <Link href={dressPath(line.slug)} className="cd-thumb" onClick={closeCart} tabIndex={-1} aria-hidden="true">
                    {line.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={cloudinaryTransform(line.imageUrl, 'c_fill,ar_4:5,w_240,f_auto,q_auto')} alt="" width={120} height={150} loading="lazy" />
                    ) : (
                      <span className="cd-thumb__empty" />
                    )}
                  </Link>
                  <div className="cd-info">
                    <p className="cd-name">
                      <Link href={dressPath(line.slug)} onClick={closeCart}>
                        {line.name}
                      </Link>
                    </p>
                    {line.size && (
                      <p className="cd-size">
                        {CART.size} {line.size}
                      </p>
                    )}
                    <p className="cd-price">{line.unitPrice === null ? `${line.quantity} × prix sur demande` : `${line.quantity} × ${formatFcfa(line.unitPrice)}`}</p>
                    <p className="cd-note">{CART.made}</p>
                    <div className="cd-actions">
                      <div className="cd-qty" role="group" aria-label={`Quantité de ${line.name}`}>
                        <button type="button" onClick={() => setQuantity(line.key, line.quantity - 1)} aria-label={`Retirer une unité de ${line.name}`}>
                          −
                        </button>
                        <span aria-live="polite">{line.quantity}</span>
                        <button type="button" onClick={() => setQuantity(line.key, line.quantity + 1)} aria-label={`Ajouter une unité de ${line.name}`}>
                          +
                        </button>
                      </div>
                      {line.mode && (
                        <a className="cd-remove" href={`${dressPath(line.slug)}#louer`} onClick={closeCart}>Location : choisir les dates</a>
                      )}
                      <button type="button" className="cd-remove" onClick={() => remove(line.key)}>
                        [ {CART.remove} ]
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>

            <footer className="cd-foot">
              <p className="cd-subtotal">
                <span>{CART.subtotal}</span>
                <span>{total > 0 ? formatFcfa(total) : '—'}</span>
              </p>
              {hasUnpriced && <p className="cd-partial">{CART.partial}</p>}
              <p className="cd-foot-note">{CART.checkoutNote}</p>
              <div className="cd-buttons">
                {checkoutHref ? (
                  <>
                  {CHECKOUT_ENABLED && <Link className="cd-btn cd-btn--solid" href="/commande" onClick={closeCart}>Payer en ligne</Link>}
                  <fieldset className="cd-delivery">
                    <legend>Réception</legend>
                    {['Livraison à Bouaké', 'Expédition en Côte d’Ivoire', 'International (bientôt)'].map((option, i) => (
                      <label key={option}>
                        <input type="radio" name="delivery" checked={delivery === option} disabled={i === 2} onChange={() => setDelivery(option)} /> {option}
                      </label>
                    ))}
                  </fieldset>
                  <a className="cd-btn cd-btn--solid" href={checkoutHref} target="_blank" rel="noopener noreferrer" data-track="cart_checkout">
                    {CART.checkout}
                  </a>
                  </>
                ) : (
                  <p className="cd-partial">{CART.noWhatsapp}</p>
                )}
                <button type="button" className="cd-btn" onClick={closeCart}>
                  {CART.keepShopping}
                </button>
              </div>
            </footer>
          </>
        )}
      </aside>
    </div>
  );
}
