import { RENTAL_TERMS_REVIEWED } from '@/content/rental-terms';
import { fcfa, hours, percent, depositRange, deliveryFeeRange, lateFeePerDay, LATE_EXAMPLE_DEPOSIT, type SiteRules } from './site-rules';

// Page « Conditions de location » (CDC §17.11). ❓ TEXTE PROVISOIRE, comme `contractClauses` : il ne reprend que des règles DÉJÀ DÉCIDÉES et
// affiche un bandeau « en cours de validation » tant que `RENTAL_TERMS_REVIEWED` est faux (CDC §14.1-10). Le texte définitif de la cliente
// remplacera ces sections ; les nombres, eux, restent lus dans les réglages de la location.

export interface ConditionSection {
  title: string;
  paragraphs: string[];
}

export const CONDITIONS_UNDER_REVIEW = !RENTAL_TERMS_REVIEWED;

export function rentalConditions(rules: SiteRules): ConditionSection[] {
  return [
    {
      title: 'Zone de service et livraison',
      paragraphs: [
        'La location est proposée à Bouaké uniquement. La robe est livrée chez vous, à l’adresse indiquée ; il n’y a ni retrait ni boutique.',
        `La livraison est facturée selon le quartier (${deliveryFeeRange()}). Leno’o vous confirme le montant avant la livraison. L’essayage, à la livraison, est gratuit.`,
      ],
    },
    {
      title: 'Réservation et acompte',
      paragraphs: [
        `Votre demande bloque la robe pendant ${hours(rules.holdHours)}. Elle est confirmée par Leno’o à la réception de l’acompte de ${percent(rules.downPaymentPercent)} du prix de location, qui bloque les dates.`,
        'La durée minimale de location est d’une journée. Il est conseillé de réserver au moins un mois à l’avance.',
        'La location standard dure 24 heures. Au moins 24 heures séparent le retour d’une robe de sa remise en location suivante.',
      ],
    },
    {
      title: 'Paiements',
      paragraphs: [
        'Les paiements se font par Wave, Orange Money, MTN, Moov ou en espèces. Chaque paiement est confirmé à la main par Leno’o. Les numéros de paiement vous sont communiqués sur WhatsApp après la confirmation de votre demande.',
        'Le solde de la location est payé avant la livraison : l’essayage a lieu une fois la location payée en totalité.',
      ],
    },
    {
      title: 'Caution',
      paragraphs: [
        `La caution est fixée par robe, ${depositRange()}, et indiquée sur sa fiche. Elle est payée en une fois avant la remise de la robe, qui n’est jamais remise sans caution reçue. La caution n’est pas un paiement de la location.`,
      ],
    },
    {
      title: 'Remise de la robe',
      paragraphs: [
        'Si la robe essayée ne vous convient pas, une autre robe vous est proposée, ou une nouvelle robe est confectionnée selon le modèle souhaité.',
        'À la livraison, Leno’o vérifie votre pièce d’identité en main propre (le type de pièce est noté, sans copie ni numéro) et vous fait signer le contrat avant de vous remettre la robe. Des photos peuvent être prises au départ et au retour pour constater l’état de la robe.',
      ],
    },
    {
      title: 'Retour et retard',
      paragraphs: [
        'La robe est rendue à la date et à l’heure indiquées. Le retour est à votre charge. Aucun retard n’est toléré.',
        `En cas de retard, ${percent(rules.latePenaltyPercent)} de la caution sont dus par jour de retard (${fcfa(lateFeePerDay(rules))} par jour pour une caution de ${fcfa(LATE_EXAMPLE_DEPOSIT)}). Pénalités et retenues sont prises d’abord sur la caution.`,
      ],
    },
    {
      title: 'Entretien',
      paragraphs: [
        'Vous faites nettoyer la robe au pressing et vous la rendez dans l’état où vous l’avez reçue. Si Leno’o doit refaire l’entretien, les frais réels sont retenus sur la caution.',
      ],
    },
    {
      title: 'Dégâts, perte',
      paragraphs: [
        'En cas de dégât réparable, le prix exact de la réparation est retenu, avec un motif.',
        'Si la robe est perdue ou irréparable, vous devez sa valeur de remplacement ; le prix de location et la caution déjà versés s’imputent sur cette valeur, et seule la différence éventuelle reste à payer.',
      ],
    },
    {
      title: 'Restitution de la caution',
      paragraphs: [`La caution est rendue au plus tard ${hours(rules.depositRefundHours)} après le retour, une fois la robe contrôlée, sous réserve des retenues justifiées ci-dessus. En général, elle est rendue quelques heures après la vérification.`],
    },
    {
      title: 'Annulation',
      paragraphs: [
        `Pour une robe disponible, la caution et ${percent(rules.cancelRefundPercent)} de l’acompte sont restitués. Pour une robe à confectionner, la caution seule est restituée.`,
        'Le délai d’annulation est de 72 heures après la réservation. Après le paiement intégral, 80 % de la somme est remboursée et 20 % sont retenus.',
      ],
    },
  ];
}
