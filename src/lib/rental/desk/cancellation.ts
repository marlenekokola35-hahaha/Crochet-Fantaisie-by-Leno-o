import { netLineRentals, percentOf } from './amounts';

// Annulation (CDC RM-28, D-13). Le montant est CALCULÉ et PROPOSÉ à Leno'o, qui le valide (avec un motif si elle le modifie).
//   robe disponible   → caution reçue + 25 % de l'acompte restitués ;
//   robe en confection → caution reçue seulement.
// Réservation mixte : la règle s'applique ligne par ligne, au prorata de l'acompte.
// ❓ Non codé, faute de décision de la cliente : le délai limite d'annulation (RM-28), et le sort d'un solde déjà payé (proposé à 0, modifiable).

export interface CancelLine {
  kind: 'AVAILABLE' | 'MADE_TO_MEASURE';
  /** Montant de location de la ligne avant remise. */
  rentalAmount: number;
}

export interface CancelInput {
  lines: readonly CancelLine[];
  discountAmount: number;
  /** Acompte réellement reçu (lignes DOWN_PAYMENT non annulées). */
  downPaymentReceived: number;
  /** Solde réellement reçu : la règle ne le couvre pas, il est signalé mais proposé à 0. */
  balanceReceived: number;
  /** Déjà rendu à la cliente (remboursements de location). */
  rentalRefunded: number;
  /** Caution encore détenue : reçue − déjà restituée − retenues. */
  depositRefundable: number;
  /** Part de l'acompte restituée pour une robe disponible (25 par défaut). */
  refundPercent: number;
}

export interface CancelProposal {
  /** Part de l'acompte rendue (robes disponibles seulement). */
  downPaymentRefund: number;
  /** Caution rendue en entier. */
  depositRefund: number;
  total: number;
  /** Partie de l'acompte que Leno'o garde. */
  keptFromDownPayment: number;
  /** Solde déjà reçu et non couvert par la règle : à régler à la main avec la cliente. */
  balanceReceived: number;
}

export function proposeCancellation(input: CancelInput): CancelProposal {
  const shares = netLineRentals(input.lines.map((line) => line.rentalAmount), input.discountAmount);
  const totalNet = shares.reduce((sum, share) => sum + share, 0);

  // L'acompte se répartit entre les lignes au prorata de leur location nette ; seules les robes disponibles ouvrent un remboursement.
  let refundBase = 0;
  if (totalNet > 0) {
    refundBase = input.lines.reduce((sum, line, index) => (line.kind === 'AVAILABLE' ? sum + ((shares[index] as number) / totalNet) * input.downPaymentReceived : sum), 0);
  } else if (input.lines.length > 0 && input.lines.every((line) => line.kind === 'AVAILABLE')) {
    refundBase = input.downPaymentReceived;
  }
  const alreadyRefundedCap = Math.max(0, input.downPaymentReceived - input.rentalRefunded);
  const downPaymentRefund = Math.min(percentOf(refundBase, input.refundPercent), alreadyRefundedCap);
  const depositRefund = Math.max(0, input.depositRefundable);
  return {
    downPaymentRefund,
    depositRefund,
    total: downPaymentRefund + depositRefund,
    keptFromDownPayment: Math.max(0, input.downPaymentReceived - input.rentalRefunded - downPaymentRefund),
    balanceReceived: input.balanceReceived,
  };
}
