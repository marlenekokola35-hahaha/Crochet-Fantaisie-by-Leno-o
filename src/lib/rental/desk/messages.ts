import { formatDay, formatHour } from '../format';
import { formatFcfa } from '@/lib/money';
import { whatsappLink } from '@/lib/shop/whatsapp';
import type { ReservationStatusValue } from './labels';

// Messages WhatsApp préremplis du back-office (CDC RM-41), un par étape. Leno'o les envoie à la cliente depuis la fiche : le bouton ouvre
// WhatsApp vers le numéro de la cliente avec le texte déjà écrit, elle relit et envoie. Aucun envoi automatique (P-06, hors V1).
// Les numéros de paiement (Wave, Orange Money…) ne sont JAMAIS publics (RM-26) : ils n'apparaissent que dans ces messages privés,
// lus dans les réglages. Vouvoiement, comme dans les messages de la cliente.

export type MessageKey = 'confirmation' | 'deposit-reminder' | 'delivery-eve' | 'return-reminder' | 'deposit-refunded';

export const MESSAGE_LABELS: Record<MessageKey, string> = {
  confirmation: 'Confirmation et modalités de paiement',
  'deposit-reminder': 'Rappel de la caution',
  'delivery-eve': 'Rappel de la livraison',
  'return-reminder': 'Rappel du retour',
  'deposit-refunded': 'Caution restituée',
};

/** Étapes où chaque message a du sens : le fiche ne propose que ceux-là. */
const MESSAGE_STATUSES: Record<MessageKey, readonly ReservationStatusValue[]> = {
  confirmation: ['REQUESTED', 'CONFIRMED'],
  'deposit-reminder': ['CONFIRMED', 'IN_PRODUCTION', 'READY'],
  'delivery-eve': ['CONFIRMED', 'IN_PRODUCTION', 'READY'],
  'return-reminder': ['PICKED_UP'],
  'deposit-refunded': ['RETURNED', 'CLOSED', 'CANCELLED'],
};

export const MESSAGE_KEYS = Object.keys(MESSAGE_LABELS) as MessageKey[];
export const messagesFor = (status: ReservationStatusValue): MessageKey[] => MESSAGE_KEYS.filter((key) => MESSAGE_STATUSES[key].includes(status));

export interface PaymentNumber {
  label: string;
  number: string;
}

const PAYMENT_NUMBER_LABELS: Record<string, string> = { wave: 'Wave', orange: 'Orange Money', mtn: 'MTN Money', moov: 'Moov Money' };

/** Réglage `paymentNumbers` ({ "wave": "+225…", "orange": "…" }) → liste affichable ; tout ce qui n'est pas un numéro est ignoré. */
export function parsePaymentNumbers(value: unknown): PaymentNumber[] {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return [];
  return Object.entries(value as Record<string, unknown>).flatMap(([key, raw]) => {
    const number = typeof raw === 'string' ? raw.trim() : '';
    const label = PAYMENT_NUMBER_LABELS[key.toLowerCase()];
    return label && /^\+?[0-9 ]{8,20}$/.test(number) ? [{ label, number }] : [];
  });
}

export interface MessageLine {
  name: string;
  reference: string | null;
  size: string | null;
}

export interface MessageContext {
  storeName: string;
  customerName: string;
  /** Téléphone de la cliente au format international (+2250700000000). */
  customerPhone: string;
  reference: string;
  lines: readonly MessageLine[];
  pickupAt: Date;
  returnAt: Date;
  /** Adresse de livraison sur une seule ligne. */
  address: string;
  downPayment: number;
  rentalOutstanding: number;
  depositTotal: number;
  depositOutstanding: number;
  depositDueAt: Date | null;
  /** Fin du blocage d'une demande non confirmée (RM-13). */
  holdUntil: Date | null;
  paymentNumbers: readonly PaymentNumber[];
  latePercent: number;
  /** Pénalité d'un jour de retard (pourcentage de la caution). */
  latePerDay: number;
  /** Caution rendue et retenues, pour le message de restitution. */
  refunded: number;
  withheld: ReadonlyArray<{ label: string; amount: number; note: string | null }>;
}

const money = (amount: number): string => formatFcfa(amount);

const dressLabel = (line: MessageLine): string => `${line.name}${line.reference ? ` (${line.reference})` : ''}${line.size ? `, taille ${line.size}` : ''}`;
const dresses = (ctx: MessageContext): string => `${ctx.lines.length > 1 ? 'Robes' : 'Robe'} : ${ctx.lines.map(dressLabel).join(' ; ')}`;
const when = (date: Date): string => `${formatDay(date)} à ${formatHour(date)}`;

const paymentBlock = (ctx: MessageContext): string[] =>
  ctx.paymentNumbers.length === 0 ? [] : ['Numéros de paiement :', ...ctx.paymentNumbers.map((entry) => `• ${entry.label} : ${entry.number}`), `Merci d’indiquer la référence ${ctx.reference} avec votre paiement.`];

export function buildMessage(key: MessageKey, ctx: MessageContext): string {
  const hello = `Bonjour ${ctx.customerName}, ici ${ctx.storeName}.`;
  switch (key) {
    case 'confirmation':
      return [
        `${hello} Votre demande ${ctx.reference} est bien reçue.`,
        dresses(ctx),
        `Livraison : ${when(ctx.pickupAt)} · Retour : ${when(ctx.returnAt)}`,
        `Adresse : ${ctx.address}`,
        `Pour confirmer la réservation, merci de régler l’acompte de ${money(ctx.downPayment)}.${ctx.holdUntil ? ` Les dates vous sont réservées jusqu’au ${when(ctx.holdUntil)}.` : ''}`,
        ctx.depositTotal > 0 ? `La caution de ${money(ctx.depositTotal)}${ctx.depositDueAt ? ` est à régler au plus tard le ${formatDay(ctx.depositDueAt)}` : ' est à régler avant la livraison'} ; elle vous est rendue après le contrôle de la robe.` : '',
        ...paymentBlock(ctx),
      ]
        .filter(Boolean)
        .join('\n');
    case 'deposit-reminder':
      return [
        `${hello} Petit rappel pour votre réservation ${ctx.reference}.`,
        `La caution de ${money(ctx.depositOutstanding)} est à régler${ctx.depositDueAt ? ` au plus tard le ${formatDay(ctx.depositDueAt)}` : ' avant la livraison'}. La robe ne peut pas être remise sans la caution.`,
        ...paymentBlock(ctx),
      ].join('\n');
    case 'delivery-eve':
      return [
        `${hello} Votre réservation ${ctx.reference} : la livraison est prévue le ${when(ctx.pickupAt)}.`,
        dresses(ctx),
        `Adresse : ${ctx.address}`,
        'Merci de prévoir votre pièce d’identité (vérifiée sur place) : le contrat est signé à la livraison, puis vous essayez la robe, sans frais.',
        ctx.rentalOutstanding > 0 ? `Il reste ${money(ctx.rentalOutstanding)} à régler avant l’essayage.` : '',
        ctx.depositOutstanding > 0 ? `Il reste ${money(ctx.depositOutstanding)} de caution à régler : sans elle, la robe ne peut pas vous être remise.` : '',
        ...(ctx.rentalOutstanding > 0 || ctx.depositOutstanding > 0 ? paymentBlock(ctx) : []),
      ]
        .filter(Boolean)
        .join('\n');
    case 'return-reminder':
      return [
        `${hello} Rappel pour votre réservation ${ctx.reference} : la robe doit être rendue le ${when(ctx.returnAt)}.`,
        'Merci de la rendre propre, nettoyée au pressing, dans l’état où vous l’avez reçue.',
        `Un retard est facturé ${ctx.latePercent} % de la caution par jour (${money(ctx.latePerDay)} par jour).`,
        'Merci de me confirmer l’heure à laquelle elle sera rendue.',
      ].join('\n');
    case 'deposit-refunded':
      return [
        `${hello} Réservation ${ctx.reference} : la robe a été contrôlée.`,
        ctx.refunded > 0 ? `Votre caution de ${money(ctx.refunded)} vous est restituée. Merci de votre confiance !` : 'Aucune caution n’est à restituer.',
        ...ctx.withheld.filter((entry) => entry.amount > 0).map((entry) => `Retenue — ${entry.label} : ${money(entry.amount)}${entry.note ? ` (${entry.note})` : ''}.`),
      ].join('\n');
  }
}

export const messageLink = (key: MessageKey, ctx: MessageContext): string | null => whatsappLink(ctx.customerPhone, buildMessage(key, ctx));
