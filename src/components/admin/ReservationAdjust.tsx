'use client';

import { useState, type FormEvent } from 'react';
import { adminApi } from '@/lib/admin-api';
import { formatFcfa } from '@/lib/money';
import { parseAmount } from '@/lib/rental/desk/display';
import { useAdminAction } from './use-admin-action';

interface Props {
  reservationId: string;
  rentalTotal: number;
  discountAmount: number;
  discountReason: string | null;
  deliveryFee: number | null;
  zones: Array<{ name: string; fee: number }>;
  locked: boolean;
}

/** Remise saisie à la main (RM-08) et frais de livraison du quartier (RM-03) : jamais inventés, jamais comptés 0 s'ils ne sont pas fixés. */
export function ReservationAdjust({ reservationId, rentalTotal, discountAmount, discountReason, deliveryFee, zones, locked }: Props) {
  const action = useAdminAction((body: Parameters<typeof adminApi.reservations.act>[1]) => adminApi.reservations.act(reservationId, body));
  const [discount, setDiscount] = useState(discountAmount > 0 ? String(discountAmount) : '');
  const [reason, setReason] = useState(discountReason ?? '');
  const [fee, setFee] = useState(deliveryFee === null ? '' : String(deliveryFee));
  const [localError, setLocalError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLocalError(null);
    setSaved(false);
    const discountValue = discount.trim() === '' ? 0 : parseAmount(discount);
    const feeValue = fee.trim() === '' ? null : parseAmount(fee);
    if (discountValue === null) return setLocalError('La remise doit être un nombre entier de FCFA.');
    if (fee.trim() !== '' && feeValue === null) return setLocalError('Les frais de livraison doivent être un nombre entier de FCFA (0 = livraison offerte).');
    const done = await action.run({ action: 'adjust', discountAmount: discountValue, ...(reason.trim() ? { discountReason: reason.trim() } : {}), deliveryFee: feeValue });
    setSaved(done);
  }

  return (
    <section className="card" aria-labelledby="ajustements">
      <h2 id="ajustements">Remise et livraison</h2>
      {locked ? (
        <p className="help-text">La robe est livrée : la remise et les frais de livraison ne se modifient plus.</p>
      ) : (
        <form className="product-form" onSubmit={submit} noValidate style={{ maxWidth: 'none' }}>
          <div className="field">
            <label htmlFor="adj-discount">Remise (FCFA, facultatif)</label>
            <input id="adj-discount" inputMode="numeric" value={discount} onChange={(event) => setDiscount(event.target.value)} placeholder="0" aria-invalid={Boolean(action.fieldError('discountAmount'))} />
            <p className="help-text">Sur une location de {formatFcfa(rentalTotal)}. L’acompte est recalculé.</p>
          </div>
          <div className="field">
            <label htmlFor="adj-reason">Motif de la remise</label>
            <input id="adj-reason" value={reason} onChange={(event) => setReason(event.target.value)} maxLength={120} placeholder="Première cliente, fidélité, photographe partenaire…" />
          </div>
          <div className="field">
            <label htmlFor="adj-fee">Frais de livraison (FCFA)</label>
            <input id="adj-fee" inputMode="numeric" value={fee} onChange={(event) => setFee(event.target.value)} placeholder="Laisse vide si à confirmer" />
            <p className="help-text">Vide = « à confirmer », jamais compté comme 0. Tape 0 pour offrir la livraison.</p>
            {zones.length > 0 && (
              <p className="badge-row">
                {zones.map((zone) => (
                  <button key={zone.name} type="button" className="btn btn-quiet btn-small" onClick={() => setFee(String(zone.fee))}>
                    {zone.name} · {formatFcfa(zone.fee)}
                  </button>
                ))}
              </p>
            )}
          </div>
          {(localError || action.error) && (
            <p className="alert-error" role="alert">
              {localError ?? action.fieldError('discountAmount') ?? action.error}
            </p>
          )}
          {saved && <p className="alert-success">Enregistré.</p>}
          <div className="form-actions">
            <button type="submit" className="btn" disabled={action.pending}>
              {action.pending ? 'Enregistrement…' : 'Enregistrer'}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
