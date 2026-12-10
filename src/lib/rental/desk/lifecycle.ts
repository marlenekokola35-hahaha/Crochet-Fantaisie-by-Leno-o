import type { LedgerSummary } from './ledger';
import { FINAL_RESERVATION_STATUSES, type ReservationStatusValue } from './labels';
import { MIN_INSPECTION_PHOTOS } from './inspection';

// Cycle de vie d'une réservation (CDC §3.5, RM-21, RM-29, D-32, D-39). Fonctions pures : le serveur revérifie chaque règle avant d'écrire,
// ces fonctions servent aussi à dire à Leno'o POURQUOI un bouton est grisé.
//
//   Demandée → Confirmée (acompte reçu, automatique) → [En confection, sur mesure] → Prête → Livrée → Rendue → Clôturée
//   Sorties : Expirée (aucun acompte dans le délai, RM-13) · Annulée (RM-28, avant la livraison)

export interface LifecycleItem {
  id: string;
  name: string;
  size: string | null;
  kind: 'AVAILABLE' | 'MADE_TO_MEASURE';
  /** Un exemplaire existe (une ligne sur mesure n'en a pas avant la confirmation, RM-46). */
  hasVariant: boolean;
  departurePhotos: number;
  /** Contrôle au retour enregistré pour cette robe. */
  returnInspected: boolean;
}

export interface LifecycleReservation {
  status: ReservationStatusValue;
  idChecked: boolean;
  contractSigned: boolean;
  settlementValidated: boolean;
  items: readonly LifecycleItem[];
}

export interface ChecklistItem {
  key: string;
  label: string;
  ok: boolean;
  /** Ce qu'il reste à faire, quand la case n'est pas cochée. */
  hint?: string;
}

const fcfa = (amount: number): string => `${new Intl.NumberFormat('fr-FR').format(amount).replace(/[\u202f\u00a0]/g, ' ')} FCFA`;

export const hasMadeToMeasure = (reservation: Pick<LifecycleReservation, 'items'>): boolean => reservation.items.some((item) => item.kind === 'MADE_TO_MEASURE');
export const isFinalStatus = (status: ReservationStatusValue): boolean => FINAL_RESERVATION_STATUSES.includes(status);

/** Annulation possible tant que la robe n'a pas été livrée (RM-28) ; après, on passe par le retour. */
export const canCancel = (status: ReservationStatusValue): boolean => status === 'REQUESTED' || status === 'CONFIRMED' || status === 'IN_PRODUCTION' || status === 'READY';

/** Une demande non confirmée peut voir son blocage prolongé (RM-13 : « Leno'o peut prolonger »). */
export const canExtendHold = (status: ReservationStatusValue): boolean => status === 'REQUESTED';

/** Remise de la robe : tout ce qui doit être vrai AVANT de la livrer (D-32, D-39, RM-29, CDC §20). */
export function deliveryChecklist(reservation: LifecycleReservation, summary: LedgerSummary, depositTotal: number): ChecklistItem[] {
  const photoShortfall = reservation.items.filter((item) => item.hasVariant && item.departurePhotos < MIN_INSPECTION_PHOTOS);
  return [
    {
      key: 'deposit',
      label: 'Caution reçue (D-32)',
      ok: summary.depositReceived >= depositTotal,
      hint: `Il reste ${fcfa(Math.max(0, depositTotal - summary.depositReceived))} de caution : la robe n’est jamais remise sans caution.`,
    },
    {
      key: 'delivery-fee',
      label: 'Frais de livraison fixés',
      ok: summary.deliveryFeeKnown,
      hint: 'Fixe les frais de livraison du quartier (« à confirmer » ne se compte pas comme 0).',
    },
    {
      key: 'paid',
      label: 'Location payée à 100 % avant l’essayage (D-39)',
      ok: summary.rentalOutstanding === 0,
      hint: `Il reste ${fcfa(summary.rentalOutstanding)} à recevoir.`,
    },
    { key: 'id', label: 'Pièce d’identité vérifiée en main propre (P-05)', ok: reservation.idChecked, hint: 'Coche « pièce vérifiée » dans les contrôles.' },
    { key: 'contract', label: 'Contrat signé (D-14)', ok: reservation.contractSigned, hint: 'Imprime le contrat PDF, fais-le signer, puis coche « contrat signé ».' },
    {
      key: 'departure-photos',
      label: `Photos de l’état de départ (${MIN_INSPECTION_PHOTOS} minimum par robe, RM-29)`,
      ok: photoShortfall.length === 0,
      hint: `Photos manquantes : ${photoShortfall.map((item) => item.name).join(', ')}.`,
    },
  ];
}

/** Clôture : le retour est contrôlé, le décompte validé, la caution entièrement rendue ou retenue, rien n'est dû (RM-30, RM-32). */
export function closeChecklist(reservation: LifecycleReservation, summary: LedgerSummary): ChecklistItem[] {
  const uninspected = reservation.items.filter((item) => item.hasVariant && !item.returnInspected);
  return [
    {
      key: 'return-inspection',
      label: 'Robe contrôlée au retour (photos)',
      ok: uninspected.length === 0,
      hint: `Contrôle manquant : ${uninspected.map((item) => item.name).join(', ')}.`,
    },
    { key: 'settlement', label: 'Décompte du retour validé', ok: reservation.settlementValidated, hint: 'Vérifie la pénalité et les retenues proposées, puis valide.' },
    {
      key: 'deposit-settled',
      label: 'Caution rendue ou retenue en totalité',
      ok: summary.depositRefundable === 0,
      hint: `Il reste ${fcfa(summary.depositRefundable)} de caution à rendre à la cliente.`,
    },
    { key: 'owed', label: 'Plus rien n’est dû par la cliente', ok: summary.owedByCustomer === 0, hint: `La cliente doit encore ${fcfa(summary.owedByCustomer)}.` },
  ];
}

export interface Transition {
  to: ReservationStatusValue;
  label: string;
  /** Raisons pour lesquelles le bouton est grisé ; vide = faisable. */
  blocked: string[];
}

/**
 * Passages de statut proposés à la main. « Confirmée » n'y figure pas : la réservation se confirme toute seule à la réception de l'acompte
 * (sinon la tâche d'expiration pourrait libérer les dates d'une demande déjà payée). L'annulation a son propre écran (montant calculé, RM-28).
 */
export function transitionsFor(reservation: LifecycleReservation, summary: LedgerSummary, depositTotal: number): Transition[] {
  const made = hasMadeToMeasure(reservation);
  switch (reservation.status) {
    case 'CONFIRMED':
      return made
        ? [
            { to: 'IN_PRODUCTION', label: 'Lancer la confection', blocked: [] },
            { to: 'READY', label: 'Marquer prête', blocked: ['Lance d’abord la confection de la robe sur mesure.'] },
          ]
        : [{ to: 'READY', label: 'Marquer prête', blocked: [] }];
    case 'IN_PRODUCTION':
      return [{ to: 'READY', label: 'Marquer prête (confection terminée)', blocked: [] }];
    case 'READY': {
      const blocked = deliveryChecklist(reservation, summary, depositTotal)
        .filter((item) => !item.ok)
        .map((item) => item.hint ?? item.label);
      return [{ to: 'PICKED_UP', label: 'Marquer livrée (essayage fait)', blocked }];
    }
    case 'PICKED_UP':
      return [{ to: 'RETURNED', label: 'Marquer rendue', blocked: [] }];
    case 'RETURNED': {
      const blocked = closeChecklist(reservation, summary)
        .filter((item) => !item.ok)
        .map((item) => item.hint ?? item.label);
      return [{ to: 'CLOSED', label: 'Clôturer la réservation', blocked }];
    }
    default:
      return [];
  }
}

/** Le serveur n'accepte que les passages listés ci-dessus : une requête forgée ne peut pas sauter d'étape. */
export function findTransition(reservation: LifecycleReservation, summary: LedgerSummary, depositTotal: number, to: ReservationStatusValue): Transition | null {
  return transitionsFor(reservation, summary, depositTotal).find((transition) => transition.to === to) ?? null;
}
