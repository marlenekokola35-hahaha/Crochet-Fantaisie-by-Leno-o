// Libellés des emails automatiques (table EmailNotification) pour le back-office. Les types « NEW_VISITOR » n'ont pas de commande.
export const ORDER_EMAIL_TYPE_LABELS = {
  NEW_ORDER_SELLER: 'Alerte « nouvelle commande » (boutique)',
  ORDER_RECEIVED_CUSTOMER: 'Accusé de réception (cliente)',
  STATUS_CHANGED_CUSTOMER: 'Changement de statut (cliente)',
} as const;

/** E-mails de la location (lot C), affichés sur la fiche réservation. Clés = valeurs de l'enum Prisma `EmailType`. */
export const RESERVATION_EMAIL_TYPE_LABELS = {
  RESERVATION_NEW_SELLER: 'Alerte « nouvelle demande » (Leno’o)',
  RESERVATION_DOWN_PAYMENT_SELLER: 'Alerte « acompte reçu en ligne » (Leno’o)',
  RESERVATION_PAYMENT_REVIEW_SELLER: 'Alerte « paiement à vérifier » (Leno’o)',
  RESERVATION_RECEIVED_CUSTOMER: 'Demande reçue (cliente)',
  RESERVATION_CONFIRMED_CUSTOMER: 'Réservation confirmée (cliente)',
  RESERVATION_DELIVERY_EVE_CUSTOMER: 'Rappel de livraison et solde (cliente)',
  RESERVATION_RETURN_REMINDER_CUSTOMER: 'Rappel du retour (cliente)',
  RESERVATION_THANKS_CUSTOMER: 'Remerciement (cliente)',
} as const;

/** Messages des clientes (livraison 1 du chantier communication). */
export const MESSAGE_EMAIL_TYPE_LABELS = {
  CONTACT_MESSAGE_SELLER: 'Alerte « nouveau message » (Leno’o)',
  FEEDBACK_ALERT_SELLER: 'Alerte « nouvel avis » (Leno’o)',
} as const;

export const EMAIL_STATUS_LABELS = {
  PENDING: 'En attente d’envoi',
  PROCESSING: 'Envoi en cours',
  SENT: 'Envoyé',
  FAILED: 'Abandonné',
} as const;

export type EmailStatusValue = keyof typeof EMAIL_STATUS_LABELS;

export const emailTypeLabel = (type: string): string =>
  (ORDER_EMAIL_TYPE_LABELS as Record<string, string>)[type] ?? (RESERVATION_EMAIL_TYPE_LABELS as Record<string, string>)[type] ?? (MESSAGE_EMAIL_TYPE_LABELS as Record<string, string>)[type] ?? 'Email automatique';
