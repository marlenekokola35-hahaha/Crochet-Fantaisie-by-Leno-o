import { netLineRentals } from './amounts';
import { computeLateFee, type LateFee } from './late-fee';
import type { ChargeKind, InspectionOutcomeValue } from './labels';

// Décompte du retour (CDC RM-30, RM-31, D-18, D-33, D-34). Fonction pure : elle PROPOSE les charges (pénalité de retard, entretien,
// réparation, perte), Leno'o les valide ou les corrige, puis elles sont enregistrées en lignes (ledger.ts). Les charges sont prises d'abord
// sur la caution ; le surplus éventuel est dû par la cliente (summarizeLedger : owedByCustomer).

export interface SettlementItem {
  itemId: string;
  name: string;
  outcome: InspectionOutcomeValue;
  /** Montant de location de la ligne avant remise. */
  rentalAmount: number;
  /** Caution de la ligne. */
  depositAmount: number;
  /** Valeur de remplacement figée à la demande ; null si elle n'a pas été renseignée. */
  replacementValue: number | null;
  /** Frais d'entretien réels saisis au contrôle (D-34). */
  cleaningAmount: number | null;
  /** Coût réel de la réparation saisi au contrôle (D-18). */
  damageAmount: number | null;
}

export interface ChargeProposal {
  kind: ChargeKind;
  itemId: string | null;
  /** null : le montant n'a pas pu être calculé (donnée manquante) ; Leno'o doit le saisir, il n'est jamais inventé. */
  amount: number | null;
  /** Motif proposé : il est conservé avec la ligne (« avec un motif »). */
  note: string;
}

export interface SettlementProposal {
  late: LateFee;
  charges: ChargeProposal[];
  /** Total des charges calculées (les montants manquants comptent pour 0). */
  total: number;
  /** Données manquantes à compléter avant de valider. */
  missing: string[];
}

/**
 * Perte ou robe irréparable (D-33) : la cliente doit la valeur de remplacement ; la location et la caution déjà versées s'imputent dessus.
 * S'ils la couvrent, Leno'o garde les deux et rien de plus n'est dû ; sinon la cliente paie la différence. Le montant dû de la ligne est donc
 * `max(valeur − location, caution)` : la caution est conservée en entier même si location + caution dépassent la valeur.
 */
export function lossCharge(input: { replacementValue: number; netRental: number; depositAmount: number }): number {
  return Math.max(input.replacementValue - input.netRental, input.depositAmount, 0);
}

export function proposeSettlement(input: {
  plannedReturnAt: Date;
  returnedAt: Date;
  depositTotal: number;
  latePercent: number;
  discountAmount: number;
  items: readonly SettlementItem[];
}): SettlementProposal {
  const late = computeLateFee({ plannedReturnAt: input.plannedReturnAt, returnedAt: input.returnedAt, depositTotal: input.depositTotal, percentPerDay: input.latePercent });
  const charges: ChargeProposal[] = [];
  const missing: string[] = [];

  if (late.days > 0) {
    charges.push({
      kind: 'LATE_PENALTY',
      itemId: null,
      amount: late.amount,
      note: `Retard de ${late.days} jour${late.days > 1 ? 's' : ''} : ${input.latePercent} % de la caution par jour.`,
    });
  }

  const netRentals = netLineRentals(input.items.map((item) => item.rentalAmount), input.discountAmount);
  input.items.forEach((item, index) => {
    switch (item.outcome) {
      case 'GOOD':
        break;
      case 'DIRTY':
        if (item.cleaningAmount === null) missing.push(`Frais d’entretien de « ${item.name} » (robe rendue sale).`);
        charges.push({ kind: 'CLEANING_WITHHELD', itemId: item.itemId, amount: item.cleaningAmount, note: `Entretien de « ${item.name} » refait par Leno’o (la cliente devait la rendre propre, D-34).` });
        break;
      case 'DAMAGE':
        if (item.damageAmount === null) missing.push(`Coût de la réparation de « ${item.name} » (dégâts).`);
        charges.push({ kind: 'DAMAGE_WITHHELD', itemId: item.itemId, amount: item.damageAmount, note: `Réparation de « ${item.name} » : coût réel (D-18).` });
        break;
      case 'LOSS':
        if (item.replacementValue === null) missing.push(`Valeur de remplacement de « ${item.name} » (robe perdue).`);
        charges.push({
          kind: 'LOSS_COMPENSATION',
          itemId: item.itemId,
          amount: item.replacementValue === null ? null : lossCharge({ replacementValue: item.replacementValue, netRental: netRentals[index] as number, depositAmount: item.depositAmount }),
          note: `Robe « ${item.name} » perdue ou irréparable : valeur de remplacement due, location et caution déjà versées imputées (D-33).`,
        });
        break;
    }
  });

  return { late, charges, total: charges.reduce((sum, charge) => sum + (charge.amount ?? 0), 0), missing };
}
