'use client';

import { useState } from 'react';
import { adminApi } from '@/lib/admin-api';
import type { ChecklistItem, Transition } from '@/lib/rental/desk/lifecycle';
import type { ReservationStatusValue } from '@/lib/rental/desk/labels';
import { useAdminAction } from './use-admin-action';

interface Props {
  reservationId: string;
  status: ReservationStatusValue;
  transitions: Transition[];
  deliveryChecklist: ChecklistItem[];
  closeChecklist: ChecklistItem[];
  canExtendHold: boolean;
}

/** Les passages qui engagent de l'argent ou la robe demandent une confirmation (CDC §7.2). */
const CONFIRMED_STEPS: readonly string[] = ['PICKED_UP', 'CLOSED'];

function Checklist({ title, items }: { title: string; items: ChecklistItem[] }) {
  return (
    <div>
      <h3>{title}</h3>
      <ul className="line-list">
        {items.map((item) => (
          <li key={item.key}>
            <span>
              <strong>{item.ok ? 'Fait' : 'À faire'}</strong> · {item.label}
              {!item.ok && item.hint && <span className="help-text"> {item.hint}</span>}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ReservationStatusBar({ reservationId, status, transitions, deliveryChecklist, closeChecklist, canExtendHold }: Props) {
  const action = useAdminAction((body: Parameters<typeof adminApi.reservations.act>[1]) => adminApi.reservations.act(reservationId, body));
  const [confirming, setConfirming] = useState<string | null>(null);
  const [hours, setHours] = useState('24');

  const showDelivery = status === 'READY' || status === 'CONFIRMED' || status === 'IN_PRODUCTION';
  const showClose = status === 'RETURNED';

  if (transitions.length === 0 && !canExtendHold) return null;

  async function go(to: 'IN_PRODUCTION' | 'READY' | 'PICKED_UP' | 'RETURNED' | 'CLOSED') {
    const done = await action.run({ action: 'transition', to });
    if (done) setConfirming(null);
  }

  return (
    <section className="card action-panel" aria-labelledby="etape-suivante">
      <h2 id="etape-suivante">Étape suivante</h2>

      {transitions.map((transition) => {
        const isBlocked = transition.blocked.length > 0;
        const needsConfirm = CONFIRMED_STEPS.includes(transition.to);
        return (
          <div key={transition.to} className="field">
            {confirming === transition.to ? (
              <div className="confirm-box" role="group" aria-label={`Confirmer : ${transition.label}`}>
                <p>
                  <strong>{transition.label} ?</strong> Cette étape est enregistrée dans l’historique.
                </p>
                <div className="form-actions">
                  <button type="button" className="btn" onClick={() => go(transition.to as 'PICKED_UP')} disabled={action.pending}>
                    {action.pending ? 'Enregistrement…' : 'Oui, confirmer'}
                  </button>
                  <button type="button" className="btn btn-quiet" onClick={() => setConfirming(null)} disabled={action.pending}>
                    Pas maintenant
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                className="btn"
                disabled={isBlocked || action.pending}
                aria-describedby={isBlocked ? `blocked-${transition.to}` : undefined}
                onClick={() => (needsConfirm ? setConfirming(transition.to) : go(transition.to as 'READY'))}
              >
                {transition.label}
              </button>
            )}
            {isBlocked && (
              <ul id={`blocked-${transition.to}`} className="help-text" style={{ margin: '0.5rem 0 0', paddingLeft: '1.1rem' }}>
                {transition.blocked.map((reason) => (
                  <li key={reason}>{reason}</li>
                ))}
              </ul>
            )}
          </div>
        );
      })}

      {action.error && (
        <p className="alert-error" role="alert">
          {action.error}
        </p>
      )}

      {showDelivery && deliveryChecklist.length > 0 && <Checklist title="Avant la livraison" items={deliveryChecklist} />}
      {showClose && <Checklist title="Avant la clôture" items={closeChecklist} />}

      {canExtendHold && (
        <div className="pay-form">
          <h3>Prolonger le blocage</h3>
          <p className="help-text">La robe reste bloquée pour cette demande tant que l’acompte n’est pas reçu.</p>
          <div className="inline-form">
            <div className="field">
              <label htmlFor="extend-hours">Prolonger de</label>
              <select id="extend-hours" value={hours} onChange={(event) => setHours(event.target.value)}>
                <option value="24">24 heures</option>
                <option value="48">48 heures</option>
                <option value="72">72 heures</option>
              </select>
            </div>
            <button type="button" className="btn btn-quiet" disabled={action.pending} onClick={() => action.run({ action: 'extend-hold', hours: Number(hours) })}>
              Prolonger
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
