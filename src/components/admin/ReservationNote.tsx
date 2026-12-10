'use client';

import { useState, type FormEvent } from 'react';
import { adminApi } from '@/lib/admin-api';
import { useAdminAction } from './use-admin-action';

/** Note interne : visible par Leno'o seule, modifiable à tout moment. */
export function ReservationNote({ reservationId, initial }: { reservationId: string; initial: string | null }) {
  const action = useAdminAction((body: Parameters<typeof adminApi.reservations.act>[1]) => adminApi.reservations.act(reservationId, body));
  const [note, setNote] = useState(initial ?? '');
  const [saved, setSaved] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaved(await action.run({ action: 'note', note }));
  }

  return (
    <section className="card" aria-labelledby="note-interne">
      <h2 id="note-interne">Note interne</h2>
      <form onSubmit={submit} noValidate>
        <div className="field">
          <label htmlFor="internal-note" className="visually-hidden">
            Note interne
          </label>
          <textarea id="internal-note" rows={3} value={note} onChange={(event) => setNote(event.target.value)} maxLength={1000} placeholder="Retouche demandée, cliente à rappeler…" />
          <p className="help-text">Visible par toi seule.</p>
        </div>
        {action.error && (
          <p className="alert-error" role="alert">
            {action.error}
          </p>
        )}
        {saved && <p className="alert-success">Enregistré.</p>}
        <div className="form-actions">
          <button type="submit" className="btn btn-quiet" disabled={action.pending}>
            {action.pending ? 'Enregistrement…' : 'Enregistrer la note'}
          </button>
        </div>
      </form>
    </section>
  );
}
