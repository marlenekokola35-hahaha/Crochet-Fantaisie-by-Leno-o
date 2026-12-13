// Section « Comment ça marche ? » (texte de Leno'o, 12 déc. 2026, fichier section-process-lenoo.txt) : deux parcours de six étapes,
// la création personnalisée, puis le message de clôture. Texte repris tel quel ; la durée de l'animation de chaque parcours est ici.

export interface ProcessStep {
  title: string;
  text: string;
}

export interface ProcessTrack {
  id: 'achat' | 'location';
  /** Étiquette du parcours : « 1 », « 2 ». */
  index: string;
  title: string;
  lead: string;
  steps: readonly ProcessStep[];
}

/** Durée de l'animation de chaque parcours (secondes). */
export const PROCESS_DURATION_S = 5;

export const PROCESS = {
  title: 'Comment ça marche ?',
  lead: 'Deux façons de vivre l’élégance du crochet.',
  replayLabel: 'Revoir les étapes',
  tracks: [
    {
      id: 'achat',
      index: '1',
      title: 'Process achat — Création',
      lead: 'Une création imaginée pour vous, confectionnée avec passion.',
      steps: [
        { title: 'Choix du modèle', text: 'La cliente découvre les créations disponibles ou échange avec Leno’o sur WhatsApp pour définir un modèle personnalisé.' },
        { title: 'Confirmation de la commande', text: 'La cliente valide sa commande avec une avance de 50 % du montant convenu.' },
        { title: 'Confection', text: 'Leno’o confectionne la tenue selon le modèle choisi.' },
        { title: 'Présentation de la création', text: 'Une vidéo de la tenue terminée est envoyée à la cliente pour validation visuelle.' },
        { title: 'Paiement du solde', text: 'Les 50 % restants sont réglés avant la livraison.' },
        { title: 'Livraison', text: 'La création est remise ou expédiée selon les modalités convenues.' },
      ],
    },
    {
      id: 'location',
      index: '2',
      title: 'Process location — Robe',
      lead: 'La robe idéale pour accompagner vos plus beaux événements.',
      steps: [
        { title: 'Découverte de la collection', text: 'La cliente découvre les robes disponibles et consulte leurs caractéristiques, leurs tarifs et le montant de la caution.' },
        { title: 'Choix des dates', text: 'La cliente consulte le calendrier des disponibilités et sélectionne sa période de location.' },
        { title: 'Demande de réservation', text: 'La cliente renseigne ses coordonnées, son adresse et les informations relatives à son événement, puis envoie sa demande.' },
        { title: 'Confirmation de la réservation', text: 'La demande est enregistrée. La cliente échange avec Leno’o sur WhatsApp afin de confirmer les modalités et d’effectuer le paiement demandé.' },
        { title: 'Remise de la robe', text: 'Après vérification de son identité, signature du contrat et réception de la caution, la robe est remise à la cliente ou livrée selon les modalités convenues.' },
        { title: 'Restitution et contrôle', text: 'À la fin de la location, la robe est retournée pour vérification. La caution est ensuite restituée, sous réserve de l’état de la robe et des éventuelles retenues prévues.' },
      ],
    },
  ] as readonly ProcessTrack[],
  custom: {
    index: '3',
    title: 'Process création personnalisée',
    lead: 'Une création pensée pour vous.',
    text: 'La cliente échange directement avec Leno’o pour présenter le modèle qu’elle souhaite, préciser ses envies et communiquer ses mensurations. Les modalités, le prix et le délai de confection sont ensuite convenus avant la confirmation de la commande.',
    cta: 'En parler à Leno’o',
    whatsappMessage: 'Bonjour Leno’o, j’aimerais une création personnalisée.',
  },
  closing: {
    title: 'Deux parcours. Une même passion du crochet.',
    buy: { label: 'Acheter', text: 'une création qui vous appartient.' },
    rent: { label: 'Louer', text: 'une élégance le temps d’un événement.' },
  },
} as const;
