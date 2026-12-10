'use client';

import { useState } from 'react';
import { adminApi } from '@/lib/admin-api';
import { formatFcfa } from '@/lib/money';
import { dateTime, parseAmount, plural } from '@/lib/rental/desk/display';
import { PAYMENT_KIND_LABELS, PAYMENT_METHODS, PAYMENT_METHOD_LABELS, type ManualRentalPaymentMethodValue } from '@/lib/rental/desk/labels';
import type { LedgerView, SettlementView } from '@/lib/rental/desk/views';
import { useAdminAction } from './use-admin-action';

interface Props {
  reservationId: string;
  settlement: SettlementView;
  ledger: LedgerView;
}

interface ChargeDraft {
  key: string;
  kind: SettlementView['charges'][number]['kind'];
  itemId: string | null;
  label: string;
  amount: string;
  note: string;
  missing: boolean;
}

/**
 * Décompte du retour (RM-30, RM-31) : le système PROPOSE la pénalité de retard (10 % de la caution par jour), l'entretien, la réparation
 * ou la perte ; Leno'o corrige un montant si besoin, puis VALIDE. Rien n'est prélevé tant qu'elle n'a pas validé. Les charges sont prises
 * d'abord sur la caution ; la caution restante se rend ensuite, et un éventuel surplus reste dû par la cliente.
 */
export function ReservationSettlement({ reservationId, settlement, ledger }: Props) {
  const action = useAdminAction((body: Parameters<typeof adminApi.reservations.act>[1]) => adminApi.reservations.act(reservationId, body));
  const [drafts, setDrafts] = useState<ChargeDraft[]>(() =>
    settlement.charges.map((charge, index) => ({
      key: `${charge.kind}-${charge.itemId ?? 'all'}-${index}`,
      kind: charge.kind,
      itemId: charge.itemId,
      label: charge.itemName ? `${PAYMENT_KIND_LABELS[charge.kind]} — ${charge.itemName}` : PAYMENT_KIND_LABELS[charge.kind],
      amount: charge.amount === null ? '' : String(charge.amount),
      note: charge.note,
      missing: charge.amount === null,
    })),
  );
  const [confirming, setConfirming] = useState(false);
  const [method, setMethod] = useState<ManualRentalPaymentMethodValue>('WAVE');
  const [localError, setLocalError] = useState<string | null>(null);

  const total = drafts.reduce((sum, draft) => sum + (parseAmount(draft.amount) ?? 0), 0);
  const patch = (key: string, change: Partial<ChargeDraft>) => setDrafts((current) => current.map((draft) => (draft.key === key ? { ...draft, ...change } : draft)));

  async function validate() {
    setLocalError(null);
    const charges = [];
    for (const draft of drafts) {
      const amount = draft.amount.trim() === '' ? 0 : parseAmount(draft.amount);
      if (amount === null) return setLocalError(`Montant invalide pour « ${draft.label} ».`);
      if (draft.missing && draft.amount.trim() === '') return setLocalError(`Saisis le montant de « ${draft.label} » (il ne peut pas être calculé).`);
      charges.push({ kind: draft.kind, ...(draft.itemId ? { itemId: draft.itemId } : {}), amount, note: draft.note.trim() || PAYMENT_KIND_LABELS[draft.kind] });
    }
    const done = await action.run({ action: 'settle', charges });
    if (done) setConfirming(false);
  }

  async function refund() {
    await action.run({ action: 'payment', kind: 'DEPOSIT_REFUNDED', method, amount: ledger.depositRefundable });
  }

  return (
    <section className="card" aria-labelledby="decompte">
      <h2 id="decompte">Décompte du retour</h2>
      <p className="help-text">
        Rendue le {dateTime(settlement.returnedAt)} · retour prévu le {dateTime(settlement.plannedReturnAt)}.
      </p>
      {settlement.lateDays > 0 ? (
        <p className="alert-note">
          Retard de {settlement.lateDays} {plural(settlement.lateDays, 'jour', 'jours')} : {settlement.latePercent} % de la caution par jour = {formatFcfa(settlement.latePerDay)} par jour.
        </p>
      ) : (
        <p className="help-text">Rendue à l’heure : pas de pénalité de retard.</p>
      )}

      {settlement.validated ? (
        <p className="alert-success">Décompte validé. Il se revalide tant que la caution n’est pas rendue.</p>
      ) : (
        <p className="help-text">Vérifie les montants proposés, corrige-les si besoin, puis valide.</p>
      )}

      {drafts.length === 0 ? (
        <p className="help-text">Aucune retenue : la robe est rendue en bon état, à l’heure.</p>
      ) : (
        <ul className="line-list">
          {drafts.map((draft) => (
            <li key={draft.key} style={{ display: 'grid' }}>
              <strong>{draft.label}</strong>
              <div className="pay-form-grid">
                <div className="field">
                  <label htmlFor={`amount-${draft.key}`}>Montant (FCFA)</label>
                  <input id={`amount-${draft.key}`} inputMode="numeric" value={draft.amount} onChange={(event) => patch(draft.key, { amount: event.target.value })} aria-invalid={draft.missing && draft.amount.trim() === ''} />
                </div>
                <div className="field">
                  <label htmlFor={`note-${draft.key}`}>Motif</label>
                  <input id={`note-${draft.key}`} value={draft.note} onChange={(event) => patch(draft.key, { note: event.target.value })} maxLength={200} />
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
      {settlement.missing.length > 0 && (
        <ul className="alert-error" style={{ paddingLeft: '1.5rem' }}>
          {settlement.missing.map((message) => (
            <li key={message}>{message}</li>
          ))}
        </ul>
      )}
      <p>
        <strong>Total des charges : {formatFcfa(total)}</strong>
      </p>

      {(localError || action.error) && (
        <p className="alert-error" role="alert">
          {localError ?? action.fieldError('charges') ?? action.error}
        </p>
      )}

      {confirming ? (
        <div className="confirm-box" role="group" aria-label="Confirmer le décompte">
          <p>
            <strong>Valider un décompte de {formatFcfa(total)} ?</strong> Ces charges sont prises sur la caution ({formatFcfa(ledger.depositReceived)} reçue).
          </p>
          <div className="form-actions">
            <button type="button" className="btn" disabled={action.pending} onClick={validate}>
              {action.pending ? 'Enregistrement…' : 'Oui, valider'}
            </button>
            <button type="button" className="btn btn-quiet" disabled={action.pending} onClick={() => setConfirming(false)}>
              Revoir
            </button>
          </div>
        </div>
      ) : (
        <div className="form-actions">
          <button type="button" className="btn" disabled={action.pending} onClick={() => setConfirming(true)}>
            {settlement.validated ? 'Revalider le décompte' : 'Valider le décompte'}
          </button>
        </div>
      )}

      {settlement.validated && (
        <div className="pay-form">
          <h3>Caution</h3>
          <dl className="kv">
            <dt>Reçue</dt>
            <dd>{formatFcfa(ledger.depositReceived)}</dd>
            <dt>Retenue</dt>
            <dd>{formatFcfa(ledger.chargesFromDeposit)}</dd>
            <dt>Déjà rendue</dt>
            <dd>{formatFcfa(ledger.depositRefunded)}</dd>
            <dt className="is-total">À rendre</dt>
            <dd>{formatFcfa(ledger.depositRefundable)}</dd>
          </dl>
          {ledger.depositRefundable > 0 && (
            <>
              <p className={settlement.refundOverdue ? 'alert-error' : 'help-text'}>
                {settlement.refundOverdue ? 'Restitution en retard : ' : ''}à rendre au plus tard {settlement.refundDueAt ? dateTime(settlement.refundDueAt) : '24 h après le retour'}.
              </p>
              <div className="inline-form">
                <div className="field">
                  <label htmlFor="refund-method">Rendue par</label>
                  <select id="refund-method" value={method} onChange={(event) => setMethod(event.target.value as ManualRentalPaymentMethodValue)}>
                    {PAYMENT_METHODS.map((value) => (
                      <option key={value} value={value}>
                        {PAYMENT_METHOD_LABELS[value]}
                      </option>
                    ))}
                  </select>
                </div>
                <button type="button" className="btn" disabled={action.pending} onClick={refund}>
                  J’ai rendu {formatFcfa(ledger.depositRefundable)}
                </button>
              </div>
            </>
          )}
          {ledger.owedByCustomer > 0 && (
            <p className="alert-note">
              La cliente doit encore {formatFcfa(ledger.owedByCustomer)} (les retenues dépassent la caution). Enregistre son paiement dans « Paiements », type « Complément payé ».
            </p>
          )}
        </div>
      )}
    </section>
  );
}
