'use client';

import { useState, type FormEvent } from 'react';
import { adminApi } from '@/lib/admin-api';
import { useAdminAction } from './use-admin-action';
import { BLOCK_REASONS, BLOCK_REASON_LABELS, type BlockReason } from '@/lib/rental/desk/planning';
import { todayInputValue } from '@/lib/rental/desk/display';

/**
 * Bloquer un exemplaire sur des dates (entretien, retouche, confection, usage personnel — CDC RM-11). Le blocage passe par la même
 * contrainte que les réservations : impossible de bloquer des dates déjà louées, et la robe n'est plus réservable sur ces jours.
 */
export function BlockForm({ variants }: { variants: Array<{ id: string; label: string }> }) {
  const action = useAdminAction((body: Parameters<typeof adminApi.blocks.create>[0]) => adminApi.blocks.create(body));
  const [variantId, setVariantId] = useState(variants[0]?.id ?? '');
  const [startDay, setStartDay] = useState('');
  const [endDay, setEndDay] = useState('');
  const [reason, setReason] = useState<BlockReason>('MAINTENANCE');
  const [note, setNote] = useState('');
  const [saved, setSaved] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaved(false);
    const done = await action.run({ variantId, startDay, endDay: endDay || startDay, reason, ...(note.trim() ? { note: note.trim() } : {}) });
    if (done) {
      setSaved(true);
      setNote('');
    }
  }

  if (variants.length === 0) return null;

  return (
    <section className="card" aria-labelledby="bloquer">
      <h2 id="bloquer">Bloquer une robe</h2>
      <form className="product-form" onSubmit={submit} noValidate style={{ maxWidth: 'none' }}>
        <div className="field">
          <label htmlFor="block-variant">Exemplaire</label>
          <select id="block-variant" value={variantId} onChange={(event) => setVariantId(event.target.value)} aria-invalid={Boolean(action.fieldError('variantId'))}>
            {variants.map((variant) => (
              <option key={variant.id} value={variant.id}>
                {variant.label}
              </option>
            ))}
          </select>
        </div>
        <div className="pay-form-grid">
          <div className="field">
            <label htmlFor="block-start">Premier jour</label>
            <input id="block-start" type="date" value={startDay} min={todayInputValue()} onChange={(event) => setStartDay(event.target.value)} required aria-invalid={Boolean(action.fieldError('startDay'))} />
          </div>
          <div className="field">
            <label htmlFor="block-end">Dernier jour (inclus)</label>
            <input id="block-end" type="date" value={endDay} min={startDay || todayInputValue()} onChange={(event) => setEndDay(event.target.value)} aria-invalid={Boolean(action.fieldError('endDay'))} />
          </div>
        </div>
        <div className="field">
          <label htmlFor="block-reason">Motif</label>
          <select id="block-reason" value={reason} onChange={(event) => setReason(event.target.value as BlockReason)}>
            {BLOCK_REASONS.map((value) => (
              <option key={value} value={value}>
                {BLOCK_REASON_LABELS[value]}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="block-note">Précision (facultatif)</label>
          <input id="block-note" value={note} onChange={(event) => setNote(event.target.value)} maxLength={120} />
        </div>
        {action.error && (
          <p className="alert-error" role="alert">
            {action.error}
          </p>
        )}
        {saved && <p className="alert-success">Dates bloquées.</p>}
        <div className="form-actions">
          <button type="submit" className="btn" disabled={action.pending || !startDay}>
            {action.pending ? 'Blocage…' : 'Bloquer ces dates'}
          </button>
        </div>
      </form>
    </section>
  );
}
