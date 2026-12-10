'use client';

import { useState } from 'react';
import { adminApi } from '@/lib/admin-api';
import { formatFcfa } from '@/lib/money';
import { parseAmount } from '@/lib/rental/desk/display';
import { PAYMENT_METHODS, PAYMENT_METHOD_LABELS, type ManualRentalPaymentMethodValue } from '@/lib/rental/desk/labels';
import type { CancelProposalView } from '@/lib/rental/desk/views';
import { useAdminAction } from './use-admin-action';

interface Props {
  reservationId: string;
  proposal: CancelProposalView;
  hasMadeToMeasure: boolean;
}

/**
 * Annulation (RM-28) : le montant à rendre est CALCULÉ (caution reçue + 25 % de l'acompte pour une robe disponible ; caution seule pour une
 * robe en confection) et proposé à Leno'o, qui le valide. S'écarter du montant calculé exige un motif. Les dates se libèrent aussitôt.
 */
export function ReservationCancel({ reservationId, proposal, hasMadeToMeasure }: Props) {
  const action = useAdminAction((body: Parameters<typeof adminApi.reservations.act>[1]) => adminApi.reservations.act(reservationId, body));
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [down, setDown] = useState(String(proposal.downPaymentRefund));
  const [deposit, setDeposit] = useState(String(proposal.depositRefund));
  const [extra, setExtra] = useState('0');
  const [method, setMethod] = useState<ManualRentalPaymentMethodValue>('WAVE');
  const [adjustment, setAdjustment] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  const downValue = parseAmount(down);
  const depositValue = parseAmount(deposit);
  const extraValue = parseAmount(extra);
  const differs = downValue !== proposal.downPaymentRefund || depositValue !== proposal.depositRefund || extraValue !== 0;
  const total = (downValue ?? 0) + (depositValue ?? 0) + (extraValue ?? 0);

  async function confirm() {
    setLocalError(null);
    if (reason.trim().length < 3) return setLocalError('Indique le motif de l’annulation.');
    if (downValue === null || depositValue === null || extraValue === null) return setLocalError('Les montants doivent être des nombres entiers de FCFA (0 si rien à rendre).');
    if (differs && adjustment.trim().length < 3) return setLocalError('Indique pourquoi tu t’écartes du montant calculé.');
    await action.run({
      action: 'cancel',
      reason: reason.trim(),
      downPaymentRefund: downValue,
      depositRefund: depositValue,
      extraRefund: extraValue,
      method,
      ...(adjustment.trim() ? { adjustmentNote: adjustment.trim() } : {}),
    });
  }

  if (!open) {
    return (
      <section className="card" aria-labelledby="annulation">
        <h2 id="annulation">Annuler la réservation</h2>
        <p className="help-text">Les dates de la robe sont libérées tout de suite. Le montant à rendre est calculé pour toi.</p>
        <div className="form-actions">
          <button type="button" className="btn btn-quiet" onClick={() => setOpen(true)}>
            Annuler cette réservation…
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="card" aria-labelledby="annulation">
      <h2 id="annulation">Annuler la réservation</h2>
      <p className="help-text">
        {hasMadeToMeasure ? 'Robe en confection : la caution seule est rendue.' : `Robe disponible : la caution et ${proposal.refundPercent} % de l’acompte sont rendus.`} Montant calculé : {formatFcfa(proposal.total)} (acompte gardé :{' '}
        {formatFcfa(proposal.keptFromDownPayment)}).
      </p>
      {proposal.balanceReceived > 0 && <p className="alert-note">Un solde de {formatFcfa(proposal.balanceReceived)} est déjà payé : la règle ne le prévoit pas. Rends-le seulement si tu le décides, dans « Solde remboursé ».</p>}

      <div className="field">
        <label htmlFor="cancel-reason">Motif de l’annulation</label>
        <input id="cancel-reason" value={reason} onChange={(event) => setReason(event.target.value)} maxLength={200} placeholder="La cliente change de date, renonce…" />
      </div>
      <div className="pay-form-grid">
        <div className="field">
          <label htmlFor="cancel-down">Part de l’acompte rendue (FCFA)</label>
          <input id="cancel-down" inputMode="numeric" value={down} onChange={(event) => setDown(event.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="cancel-deposit">Caution rendue (FCFA)</label>
          <input id="cancel-deposit" inputMode="numeric" value={deposit} onChange={(event) => setDeposit(event.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="cancel-extra">Solde remboursé (FCFA)</label>
          <input id="cancel-extra" inputMode="numeric" value={extra} onChange={(event) => setExtra(event.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="cancel-method">Rendu par</label>
          <select id="cancel-method" value={method} onChange={(event) => setMethod(event.target.value as ManualRentalPaymentMethodValue)}>
            {PAYMENT_METHODS.map((value) => (
              <option key={value} value={value}>
                {PAYMENT_METHOD_LABELS[value]}
              </option>
            ))}
          </select>
        </div>
      </div>
      {differs && (
        <div className="field">
          <label htmlFor="cancel-adjust">Pourquoi ce montant diffère du calcul</label>
          <input id="cancel-adjust" value={adjustment} onChange={(event) => setAdjustment(event.target.value)} maxLength={200} />
        </div>
      )}
      {(localError || action.error) && (
        <p className="alert-error" role="alert">
          {localError ?? action.fieldError('adjustmentNote') ?? action.error}
        </p>
      )}
      <div className="confirm-box">
        <p>
          <strong>Confirmer l’annulation ? Tu rends {formatFcfa(total)}.</strong> Cette action est définitive et enregistrée dans l’historique.
        </p>
        <div className="form-actions">
          <button type="button" className="btn btn-danger" disabled={action.pending} onClick={confirm}>
            {action.pending ? 'Annulation…' : 'Oui, annuler la réservation'}
          </button>
          <button type="button" className="btn btn-quiet" disabled={action.pending} onClick={() => setOpen(false)}>
            Garder la réservation
          </button>
        </div>
      </div>
    </section>
  );
}
