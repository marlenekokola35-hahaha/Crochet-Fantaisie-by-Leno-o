import { MAX_RESERVATION_LINES } from '@/lib/constants/reservation';
import { fcfa, hours, percent, depositRange, lateFeePerDay, LATE_EXAMPLE_DEPOSIT, type SiteRules } from './site-rules';

// FAQ de la LOCATION (CDC §17.10). Distincte de `faq.ts`, qui est la FAQ de la boutique de Meëra (soins, acompte à Abidjan, délais de livraison) et reste en place pour la V2.
// Questions fréquentes (CDC §17.10) : les treize questions du cahier des charges, dans cet ordre. Les réponses reprennent les règles validées et
// ne complètent pas les points en attente (tolérance de retard, date limite d'annulation, lieu du retour, robe qui ne convient pas à l'essayage).
// Texte brut uniquement : les réponses servent aussi aux données structurées FAQPage, qui n'acceptent pas de balisage inventé.

export interface RentalFaqItem {
  id: string;
  question: string;
  answer: string;
}

export function rentalFaqItems(rules: SiteRules): RentalFaqItem[] {
  return [
    {
      id: 'reserver',
      question: 'Comment réserver une robe ?',
      answer:
        'Ouvrez la fiche de la robe qui vous plaît, choisissez vos dates dans le calendrier et envoyez votre demande. Leno’o vous répond sur WhatsApp pour confirmer. La réservation part toujours d’une robe choisie.',
    },
    {
      id: 'confirmation',
      question: 'La réservation est-elle confirmée automatiquement ?',
      answer: `Non. Votre demande bloque la robe pendant ${hours(rules.holdHours)}. Elle est confirmée lorsque Leno’o a vérifié la demande et reçu l’acompte de ${percent(rules.downPaymentPercent)}. Sans acompte reçu dans ce délai, les dates sont libérées.`,
    },
    {
      id: 'acompte',
      question: 'Quel est le montant de l’acompte ?',
      answer: `L’acompte est de ${percent(rules.downPaymentPercent)} du prix de location. Il bloque la date ; le solde se règle avant la livraison.`,
    },
    {
      id: 'caution-paiement',
      question: 'Quand la caution doit-elle être payée ?',
      answer: `En une fois, avant la remise de la robe. Elle est fixée par robe, ${depositRange()}, et indiquée sur chaque fiche. La robe n’est jamais remise sans caution reçue, et la caution n’est pas un paiement de la location.`,
    },
    {
      id: 'caution-restitution',
      question: 'Quand la caution est-elle restituée ?',
      answer: `Au plus tard ${hours(rules.depositRefundHours)} après le retour de la robe, une fois son état contrôlé. Des retenues justifiées peuvent s’appliquer : retard, entretien à refaire, réparation.`,
    },
    {
      id: 'plusieurs-robes',
      question: 'Peut-on louer plusieurs robes ?',
      answer: `Oui, pour un même événement : une demande peut réunir jusqu’à ${MAX_RESERVATION_LINES} robes, avec les mêmes dates. Deux événements à des dates différentes font deux demandes.`,
    },
    {
      id: 'sur-mesure',
      question: 'Peut-on faire confectionner une robe à sa taille ?',
      answer:
        'Oui. Une robe confectionnée sur mesure pour la location demande environ un mois de préparation. Leno’o réalise aussi des créations à acheter. La page « Sur mesure » explique les deux parcours, qui sont distincts.',
    },
    {
      id: 'hors-bouake',
      question: 'Peut-on louer une robe en dehors de Bouaké ?',
      answer:
        'Non : la location est proposée à Bouaké uniquement, avec livraison chez vous. Pour l’achat d’une création, écrivez à Leno’o sur WhatsApp pour connaître les possibilités d’expédition.',
    },
    {
      id: 'essayage',
      question: 'Comment se passe l’essayage ?',
      answer:
        'À la livraison, chez vous, une fois la location payée en totalité et la caution reçue. Leno’o vérifie votre pièce d’identité en main propre, vous fait signer le contrat, puis vous essayez la robe sur place, sans frais. Il n’y a ni boutique ni essayage libre chez Leno’o.',
    },
    {
      id: 'pressing',
      question: 'Qui prend en charge le pressing ?',
      answer:
        'Vous. Faites nettoyer la robe au pressing et rendez-la dans l’état où vous l’avez reçue ; les consignes d’entretien sont sur la fiche de chaque robe. Si Leno’o doit refaire l’entretien, les frais réels sont retenus sur la caution.',
    },
    {
      id: 'retard',
      question: 'Que se passe-t-il en cas de retard ?',
      answer: `Chaque jour de retard coûte ${percent(rules.latePenaltyPercent)} de la caution. Pour une caution de ${fcfa(LATE_EXAMPLE_DEPOSIT)}, cela fait ${fcfa(lateFeePerDay(rules))} par jour, retenus d’abord sur la caution.`,
    },
    {
      id: 'degats',
      question: 'Que se passe-t-il si la robe est endommagée ou perdue ?',
      answer:
        'Pour un dégât réparable, le prix exact de la réparation est retenu, avec son motif. Si la robe est perdue ou irréparable, vous devez sa valeur de remplacement ; le prix de location et la caution déjà versés s’imputent dessus, et seule la différence éventuelle reste à payer.',
    },
    {
      id: 'annulation',
      question: 'Comment annuler une réservation ?',
      answer: `Prévenez Leno’o sur WhatsApp en indiquant votre référence. Pour une robe disponible, la caution est rendue avec ${percent(rules.cancelRefundPercent)} de l’acompte ; pour une robe à confectionner, seule la caution est rendue.`,
    },
  ];
}
