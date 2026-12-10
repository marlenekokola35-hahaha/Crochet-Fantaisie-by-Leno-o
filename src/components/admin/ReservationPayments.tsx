'use client';

import { useState, type FormEvent } from 'react';
import { adminApi } from '@/lib/admin-api';
import { formatFcfa } from '@/lib/money';
import { parseAmount, shortDateTime, todayInputValue } from '@/lib/rental/desk/display';
import { MANUAL_PAYMENT_KINDS, PAYMENT_KIND_LABELS, PAYMENT_METHODS, PAYMENT_METHOD_LABELS, type ManualPaymentKind, type ManualRentalPaymentMethodValue } from '@/lib/rental/desk/labels';
import type { LedgerView, PaymentView } from '@/lib/rental/desk/views';
import { useAdminAction } from './use-admin-action';

interface Props {
  reservationId: string;
  ledger: LedgerView;
  payments: PaymentView[];
  /** Réservation clôturée, expirée ou annulée : plus de saisie. */
  locked: boolean;
}

/** Montant suggéré selon le type : ce qui reste à recevoir ou à rendre (la saisie reste libre, le serveur revérifie). */
function suggested(kind: ManualPaymentKind, ledger: LedgerView): number {
  switch (kind) {
    case 'DOWN_PAYMENT':
      return ledger.downPaymentOutstanding;
    case 'BALANCE':
      return ledger.rentalOutstanding;
    case 'DEPOSIT_RECEIVED':
      return ledger.depositOutstanding;
    case 'EXTRA_CHARGE_PAID':
      return ledger.owedByCustomer;
    case 'DEPOSIT_REFUNDED':
      return ledger.depositRefundable;
    case 'REFUND':
      return Math.max(0, ledger.rentalReceived - ledger.rentalRefunded);
  }
}

function defaultKind(ledger: LedgerView): ManualPaymentKind {
  if (ledger.downPaymentOutstanding > 0) return 'DOWN_PAYMENT';
  if (ledger.rentalOutstanding > 0) return 'BALANCE';
  if (ledger.depositOutstanding > 0) return 'DEPOSIT_RECEIVED';
  if (ledger.owedByCustomer > 0) return 'EXTRA_CHARGE_PAID';
  if (ledger.depositRefundable > 0) return 'DEPOSIT_REFUNDED';
  return 'BALANCE';
}

const RECEIVED_KINDS: readonly string[] = ['DOWN_PAYMENT', 'BALANCE', 'DEPOSIT_RECEIVED', 'EXTRA_CHARGE_PAID'];

export function ReservationPayments({ reservationId, ledger, payments, locked }: Props) {
  const action = useAdminAction((body: Parameters<typeof adminApi.reservations.act>[1]) => adminApi.reservations.act(reservationId, body));
  const [kind, setKind] = useState<ManualPaymentKind>(() => defaultKind(ledger));
  const [amount, setAmount] = useState(() => String(suggested(defaultKind(ledger), ledger) || ''));
  const [method, setMethod] = useState<ManualRentalPaymentMethodValue>('WAVE');
  const [receivedOn, setReceivedOn] = useState('');
  const [providerRef, setProviderRef] = useState('');
  const [note, setNote] = useState('');
  const [voiding, setVoiding] = useState<string | null>(null);
  const [voidReason, setVoidReason] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  function changeKind(next: ManualPaymentKind) {
    setKind(next);
    const value = suggested(next, ledger);
    setAmount(value > 0 ? String(value) : '');
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLocalError(null);
    const parsed = parseAmount(amount);
    if (parsed === null || parsed <= 0) {
      setLocalError('Indique le montant en chiffres (FCFA).');
      return;
    }
    const done = await action.run({
      action: 'payment',
      kind,
      method,
      amount: parsed,
      ...(receivedOn ? { receivedOn } : {}),
      ...(providerRef.trim() ? { providerRef: providerRef.trim() } : {}),
      ...(note.trim() ? { note: note.trim() } : {}),
    });
    if (done) {
      setProviderRef('');
      setNote('');
      setReceivedOn('');
    }
  }

  async function voidLine(paymentId: string) {
    const done = await action.run({ action: 'void-payment', paymentId, reason: voidReason });
    if (done) {
      setVoiding(null);
      setVoidReason('');
    }
  }

  return (
    <section className="card" aria-labelledby="paiements">
      <h2 id="paiements">Paiements</h2>

      <dl className="kv">
        <dt>Location après remise</dt>
        <dd>{formatFcfa(ledger.rentalNet)}</dd>
        <dt>Livraison</dt>
        <dd>{ledger.deliveryFeeKnown ? formatFcfa(ledger.rentalDue - ledger.rentalNet) : 'à confirmer'}</dd>
        <dt>Reçu pour la location</dt>
        <dd>{formatFcfa(ledger.rentalReceived)}</dd>
        {ledger.rentalRefunded > 0 && (
          <>
            <dt>Remboursé</dt>
            <dd>{formatFcfa(ledger.rentalRefunded)}</dd>
          </>
        )}
        <dt className="is-total">Reste à payer</dt>
        <dd>{formatFcfa(ledger.rentalOutstanding)}</dd>
        <dt>Caution reçue</dt>
        <dd>{formatFcfa(ledger.depositReceived)}</dd>
        {ledger.chargesTotal > 0 && (
          <>
            <dt>Retenues et pénalités</dt>
            <dd>{formatFcfa(ledger.chargesTotal)}</dd>
          </>
        )}
        {ledger.depositRefundable > 0 && (
          <>
            <dt>Caution à rendre</dt>
            <dd>{formatFcfa(ledger.depositRefundable)}</dd>
          </>
        )}
        {ledger.owedByCustomer > 0 && (
          <>
            <dt>Dû par la cliente</dt>
            <dd>{formatFcfa(ledger.owedByCustomer)}</dd>
          </>
        )}
      </dl>
      {!ledger.deliveryFeeKnown && <p className="help-text">Les frais de livraison ne sont pas fixés : ils ne sont pas comptés dans le reste à payer.</p>}

      <h3>Lignes</h3>
      {payments.length === 0 ? (
        <p className="help-text">Aucun paiement enregistré.</p>
      ) : (
        <ul className="line-list">
          {payments.map((payment) => (
            <li key={payment.id} className={payment.voided ? 'is-voided' : undefined}>
              <span>
                <strong>{PAYMENT_KIND_LABELS[payment.kind]}</strong>
                <span className="help-text">
                  {' '}
                  {shortDateTime(payment.receivedAt)} · {PAYMENT_METHOD_LABELS[payment.method]}
                  {payment.providerRef ? ` · réf. ${payment.providerRef}` : ''}
                  {payment.note ? ` · ${payment.note}` : ''}
                  {payment.voided ? ` · annulée : ${payment.voidReason ?? ''}` : ''}
                </span>
                {voiding === payment.id && (
                  <span className="confirm-box" style={{ display: 'grid' }}>
                    <span className="field">
                      <label htmlFor={`void-${payment.id}`}>Motif de l’annulation</label>
                      <input id={`void-${payment.id}`} value={voidReason} onChange={(event) => setVoidReason(event.target.value)} maxLength={200} placeholder="Saisi deux fois, mauvais montant…" />
                    </span>
                    <span className="form-actions">
                      <button type="button" className="btn btn-danger btn-small" disabled={action.pending || voidReason.trim().length < 3} onClick={() => voidLine(payment.id)}>
                        Annuler cette ligne
                      </button>
                      <button type="button" className="btn btn-quiet btn-small" onClick={() => setVoiding(null)}>
                        Garder
                      </button>
                    </span>
                  </span>
                )}
              </span>
              <span style={{ textAlign: 'right' }}>
                <strong>
                  {RECEIVED_KINDS.includes(payment.kind) ? '+' : payment.kind === 'DEPOSIT_REFUNDED' || payment.kind === 'REFUND' ? '−' : ''} {formatFcfa(payment.amount)}
                </strong>
                {!payment.voided && !payment.isCharge && !locked && voiding !== payment.id && (
                  <>
                    <br />
                    <button type="button" className="btn-link" onClick={() => setVoiding(payment.id)}>
                      Annuler
                    </button>
                  </>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}

      {!locked && (
        <form className="pay-form" onSubmit={submit} noValidate>
          <h3>Enregistrer un paiement</h3>
          <div className="pay-form-grid">
            <div className="field">
              <label htmlFor="pay-kind">Type</label>
              <select id="pay-kind" value={kind} onChange={(event) => changeKind(event.target.value as ManualPaymentKind)}>
                {MANUAL_PAYMENT_KINDS.map((value) => (
                  <option key={value} value={value}>
                    {PAYMENT_KIND_LABELS[value]}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="pay-amount">Montant (FCFA)</label>
              <input id="pay-amount" inputMode="numeric" value={amount} onChange={(event) => setAmount(event.target.value)} aria-invalid={Boolean(action.fieldError('amount') || localError)} />
            </div>
            <div className="field">
              <label htmlFor="pay-method">Mode</label>
              <select id="pay-method" value={method} onChange={(event) => setMethod(event.target.value as ManualRentalPaymentMethodValue)}>
                {PAYMENT_METHODS.map((value) => (
                  <option key={value} value={value}>
                    {PAYMENT_METHOD_LABELS[value]}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="pay-date">Reçu le (facultatif)</label>
              <input id="pay-date" type="date" value={receivedOn} max={todayInputValue()} onChange={(event) => setReceivedOn(event.target.value)} />
            </div>
          </div>
          <div className="pay-form-grid">
            <div className="field">
              <label htmlFor="pay-ref">Référence du paiement (facultatif)</label>
              <input id="pay-ref" value={providerRef} onChange={(event) => setProviderRef(event.target.value)} maxLength={60} />
            </div>
            <div className="field">
              <label htmlFor="pay-note">Note (facultatif)</label>
              <input id="pay-note" value={note} onChange={(event) => setNote(event.target.value)} maxLength={200} />
            </div>
          </div>
          {(localError || action.error) && (
            <p className="alert-error" role="alert">
              {localError ?? action.fieldError('amount') ?? action.error}
            </p>
          )}
          <div className="form-actions">
            <button type="submit" className="btn" disabled={action.pending}>
              {action.pending ? 'Enregistrement…' : 'Enregistrer'}
            </button>
          </div>
          <p className="help-text">Une ligne saisie par erreur ne se supprime pas : annule-la avec un motif, elle reste dans l’historique.</p>
        </form>
      )}
    </section>
  );
}
