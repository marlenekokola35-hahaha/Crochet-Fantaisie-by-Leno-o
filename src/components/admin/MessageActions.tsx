'use client';

import { useState, type FormEvent } from 'react';
import { adminApi } from '@/lib/admin-api';
import { MESSAGE_NOTE_MAX, type MessageStatus } from '@/lib/constants/messages';
import { useAdminAction } from './use-admin-action';

/** Statut du message et note interne (visible par l'équipe seulement). */
export function MessageActions({ id, status, note }: { id: string; status: MessageStatus; note: string | null }) {
  const action = useAdminAction((body: Parameters<typeof adminApi.messages.act>[1]) => adminApi.messages.act(id, body));
  const [text, setText] = useState(note ?? '');
  const [saved, setSaved] = useState(false);

  async function saveNote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaved(await action.run({ action: 'note', note: text }));
  }

  return (
    <>
      <section className="card" aria-labelledby="message-statut">
        <h2 id="message-statut">Suivi</h2>
        <p className="help-text">Marquez le message « Traité » une fois la cliente recontactée : il quitte la liste des messages à voir.</p>
        <div className="form-actions">
          {status === 'DONE' ? (
            <button type="button" className="btn btn-quiet" disabled={action.pending} onClick={() => void action.run({ action: 'status', status: 'READ' })}>
              Remettre en « Lu »
            </button>
          ) : (
            <button type="button" className="btn" disabled={action.pending} onClick={() => void action.run({ action: 'status', status: 'DONE' })}>
              {action.pending ? 'Enregistrement…' : 'Marquer traité'}
            </button>
          )}
          {status !== 'NEW' && (
            <button type="button" className="btn btn-quiet" disabled={action.pending} onClick={() => void action.run({ action: 'status', status: 'NEW' })}>
              Remettre en « Nouveau »
            </button>
          )}
        </div>
        {action.error && (
          <p className="alert-error" role="alert">
            {action.error}
          </p>
        )}
      </section>

      <section className="card" aria-labelledby="message-note">
        <h2 id="message-note">Note interne</h2>
        <form onSubmit={saveNote} noValidate>
          <div className="field">
            <label htmlFor="message-note-field" className="visually-hidden">
              Note interne
            </label>
            <textarea id="message-note-field" rows={3} value={text} maxLength={MESSAGE_NOTE_MAX} onChange={(event) => setText(event.target.value)} placeholder="À rappeler jeudi, veut une taille 40…" />
            <p className="help-text">Visible par l’équipe seulement, jamais par la cliente.</p>
          </div>
          {saved && <p className="alert-success">Enregistré.</p>}
          <div className="form-actions">
            <button type="submit" className="btn btn-quiet" disabled={action.pending}>
              Enregistrer la note
            </button>
          </div>
        </form>
      </section>
    </>
  );
}
