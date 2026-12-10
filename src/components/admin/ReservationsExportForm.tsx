'use client';

import { useState, type FormEvent } from 'react';
import { ADMIN_EXPORT_RESERVATIONS_API_PATH, EXPORT_MAX_DAYS } from '@/lib/constants/reservation-admin';
import { EXPORT_SCOPES, EXPORT_SCOPE_LABELS, exportFilename, exportWindow, type ExportFormat, type ExportScope } from '@/lib/rental/desk/export';

interface Period {
  from: string;
  to: string;
}

async function readError(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as { error?: { message?: unknown } };
    if (typeof body.error?.message === 'string' && body.error.message) return body.error.message;
  } catch {
    // Réponse non JSON : on retombe sur le message générique.
  }
  return `Le fichier n’a pas pu être créé (erreur ${response.status}).`;
}

export function ReservationsExportForm({ thisMonth, lastMonth }: { thisMonth: Period; lastMonth: Period }) {
  const [from, setFrom] = useState(thisMonth.from);
  const [to, setTo] = useState(thisMonth.to);
  const [scope, setScope] = useState<ExportScope>('active');
  const [pending, setPending] = useState<ExportFormat | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  async function download(format: ExportFormat) {
    setError(null);
    setDone(null);
    const window = exportWindow(from, to, EXPORT_MAX_DAYS);
    if (!window.ok) {
      setError(window.message);
      return;
    }
    setPending(format);
    try {
      const response = await fetch(`${ADMIN_EXPORT_RESERVATIONS_API_PATH}?${new URLSearchParams({ from, to, scope, format })}`, { credentials: 'same-origin' });
      if (!response.ok) {
        setError(await readError(response));
        return;
      }
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement('a');
      link.href = url;
      link.download = exportFilename(from, to, format);
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      setDone(`${exportFilename(from, to, format)} est prêt : regarde dans tes téléchargements.`);
    } catch {
      setError('Impossible de joindre le serveur. Vérifie ta connexion et réessaie.');
    } finally {
      setPending(null);
    }
  }

  return (
    <form className="card form-section export-form" onSubmit={(event: FormEvent<HTMLFormElement>) => event.preventDefault()} noValidate>
      <h2>Période</h2>
      <p className="help-text">On retient les réservations dont la <strong>livraison</strong> tombe entre les deux dates, incluses. Le fichier contient les noms et les téléphones des clientes : garde-le pour toi.</p>
      <div className="export-presets">
        <button type="button" className="btn btn-quiet btn-small" onClick={() => (setFrom(thisMonth.from), setTo(thisMonth.to))}>
          Ce mois-ci
        </button>
        <button type="button" className="btn btn-quiet btn-small" onClick={() => (setFrom(lastMonth.from), setTo(lastMonth.to))}>
          Le mois dernier
        </button>
      </div>
      <div className="field-row">
        <div className="field">
          <label htmlFor="export-from">Du</label>
          <input id="export-from" type="date" value={from} onChange={(event) => setFrom(event.target.value)} required />
        </div>
        <div className="field">
          <label htmlFor="export-to">Au</label>
          <input id="export-to" type="date" value={to} onChange={(event) => setTo(event.target.value)} required />
        </div>
      </div>
      <div className="field">
        <label htmlFor="export-scope">Réservations à inclure</label>
        <select id="export-scope" value={scope} onChange={(event) => setScope(event.target.value as ExportScope)}>
          {EXPORT_SCOPES.map((value) => (
            <option key={value} value={value}>
              {EXPORT_SCOPE_LABELS[value]}
            </option>
          ))}
        </select>
      </div>
      <p className="help-text">
        « Encaissé hors caution » additionne tout ce qui a été reçu pour ces réservations, moins les remboursements. La caution n’y est jamais comptée. Ce montant peut différer du chiffre d’affaires du mois affiché dans « Aujourd’hui », qui compte l’argent reçu pendant le mois.
      </p>
      {error && (
        <p className="alert-error" role="alert">
          {error}
        </p>
      )}
      {done && <p className="alert-success">{done}</p>}
      <div className="form-actions">
        <button type="button" className="btn" disabled={pending !== null} onClick={() => download('xlsx')}>
          {pending === 'xlsx' ? 'Création du fichier…' : 'Télécharger en Excel'}
        </button>
        <button type="button" className="btn btn-quiet" disabled={pending !== null} onClick={() => download('pdf')}>
          {pending === 'pdf' ? 'Création du fichier…' : 'Télécharger en PDF'}
        </button>
      </div>
    </form>
  );
}
