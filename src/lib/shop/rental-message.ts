import { formatDay, formatHour } from '@/lib/rental/format';
import { formatFcfa } from '@/lib/money';
import { whatsappLink } from './whatsapp';

// Message WhatsApp prérempli de la fiche robe. Il n'y a pas de demande d'essayage à part : l'essayage a lieu à la livraison (D-39).

interface DressRef {
  storeName: string;
  dressName: string;
  reference: string | null;
  size: string | null;
}

const dressLabel = ({ dressName, reference, size }: DressRef): string => `${dressName}${reference ? ` (${reference})` : ''}${size ? `, taille ${size}` : ''}`;

export interface ChosenDates {
  pickupDay: Date;
  /** Premier instant de remise proposé (heure de fin du battement le jour de la remise en disponibilité, RM-49). */
  pickupFrom: Date | null;
  returnDay: Date;
  slots: number;
}

/** Demande de réservation avec les dates choisies dans le calendrier. La robe est livrée chez la cliente : le quartier est laissé à compléter. */
export function buildReservationMessage(ref: DressRef, dates: ChosenDates): string {
  const delivery = `${formatDay(dates.pickupDay)}${dates.pickupFrom ? ` à partir de ${formatHour(dates.pickupFrom)}` : ''}`;
  return [
    `Bonjour ${ref.storeName}, je souhaite réserver la robe ${dressLabel(ref)} : livraison le ${delivery}, retour le ${formatDay(dates.returnDay)} (${dates.slots * 24} h).`,
    'Mon quartier à Bouaké : ',
    'Pouvez-vous me confirmer la disponibilité et les modalités de paiement ?',
  ].join('\n');
}

export interface RequestRecap {
  storeName: string;
  reference: string;
  customerName: string;
  /** Téléphone déjà mis en forme pour l'affichage (+225 07 00 00 00 00). */
  phone: string;
  pickupAt: Date;
  returnAt: Date;
  slots: number;
  lines: ReadonlyArray<{ name: string; reference: string | null; size: string | null }>;
  rentalTotal: number;
  downPayment: number;
  depositTotal: number;
  commune?: string;
  neighborhood: string;
  address: string;
}

const money = (amount: number): string => formatFcfa(amount);

/**
 * Message prérempli d'une demande déjà ENREGISTRÉE (RM-15, RM-40) : la référence, les robes, les dates, l'adresse de livraison et les
 * montants calculés par le serveur. La cliente n'a plus qu'à l'envoyer ; Leno'o répond avec les modalités de paiement (RM-26 : les
 * numéros de paiement ne sont jamais écrits sur le site).
 */
export function buildRequestMessage(recap: RequestRecap): string {
  const dresses = recap.lines.map((line) => dressLabel({ storeName: recap.storeName, dressName: line.name, reference: line.reference, size: line.size })).join(' ; ');
  const delivery = `${formatDay(recap.pickupAt)} à ${formatHour(recap.pickupAt)}`;
  return [
    `Bonjour ${recap.storeName}, voici ma demande de réservation ${recap.reference}.`,
    `${recap.lines.length > 1 ? 'Robes' : 'Robe'} : ${dresses}`,
    `Livraison : ${delivery} · Retour : ${formatDay(recap.returnAt)} à ${formatHour(recap.returnAt)} (${recap.slots * 24} h)`,
    `Adresse à Bouaké : ${[recap.commune, recap.neighborhood, recap.address].filter(Boolean).join(', ')}`,
    `Location : ${money(recap.rentalTotal)} · Acompte : ${money(recap.downPayment)} · Caution : ${money(recap.depositTotal)}`,
    `${recap.customerName} · ${recap.phone}`,
    'Pouvez-vous me confirmer la réservation et m’indiquer les modalités de paiement ?',
  ].join('\n');
}

export const requestLink = (number: string | null, recap: RequestRecap): string | null => whatsappLink(number, buildRequestMessage(recap));

export const reservationLink = (number: string | null, ref: DressRef, dates: ChosenDates): string | null => whatsappLink(number, buildReservationMessage(ref, dates));
