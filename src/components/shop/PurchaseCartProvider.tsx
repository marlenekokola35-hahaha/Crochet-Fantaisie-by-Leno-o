'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  PURCHASE_CART_KEY,
  addPurchaseLine,
  emptyPurchaseCart,
  parsePurchaseCart,
  purchaseItemCount,
  removePurchaseLine,
  serializePurchaseCart,
  setPurchaseQuantity,
  type PurchaseCart,
  type PurchaseLine,
} from '@/lib/shop/purchase-cart';

type NewLine = Omit<PurchaseLine, 'key' | 'quantity'>;

interface PurchaseCartContextValue {
  storeName: string;
  whatsappNumber: string | null;
  /** Faux tant que le panier enregistré n'est pas relu : le serveur rend toujours un panier vide (pas d'écart de rendu). */
  hydrated: boolean;
  cart: PurchaseCart;
  itemCount: number;
  open: boolean;
  openCart: () => void;
  closeCart: () => void;
  /** Ajoute la robe puis ouvre le panier. */
  add: (line: NewLine, quantity?: number) => void;
  setQuantity: (key: string, quantity: number) => void;
  remove: (key: string) => void;
  clear: () => void;
}

const PurchaseCartContext = createContext<PurchaseCartContextValue | null>(null);

/** Sans fournisseur (rendu isolé) : null. */
export const useOptionalPurchaseCart = () => useContext(PurchaseCartContext);

export function usePurchaseCart(): PurchaseCartContextValue {
  const value = useContext(PurchaseCartContext);
  if (!value) throw new Error('usePurchaseCart doit être utilisé dans <PurchaseCartProvider>');
  return value;
}

/**
 * Panier d'achat du site public (v0.21). Les lignes vivent dans le navigateur (localStorage) ; rien n'est envoyé au serveur avant que la cliente
 * touche « Commander » (message WhatsApp). Si le stockage est refusé (navigation privée stricte), le panier vit en mémoire le temps de la visite.
 */
export function PurchaseCartProvider({ children, storeName, whatsappNumber }: { children: ReactNode; storeName: string; whatsappNumber: string | null }) {
  const [cart, setCart] = useState<PurchaseCart>(emptyPurchaseCart);
  const [hydrated, setHydrated] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    try {
      setCart(parsePurchaseCart(window.localStorage.getItem(PURCHASE_CART_KEY)));
    } catch {
      /* stockage indisponible : le panier reste en mémoire */
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(PURCHASE_CART_KEY, serializePurchaseCart(cart));
    } catch {
      /* idem */
    }
  }, [cart, hydrated]);

  // Synchronisation entre onglets.
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === PURCHASE_CART_KEY) setCart(parsePurchaseCart(event.newValue));
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const openCart = useCallback(() => setOpen(true), []);
  const closeCart = useCallback(() => setOpen(false), []);
  const add = useCallback((line: NewLine, quantity = 1) => {
    setCart((current) => addPurchaseLine(current, line, quantity));
    setOpen(true);
  }, []);
  const setQuantity = useCallback((key: string, quantity: number) => setCart((current) => setPurchaseQuantity(current, key, quantity)), []);
  const remove = useCallback((key: string) => setCart((current) => removePurchaseLine(current, key)), []);
  const clear = useCallback(() => setCart(emptyPurchaseCart()), []);

  const value = useMemo<PurchaseCartContextValue>(
    () => ({ storeName, whatsappNumber, hydrated, cart, itemCount: purchaseItemCount(cart), open, openCart, closeCart, add, setQuantity, remove, clear }),
    [storeName, whatsappNumber, hydrated, cart, open, openCart, closeCart, add, setQuantity, remove, clear],
  );

  return <PurchaseCartContext.Provider value={value}>{children}</PurchaseCartContext.Provider>;
}
