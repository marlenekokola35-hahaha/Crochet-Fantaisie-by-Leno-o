import { formatFcfa } from '@/lib/money';

// Panier d'ACHAT (v0.21) : les créations que la cliente veut acheter. Fonctions pures ; le navigateur garde le panier dans localStorage.
// Rien n'est enregistré sur le serveur : « Commander » ouvre WhatsApp avec le récapitulatif, Leno'o confirme le prix, le délai et l'avance
// (50 % à la commande). Le prix affiché ici est donc une INDICATION figée au moment de l'ajout, jamais un montant facturé.
// La location, elle, ne passe pas par le panier : elle suit le calendrier et la demande de réservation de la fiche.

export const PURCHASE_CART_KEY = 'cf-panier-v1';
export const MAX_CART_LINES = 12;
export const MAX_LINE_QUANTITY = 5;

export interface PurchaseLine {
  /** `${productId}:${taille}` : une même robe dans deux tailles fait deux lignes. */
  key: string;
  productId: string;
  slug: string;
  name: string;
  imageUrl: string | null;
  imageAlt: string;
  size: string | null;
  /** Prix d'achat au moment de l'ajout ; null = sur demande. */
  unitPrice: number | null;
  quantity: number;
  /** Location : les dates et le paiement se font sur la fiche. Absent = achat. */
  mode?: 'rent';
  /** Dates choisies au calendrier (affichage). */
  dates?: string;
}

export interface PurchaseCart {
  lines: PurchaseLine[];
}

export const emptyPurchaseCart = (): PurchaseCart => ({ lines: [] });

export const purchaseLineKey = (productId: string, size: string | null, mode?: 'rent'): string => `${productId}:${size ?? ''}${mode ? ':rent' : ''}`;

const clampQuantity = (value: number): number => Math.min(Math.max(Math.trunc(value), 1), MAX_LINE_QUANTITY);

/** Ajoute une robe ; la même robe dans la même taille s'ajoute à la ligne existante (quantité bornée). */
export function addPurchaseLine(cart: PurchaseCart, line: Omit<PurchaseLine, 'key' | 'quantity'>, quantity = 1): PurchaseCart {
  const key = purchaseLineKey(line.productId, line.size, line.mode);
  const existing = cart.lines.find((candidate) => candidate.key === key);
  if (existing) {
    if (line.mode) return { ...cart, lines: cart.lines.map((item) => (item.key === existing.key ? { ...item, ...line, key: item.key, quantity: 1 } : item)) };
    return { lines: cart.lines.map((candidate) => (candidate.key === key ? { ...candidate, unitPrice: line.unitPrice, quantity: clampQuantity(candidate.quantity + quantity) } : candidate)) };
  }
  if (cart.lines.length >= MAX_CART_LINES) return cart;
  return { lines: [...cart.lines, { ...line, key, quantity: clampQuantity(quantity) }] };
}

export function setPurchaseQuantity(cart: PurchaseCart, key: string, quantity: number): PurchaseCart {
  if (quantity < 1) return removePurchaseLine(cart, key);
  return { lines: cart.lines.map((line) => (line.key === key ? { ...line, quantity: clampQuantity(quantity) } : line)) };
}

export const removePurchaseLine = (cart: PurchaseCart, key: string): PurchaseCart => ({ lines: cart.lines.filter((line) => line.key !== key) });

export const purchaseItemCount = (cart: PurchaseCart): number => cart.lines.reduce((sum, line) => sum + line.quantity, 0);

export interface PurchaseSubtotal {
  /** Somme des lignes dont le prix est connu. */
  total: number;
  /** Au moins une ligne est « sur demande » : le total est alors partiel. */
  hasUnpriced: boolean;
}

export function purchaseSubtotal(cart: PurchaseCart): PurchaseSubtotal {
  let total = 0;
  let hasUnpriced = false;
  for (const line of cart.lines) {
    if (line.mode === 'rent') continue;
    if (line.unitPrice === null) hasUnpriced = true;
    else total += line.unitPrice * line.quantity;
  }
  return { total, hasUnpriced };
}

export function serializePurchaseCart(cart: PurchaseCart): string {
  return JSON.stringify(cart);
}

const isText = (value: unknown, max: number): value is string => typeof value === 'string' && value.length > 0 && value.length <= max;

/** Relit le panier enregistré. Tout ce qui est illisible ou inattendu est ignoré : un panier abîmé redevient vide, il ne fait jamais planter la page. */
export function parsePurchaseCart(raw: string | null | undefined): PurchaseCart {
  if (!raw) return emptyPurchaseCart();
  try {
    const data: unknown = JSON.parse(raw);
    const lines = typeof data === 'object' && data !== null ? (data as { lines?: unknown }).lines : null;
    if (!Array.isArray(lines)) return emptyPurchaseCart();
    const result: PurchaseLine[] = [];
    for (const item of lines) {
      if (typeof item !== 'object' || item === null) continue;
      const candidate = item as Record<string, unknown>;
      if (!isText(candidate.productId, 64) || !isText(candidate.slug, 120) || !isText(candidate.name, 160)) continue;
      const size = typeof candidate.size === 'string' && candidate.size.length <= 30 ? candidate.size : null;
      const unitPrice = typeof candidate.unitPrice === 'number' && Number.isInteger(candidate.unitPrice) && candidate.unitPrice >= 0 ? candidate.unitPrice : null;
      const quantity = typeof candidate.quantity === 'number' && Number.isFinite(candidate.quantity) ? clampQuantity(candidate.quantity) : 1;
      const imageUrl = typeof candidate.imageUrl === 'string' && /^(https?:|\/(?!\/))/.test(candidate.imageUrl) ? candidate.imageUrl : null;
      const key = purchaseLineKey(candidate.productId, size, candidate.mode === 'rent' ? 'rent' : undefined);
      if (result.some((line) => line.key === key)) continue;
      result.push({ key, productId: candidate.productId, slug: candidate.slug, name: candidate.name, imageUrl, imageAlt: typeof candidate.imageAlt === 'string' ? candidate.imageAlt.slice(0, 160) : candidate.name, size, unitPrice, quantity, ...(candidate.mode === 'rent' && { mode: 'rent' as const }), ...(typeof candidate.dates === 'string' && { dates: candidate.dates }) });
      if (result.length >= MAX_CART_LINES) break;
    }
    return { lines: result };
  } catch {
    return emptyPurchaseCart();
  }
}

/** Message WhatsApp du panier : une ligne par création, puis le sous-total indicatif. Le prix définitif est confirmé par Leno'o. */
export function buildPurchaseMessage(cart: PurchaseCart, storeName: string): string {
  const lines = cart.lines.map((line) => {
    const size = `${line.mode ? ' [location]' : ''}${line.size ? ` (taille ${line.size})` : ''}`;
    const price = line.unitPrice === null ? 'prix sur demande' : `${line.quantity} × ${formatFcfa(line.unitPrice)}`;
    return `- ${line.name}${size} : ${line.unitPrice === null ? `${line.quantity} × ${price}` : price}`;
  });
  const { total, hasUnpriced } = purchaseSubtotal(cart);
  return [
    `Bonjour, je souhaite commander sur ${storeName} :`,
    '',
    ...lines,
    '',
    ...(total > 0 ? [`Sous-total indicatif : ${formatFcfa(total)}${hasUnpriced ? ' (hors prix sur demande)' : ''}`] : []),
    'Pouvez-vous me confirmer le prix, le délai de confection et les modalités de l’avance ?',
  ].join('\n');
}

/** Message d'une demande d'achat directe (robe sans prix d'achat renseigné, ou demande rapide depuis la fiche). */
export function buildSingleDressPurchaseMessage(storeName: string, dressName: string, size: string | null): string {
  return `Bonjour, je souhaite acheter la robe « ${dressName} »${size ? ` en taille ${size}` : ''} sur ${storeName}. Pouvez-vous me confirmer le prix et le délai de confection ?`;
}
