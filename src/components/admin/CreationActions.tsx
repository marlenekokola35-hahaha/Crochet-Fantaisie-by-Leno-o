'use client';

import { useState, type FormEvent } from 'react';
import { adminApi } from '@/lib/admin-api';
import { formatFcfa } from '@/lib/money';
import { CREATION_PAYMENT_KINDS, CREATION_PAYMENT_KIND_LABELS, type CreationPaymentKindValue } from '@/lib/rental/desk/creation';
import { parseAmount, shortDateTime, todayInputValue } from '@/lib/rental/desk/display';
import { PAYMENT_METHODS, PAYMENT_METHOD_LABELS, type RentalPaymentMethodValue } from '@/lib/rental/desk/labels';
import type { CreationDetailView } from '@/lib/rental/desk/views';
import type { CreationActionPayload } from '@/lib/validation/creation.schema';
import { useAdminAction } from './use-admin-action';

type Transition = CreationDetailView['transitions'][number];
type ManualPaymentMethod = (typeof PAYMENT_METHODS)[number];

export function CreationActions({ order }: { order: CreationDetailView }) {
  const action = useAdminAction((body: CreationActionPayload) => adminApi.creations.act(order.id, body));
  const closed = order.status === 'CLOSED' || order.status === 'CANCELLED';
  const defaultKind: CreationPaymentKindValue = order.status === 'REQUESTED' ? 'ADVANCE' : order.status === 'VIDEO_SENT' ? 'BALANCE' : 'REFUND';
  const suggest = (kind: CreationPaymentKindValue): string => {
    const value = kind === 'REFUND' ? Math.max(0, order.summary.received - order.summary.refunded) : kind === 'ADVANCE' ? Math.min(order.summary.advanceOutstanding || order.summary.outstanding, order.summary.outstanding) : order.summary.outstanding;
    return value > 0 ? String(value) : '';
  };

  const [kind, setKind] = useState<CreationPaymentKindValue>(defaultKind);
  const [amount, setAmount] = useState(() => suggest(defaultKind));
  const [method, setMethod] = useState<ManualPaymentMethod>('WAVE');
  const [receivedOn, setReceivedOn] = useState('');
  const [note, setNote] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const [voiding, setVoiding] = useState<string | null>(null);
  const [voidReason, setVoidReason] = useState('');
  const [cancelling, setCancelling] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [internal, setInternal] = useState(order.internalNote ?? '');

  async function pay(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLocalError(null);
    const parsed = parseAmount(amount);
    if (parsed === null || parsed <= 0) return setLocalError('Indique le montant en chiffres (FCFA).');
    const done = await action.run({ action: 'payment', kind, method, amount: parsed, ...(receivedOn ? { receivedOn } : {}), ...(note.trim() ? { note: note.trim() } : {}) });
    if (done) {
      setNote('');
      setReceivedOn('');
    }
  }

  const go = (transition: Transition) => action.run({ action: 'transition', to: transition.to as 'IN_PRODUCTION' });

  return (
    <>
      {order.transitions.length > 0 && (
        <section className="card action-panel" aria-labelledby="etape">
          <h2 id="etape">Étape suivante</h2>
          {order.transitions.map((transition) => (
            <div key={transition.to} className="field">
              <button type="button" className="btn" disabled={transition.blocked.length > 0 || action.pending} onClick={() => go(transition)}>
                {transition.label}
              </button>
              {transition.blocked.map((reason) => (
                <p key={reason} className="help-text">
                  {reason}
                </p>
              ))}
            </div>
          ))}
          {order.status === 'REQUESTED' && <p className="help-text">La commande est validée dès que l’avance est reçue.</p>}
          {order.status === 'VIDEO_SENT' && <p className="help-text">Envoie la vidéo, puis enregistre le solde : il se règle avant la livraison.</p>}
        </section>
      )}

      <section className="card" aria-labelledby="paiements-creation">
        <h2 id="paiements-creation">Paiements</h2>
        <dl className="kv">
          <dt>Prix convenu</dt>
          <dd>{formatFcfa(order.totalAmount)}</dd>
          <dt>Avance demandée</dt>
          <dd>{formatFcfa(order.advanceAmount)}</dd>
          <dt>Reçu</dt>
          <dd>{formatFcfa(order.summary.received)}</dd>
          {order.summary.refunded > 0 && (
            <>
              <dt>Remboursé</dt>
              <dd>{formatFcfa(order.summary.refunded)}</dd>
            </>
          )}
          <dt className="is-total">Reste à payer</dt>
          <dd>{formatFcfa(order.summary.outstanding)}</dd>
        </dl>

        {order.payments.length > 0 && (
          <ul className="line-list" style={{ marginTop: '0.75rem' }}>
            {order.payments.map((payment) => (
              <li key={payment.id} className={payment.voided ? 'is-voided' : undefined}>
                <span>
                  <strong>{CREATION_PAYMENT_KIND_LABELS[payment.kind as CreationPaymentKindValue] ?? payment.kind}</strong>
                  <span className="help-text">
                    {' '}
                    {shortDateTime(payment.receivedAt)} · {PAYMENT_METHOD_LABELS[payment.method as RentalPaymentMethodValue] ?? payment.method}
                    {payment.note ? ` · ${payment.note}` : ''}
                    {payment.voided ? ` · annulée : ${payment.voidReason ?? ''}` : ''}
                  </span>
                  {voiding === payment.id && (
                    <span className="confirm-box" style={{ display: 'grid' }}>
                      <span className="field">
                        <label htmlFor={`cvoid-${payment.id}`}>Motif de l’annulation</label>
                        <input id={`cvoid-${payment.id}`} value={voidReason} onChange={(event) => setVoidReason(event.target.value)} maxLength={200} />
                      </span>
                      <span className="form-actions">
                        <button type="button" className="btn btn-danger btn-small" disabled={action.pending || voidReason.trim().length < 3} onClick={async () => (await action.run({ action: 'void-payment', paymentId: payment.id, reason: voidReason })) && setVoiding(null)}>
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
                  <strong>{payment.kind === 'REFUND' ? '−' : '+'} {formatFcfa(payment.amount)}</strong>
                  {!payment.voided && !closed && voiding !== payment.id && (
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

        {order.status !== 'CLOSED' && (
          <form className="pay-form" onSubmit={pay} noValidate>
            <h3>Enregistrer un paiement</h3>
            <div className="pay-form-grid">
              <div className="field">
                <label htmlFor="cpay-kind">Type</label>
                <select
                  id="cpay-kind"
                  value={kind}
                  onChange={(event) => {
                    const next = event.target.value as CreationPaymentKindValue;
                    setKind(next);
                    setAmount(suggest(next));
                  }}
                >
                  {CREATION_PAYMENT_KINDS.map((value) => (
                    <option key={value} value={value}>
                      {CREATION_PAYMENT_KIND_LABELS[value]}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="cpay-amount">Montant (FCFA)</label>
                <input id="cpay-amount" inputMode="numeric" value={amount} onChange={(event) => setAmount(event.target.value)} />
              </div>
              <div className="field">
                <label htmlFor="cpay-method">Mode</label>
                <select id="cpay-method" value={method} onChange={(event) => setMethod(event.target.value as ManualPaymentMethod)}>
                  {PAYMENT_METHODS.map((value) => (
                    <option key={value} value={value}>
                      {PAYMENT_METHOD_LABELS[value]}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="cpay-date">Reçu le (facultatif)</label>
                <input id="cpay-date" type="date" value={receivedOn} max={todayInputValue()} onChange={(event) => setReceivedOn(event.target.value)} />
              </div>
            </div>
            <div className="field">
              <label htmlFor="cpay-note">Note (facultatif)</label>
              <input id="cpay-note" value={note} onChange={(event) => setNote(event.target.value)} maxLength={200} />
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
          </form>
        )}
      </section>

      {order.canCancel && (
        <section className="card" aria-labelledby="annulation-creation">
          <h2 id="annulation-creation">Annuler la commande</h2>
          {cancelling ? (
            <div className="confirm-box">
              <div className="field">
                <label htmlFor="ccancel-reason">Motif</label>
                <input id="ccancel-reason" value={cancelReason} onChange={(event) => setCancelReason(event.target.value)} maxLength={200} />
              </div>
              <p className="help-text">Aucune règle de remboursement n’est décidée pour les créations : rembourse, si tu le souhaites, avec une ligne « Remboursement » dans les paiements.</p>
              <div className="form-actions">
                <button type="button" className="btn btn-danger" disabled={action.pending || cancelReason.trim().length < 3} onClick={() => action.run({ action: 'cancel', reason: cancelReason })}>
                  Oui, annuler la commande
                </button>
                <button type="button" className="btn btn-quiet" onClick={() => setCancelling(false)}>
                  Garder la commande
                </button>
              </div>
            </div>
          ) : (
            <div className="form-actions">
              <button type="button" className="btn btn-quiet" onClick={() => setCancelling(true)}>
                Annuler cette commande…
              </button>
            </div>
          )}
        </section>
      )}

      <section className="card" aria-labelledby="note-creation">
        <h2 id="note-creation">Note interne</h2>
        <div className="field">
          <label htmlFor="cnote" className="visually-hidden">
            Note interne
          </label>
          <textarea id="cnote" rows={3} value={internal} onChange={(event) => setInternal(event.target.value)} maxLength={1000} />
        </div>
        <div className="form-actions">
          <button type="button" className="btn btn-quiet" disabled={action.pending} onClick={() => action.run({ action: 'note', note: internal })}>
            Enregistrer la note
          </button>
        </div>
      </section>
    </>
  );
}
