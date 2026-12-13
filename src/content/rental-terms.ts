import type { ContractData } from '@/lib/rental/desk/contract';
import { formatFcfa } from '@/lib/money';

// Conditions de location reprises dans le contrat PDF (RM-38, RM-39).
// ❓ TEXTE PROVISOIRE : le texte définitif des conditions vient de la cliente (CDC §14.1-10, H7) et doit être relu, si possible par un
// professionnel. Ce fichier ne reprend que des règles DÉJÀ DÉCIDÉES (registre du CDC, §2.1) : rien n'est inventé. Quand le texte de la
// cliente arrive, il remplace `contractClauses` (et la page /conditions-de-location, étape 8) ; le reste du contrat ne change pas.

export const RENTAL_TERMS_REVIEWED = false;

const money = (amount: number): string => formatFcfa(amount);

export function contractClauses(data: ContractData): string[] {
  const { rules, amounts } = data;
  return [
    'Location à Bouaké uniquement. La robe est livrée chez la locataire à l’adresse indiquée ; l’essayage a lieu à la livraison, sans frais, une fois la location payée en totalité.',
    `Acompte : ${money(amounts.downPayment)} à la réservation pour bloquer les dates ; le solde est payé avant la livraison.`,
    `Caution : ${money(amounts.deposit)}, payée en une fois avant la remise de la robe. La robe n’est jamais remise sans caution reçue. La caution n’est pas un paiement de la location.`,
    'Pièce d’identité vérifiée en main propre à la livraison (le type de pièce est noté, sans copie ni numéro) et contrat signé par la locataire avant la remise.',
    `Retour : à la date et à l’heure indiquées. Retard : ${rules.latePenaltyPercent} % de la caution par jour de retard (${money(rules.latePenaltyPerDay)} par jour).`,
    'Entretien : la locataire fait nettoyer la robe au pressing et la rend dans l’état où elle l’a reçue ; si le loueur doit refaire l’entretien, les frais réels sont retenus sur la caution.',
    'Dégâts : en cas de dégât réparable, le prix exact de la réparation est retenu, avec un motif. Les retenues sont prises d’abord sur la caution.',
    'Perte ou robe irréparable : la locataire doit la valeur de remplacement de la robe ; le prix de location et la caution déjà versés s’imputent sur cette valeur, et seule la différence éventuelle reste à payer.',
    `Restitution : la caution est rendue au plus tard ${rules.depositRefundHours} h après le retour, une fois la robe contrôlée.`,
    `Annulation : pour une robe disponible, la caution et ${rules.cancelRefundPercent} % de l’acompte sont restitués ; pour une robe à confectionner, la caution seule.`,
    'Annulation : délai de 72 heures après la réservation ; après le paiement intégral, 80 % remboursés et 20 % retenus. Aucun retard de retour n’est toléré ; le retour est à la charge de la locataire.',
    'État de la robe : des photos peuvent être prises au départ et au retour pour constater son état.',
  ];
}
