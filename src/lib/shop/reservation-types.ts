import type { ReservationStatusValue } from '@/lib/constants/reservation';

// Contrat des réponses de /api/v1/reservations (partagé navigateur / serveur). Dates en ISO, montants en FCFA entiers (RM-01).

export interface ReservationLineView {
  name: string;
  reference: string | null;
  size: string | null;
  rentalAmount: number;
  depositAmount: number;
}

/** Récapitulatif d'une demande ENREGISTRÉE : même fabrique pour la réponse de POST et pour la page de confirmation. */
export interface ReservationRecap {
  reference: string;
  status: ReservationStatusValue;
  pickupAt: string;
  returnAt: string;
  /** Nombre de tranches de 24 h (RM-06). */
  slots: number;
  lines: ReservationLineView[];
  rentalTotal: number;
  downPayment: number;
  balance: number;
  depositTotal: number;
  depositDueAt: string | null;
  /** Fin de l'occupation de la robe tant que l'acompte n'est pas reçu (RM-13). */
  holdUntil: string | null;
  /** Commune de livraison (absente des anciennes demandes). */
  commune?: string;
  neighborhood: string;
  address: string;
}

export interface ReservationCreated extends ReservationRecap {
  /** Message prérempli vers le WhatsApp de Leno'o (RM-40) ; null si aucun numéro valide n'est configuré. */
  whatsappUrl: string | null;
  createdAt?: string;
}

/** Récapitulatif calculé par le serveur AVANT l'envoi (§6.2, point 5) : rien n'est enregistré, aucune robe n'est bloquée. */
export interface ReservationQuoteView {
  pickupAt: string;
  returnAt: string;
  slots: number;
  lines: Array<ReservationLineView & { variantId: string }>;
  rentalTotal: number;
  downPayment: number;
  downPaymentPercent: number;
  balance: number;
  depositTotal: number;
  depositDueAt: string;
  /** Durée pendant laquelle une demande bloque la robe sans acompte (RM-13). */
  holdHours: number;
  /** Règles affichées « en bref » avant l'envoi (§6.2 point 5) : part de l'acompte restituée à l'annulation (RM-28), pénalité de retard par jour (RM-31). */
  cancelRefundPercent: number;
  latePenaltyPercent: number;
}
