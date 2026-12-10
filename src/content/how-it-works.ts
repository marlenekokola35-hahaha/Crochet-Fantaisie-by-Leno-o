import { fcfa, hours, percent, depositRange, deliveryFeeRange, lateFeePerDay, type SiteRules, LATE_EXAMPLE_DEPOSIT } from './site-rules';

// Page « Comment ça marche » (CDC §17.5) : huit étapes, puis les règles à connaître. Rien n'est inventé : chaque phrase reprend une règle du registre
// (D-32 à D-40, RM-13, RM-28, §20). Ce qui n'est pas décidé (lieu du retour, date limite d'annulation, tolérance de retard) n'est pas affirmé.

export interface HowStep {
  title: string;
  text: string;
}

export function howItWorksSteps(rules: SiteRules): HowStep[] {
  return [
    {
      title: 'Choisir',
      text: 'Parcourez la collection et ouvrez la fiche de la robe qui vous plaît : tailles, mesures, tarifs, caution, consignes d’entretien et calendrier des disponibilités y sont réunis.',
    },
    {
      title: 'Demander',
      text: `Choisissez vos dates, indiquez l’occasion, vos coordonnées et votre quartier à Bouaké. La robe est bloquée pour vous pendant ${hours(rules.holdHours)}, le temps que votre demande soit confirmée. Sans acompte reçu dans ce délai, les dates sont libérées.`,
    },
    {
      title: 'Confirmer',
      text: 'Leno’o vérifie votre demande et vous écrit sur WhatsApp pour confirmer les modalités.',
    },
    {
      title: 'Payer',
      text: `L’acompte de ${percent(rules.downPaymentPercent)} confirme la réservation. Le solde et la caution se règlent avant la livraison : la robe n’est remise qu’une fois tout reçu. Paiement par Wave, Orange Money, MTN, Moov ou en espèces ; Leno’o confirme chaque paiement.`,
    },
    {
      title: 'Recevoir et essayer',
      text: `Leno’o vous livre la robe chez vous, à Bouaké, vérifie votre pièce d’identité en main propre et vous fait signer le contrat. Vous essayez ensuite la robe sur place, sans frais. La livraison est facturée selon votre quartier (${deliveryFeeRange()}) ; Leno’o vous en confirme le montant.`,
    },
    {
      title: 'Profiter',
      text: 'Portez la robe pendant la durée convenue. La location se compte par tranches de 24 heures.',
    },
    {
      title: 'Retourner',
      text: 'Rendez la robe à la date et à l’heure prévues, nettoyée au pressing et dans l’état où vous l’avez reçue. Son état est contrôlé au retour. Leno’o vous précise les modalités du retour à la confirmation.',
    },
    {
      title: 'Clôturer',
      text: `Après le contrôle, votre caution vous est rendue au plus tard ${hours(rules.depositRefundHours)} après le retour, sous réserve d’éventuelles retenues justifiées.`,
    },
  ];
}

/**
 * Version courte des huit étapes pour l'accueil (grille d'étapes, lot J). Mêmes faits que `howItWorksSteps`, mêmes réglages :
 * rien de nouveau n'est affirmé ; le détail reste sur /comment-ca-marche.
 */
export function howItWorksGlance(rules: SiteRules): HowStep[] {
  return [
    { title: 'Choisir', text: 'Ouvrez la fiche de la robe qui vous plaît : tailles, tarifs, caution et disponibilités y sont réunis.' },
    { title: 'Demander', text: `Choisissez vos dates et votre quartier à Bouaké. La robe est bloquée pour vous pendant ${hours(rules.holdHours)}.` },
    { title: 'Confirmer', text: 'Leno’o vérifie votre demande et vous écrit sur WhatsApp pour confirmer les modalités.' },
    { title: 'Payer', text: `L’acompte de ${percent(rules.downPaymentPercent)} confirme la réservation. Le solde et la caution se règlent avant la livraison.` },
    { title: 'Recevoir et essayer', text: 'Leno’o vous livre la robe chez vous, à Bouaké. Vous l’essayez sur place, sans frais.' },
    { title: 'Profiter', text: 'Portez la robe pendant la durée convenue. La location se compte par tranches de 24 heures.' },
    { title: 'Retourner', text: 'Rendez la robe à la date prévue, nettoyée au pressing. Son état est contrôlé au retour.' },
    { title: 'Clôturer', text: `Votre caution vous est rendue au plus tard ${hours(rules.depositRefundHours)} après le retour, sous réserve d’éventuelles retenues justifiées.` },
  ];
}

export interface RuleItem {
  title: string;
  text: string;
}

/** Les règles que la page doit expliquer clairement : caution, retard, nettoyage, dégâts, perte, annulation (CDC §17.5). */
export function rulesToKnow(rules: SiteRules): RuleItem[] {
  return [
    {
      title: 'La caution',
      text: `Elle est fixée par robe, ${depositRange()}, et indiquée sur chaque fiche. Elle se paie en une fois avant la remise de la robe, jamais après. Ce n’est pas un paiement de la location : elle vous est rendue au plus tard ${hours(rules.depositRefundHours)} après le retour, une fois la robe contrôlée.`,
    },
    {
      title: 'Le retard',
      text: `Un retard de retour coûte ${percent(rules.latePenaltyPercent)} de la caution par jour. Pour une caution de ${fcfa(LATE_EXAMPLE_DEPOSIT)}, cela fait ${fcfa(lateFeePerDay(rules))} par jour. Le montant est retenu d’abord sur la caution.`,
    },
    {
      title: 'Le nettoyage',
      text: 'Vous faites nettoyer la robe au pressing et vous la rendez dans l’état où vous l’avez reçue. Chaque fiche donne les consignes d’entretien à montrer au pressing. Si Leno’o doit refaire l’entretien, les frais réels sont retenus sur la caution.',
    },
    {
      title: 'Les dégâts',
      text: 'Pour un dégât réparable, le prix exact de la réparation est retenu, avec son motif, d’abord sur la caution.',
    },
    {
      title: 'La perte',
      text: 'Si la robe est perdue ou irréparable, vous devez sa valeur de remplacement. Le prix de location et la caution déjà versés s’imputent sur cette valeur : seule la différence éventuelle reste à payer.',
    },
    {
      title: 'L’annulation',
      text: `Pour une robe disponible, la caution est rendue avec ${percent(rules.cancelRefundPercent)} de l’acompte. Pour une robe à confectionner, seule la caution est rendue. Prévenez Leno’o sur WhatsApp en indiquant votre référence.`,
    },
  ];
}
