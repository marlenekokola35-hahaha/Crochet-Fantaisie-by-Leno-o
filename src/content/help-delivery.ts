// Pages « Aide » et « Livraison » (v1.12). Uniquement des faits du CDC (RM-36, RM-37, D-38, 3.9) : rien d'inventé.
// ❓ Q-23 : retour de la robe (§14.1-23) ; quartiers et frais exacts : à renseigner par Leno'o (DeliveryZone, RM-03).
// ❓ Q-26 : « expéditions partout en Côte d'Ivoire » (10 déc. 2026) est lu comme : créations à ACHETER expédiées, location à Bouaké seulement (RM-37, FAQ « hors Bouaké »).
// À confirmer, puis fournir délais, frais et transporteur. Rien d'inventé ici.
export const AIDE = {
  title: 'Aide',
  lead: 'Une question sur la location, la livraison ou une réservation ? Voici où trouver la réponse.',
  links: [
    { href: '/comment-ca-marche', label: 'Comment ça marche', text: 'De la demande à la restitution de la caution.' },
    { href: '/faq', label: 'Questions fréquentes', text: 'Acompte, caution, essayage, retard, annulation.' },
    { href: '/livraison', label: 'Livraison', text: 'Livraison à Bouaké, expédition des créations en Côte d’Ivoire.' },
    { href: '/conditions-de-location', label: 'Conditions de location', text: 'Les règles de la location, en détail.' },
    { href: '/contact', label: 'Nous écrire', text: 'Leno’o vous répond sur WhatsApp.' },
  ],
} as const;

export const LIVRAISON = {
  title: 'Livraison',
  lead: 'Les robes sont livrées chez vous, à Bouaké. Les créations à acheter sont expédiées partout en Côte d’Ivoire.',
  points: [
    'Location : la robe est livrée chez vous, à Bouaké. Vous indiquez votre commune et votre quartier dans la demande de réservation.',
    'Location : l’essayage a lieu chez vous, à la livraison, une fois le paiement complet reçu.',
    'Les frais de livraison à Bouaké dépendent du quartier. Ils vous sont confirmés avant le paiement.',
    'Création à acheter : la tenue vous est remise ou expédiée. Écrivez à Leno’o pour connaître les modalités d’expédition qui vous concernent.',
  ],
  returnNote: 'Les modalités de retour de la robe sont précisées sur la page Conditions de location.',
  cta: 'Une question sur la livraison ? Écrire à Leno’o',
} as const;
