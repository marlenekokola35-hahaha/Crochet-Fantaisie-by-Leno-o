import { describe, expect, it } from 'vitest';
import {
  MAX_CART_LINES,
  MAX_LINE_QUANTITY,
  addPurchaseLine,
  buildPurchaseMessage,
  buildSingleDressPurchaseMessage,
  emptyPurchaseCart,
  parsePurchaseCart,
  purchaseItemCount,
  purchaseSubtotal,
  removePurchaseLine,
  serializePurchaseCart,
  setPurchaseQuantity,
} from '@/lib/shop/purchase-cart';

const line = (over: Partial<Parameters<typeof addPurchaseLine>[1]> = {}) => ({ productId: 'p1', slug: 'aya', name: 'Robe Aya', imageUrl: null, imageAlt: 'Robe Aya', size: '10', unitPrice: 150000, ...over });

describe('panier d’achat (v0.21)', () => {
  it('la même robe dans la même taille s’ajoute à la ligne ; une autre taille fait une autre ligne', () => {
    let cart = addPurchaseLine(emptyPurchaseCart(), line());
    cart = addPurchaseLine(cart, line());
    expect(cart.lines).toHaveLength(1);
    expect(cart.lines[0]?.quantity).toBe(2);
    cart = addPurchaseLine(cart, line({ size: '12' }));
    expect(cart.lines).toHaveLength(2);
    expect(purchaseItemCount(cart)).toBe(3);
  });

  it('quantité bornée, nombre de lignes borné, retrait d’une ligne', () => {
    let cart = emptyPurchaseCart();
    for (let i = 0; i < 20; i += 1) cart = addPurchaseLine(cart, line());
    expect(cart.lines[0]?.quantity).toBe(MAX_LINE_QUANTITY);
    for (let i = 0; i < MAX_CART_LINES + 5; i += 1) cart = addPurchaseLine(cart, line({ productId: `x${i}` }));
    expect(cart.lines.length).toBeLessThanOrEqual(MAX_CART_LINES);
    const key = cart.lines[0]?.key as string;
    expect(removePurchaseLine(cart, key).lines.some((candidate) => candidate.key === key)).toBe(false);
    expect(setPurchaseQuantity(cart, key, 0).lines.some((candidate) => candidate.key === key)).toBe(false);
    expect(setPurchaseQuantity(cart, key, 99).lines[0]?.quantity).toBe(MAX_LINE_QUANTITY);
  });

  it('sous-total : somme des lignes chiffrées, « sur demande » signalé sans être compté', () => {
    let cart = addPurchaseLine(emptyPurchaseCart(), line(), 2);
    expect(purchaseSubtotal(cart)).toEqual({ total: 300000, hasUnpriced: false });
    cart = addPurchaseLine(cart, line({ productId: 'p2', unitPrice: null }));
    expect(purchaseSubtotal(cart)).toEqual({ total: 300000, hasUnpriced: true });
  });

  it('un panier enregistré se relit ; un panier abîmé redevient vide au lieu de faire planter la page', () => {
    const cart = addPurchaseLine(emptyPurchaseCart(), line({ imageUrl: 'https://res.cloudinary.com/demo/a.jpg' }), 3);
    expect(parsePurchaseCart(serializePurchaseCart(cart))).toEqual(cart);
    for (const bad of [null, '', '{', 'null', '{"lines":"x"}', '{"lines":[1,null,{"productId":3}]}']) expect(parsePurchaseCart(bad).lines).toEqual([]);
    const sneaky = parsePurchaseCart(JSON.stringify({ lines: [{ productId: 'p', slug: 's', name: 'n', unitPrice: -5, quantity: 999, imageUrl: 'javascript:alert(1)' }] }));
    expect(sneaky.lines[0]).toMatchObject({ unitPrice: null, quantity: MAX_LINE_QUANTITY, imageUrl: null });
  });

  it('le message WhatsApp liste chaque création, le sous-total indicatif et demande confirmation du prix, du délai et de l’avance', () => {
    let cart = addPurchaseLine(emptyPurchaseCart(), line(), 2);
    cart = addPurchaseLine(cart, line({ productId: 'p2', name: 'Robe Fanta', size: null, unitPrice: null }));
    const message = buildPurchaseMessage(cart, 'Crochet Fantaisie');
    expect(message).toContain('Robe Aya (taille 10)');
    expect(message).toContain('Robe Fanta');
    expect(message).toContain('prix sur demande');
    expect(message).toContain('Sous-total indicatif');
    expect(message).toContain('hors prix sur demande');
    expect(message).toMatch(/confirmer le prix, le délai de confection et les modalités de l’avance/);
    expect(buildSingleDressPurchaseMessage('Crochet Fantaisie', 'Robe Aya', '10')).toContain('taille 10');
  });
});
