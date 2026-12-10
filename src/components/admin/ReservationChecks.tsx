'use client';

import { useState, type FormEvent } from 'react';
import { adminApi } from '@/lib/admin-api';
import { ID_TYPES, ID_TYPE_LABELS, type IdTypeValue, reservationAdminPath } from '@/lib/constants/reservation-admin';
import { dateTime } from '@/lib/rental/desk/display';
import { useAdminAction } from './use-admin-action';

interface Props {
  reservationId: string;
  idChecked: boolean;
  idType: string | null;
  contractSigned: boolean;
  contract: { issued: boolean; issuedAt: string | null; signedAt: string | null; stale: boolean };
  locked: boolean;
}

/**
 * Contrôles de la remise (CDC §20, P-05, D-14) : pièce d'identité vérifiée en main propre (le TYPE seulement : ni copie ni numéro),
 * contrat imprimé, signé sur papier, puis coché ici. Le texte du contrat est provisoire tant que la cliente n'a pas fourni le sien (❓ H7).
 */
export function ReservationChecks({ reservationId, idChecked, idType, contractSigned, contract, locked }: Props) {
  const action = useAdminAction((body: Parameters<typeof adminApi.reservations.act>[1]) => adminApi.reservations.act(reservationId, body));
  const [checked, setChecked] = useState(idChecked);
  const [type, setType] = useState<IdTypeValue | ''>((ID_TYPES as readonly string[]).includes(idType ?? '') ? (idType as IdTypeValue) : '');
  const [signed, setSigned] = useState(contractSigned);
  const [saved, setSaved] = useState(false);
  const contractUrl = `${reservationAdminPath(reservationId).replace('/admin/reservations', '/api/v1/admin/reservations')}/contrat`;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaved(false);
    const done = await action.run({ action: 'checks', idChecked: checked, ...(checked && type ? { idType: type } : {}), contractSigned: signed });
    setSaved(done);
  }

  return (
    <section className="card" aria-labelledby="controles">
      <h2 id="controles">Pièce d’identité et contrat</h2>

      <h3>Contrat de location</h3>
      {contract.issued ? (
        <>
          <p className="help-text">
            Émis le {contract.issuedAt ? dateTime(contract.issuedAt) : ''}
            {contract.signedAt ? ` · signé le ${dateTime(contract.signedAt)}` : ''}.
          </p>
          <div className="form-actions">
            <a className="btn btn-quiet btn-small" href={contractUrl} target="_blank" rel="noopener">
              Ouvrir le contrat (PDF)
            </a>
            {contract.stale && !contract.signedAt && !locked && (
              <button type="button" className="btn btn-small" disabled={action.pending} onClick={() => action.run({ action: 'reissue-contract' })}>
                Réémettre avec les montants à jour
              </button>
            )}
          </div>
          {contract.stale && <p className="alert-note">Un montant ou une date a changé depuis l’émission : le contrat imprimé n’est plus à jour.</p>}
        </>
      ) : (
        !locked && (
          <>
            <p className="help-text">Le contrat se fige à son émission : imprime-le, fais-le signer à la livraison, puis coche « contrat signé ».</p>
            <div className="form-actions">
              <button type="button" className="btn btn-small" disabled={action.pending} onClick={() => action.run({ action: 'reissue-contract' })}>
                Émettre le contrat
              </button>
            </div>
          </>
        )
      )}
      <p className="help-text">Le texte des conditions est provisoire : il reprend les règles décidées, en attendant le texte validé par la cliente.</p>

      {!locked && (
        <form className="pay-form" onSubmit={submit} noValidate>
          <label className="check-row">
            <input type="checkbox" checked={checked} onChange={(event) => setChecked(event.target.checked)} />
            <span>Pièce d’identité vérifiée en main propre</span>
          </label>
          {checked && (
            <div className="field">
              <label htmlFor="id-type">Type de pièce</label>
              <select id="id-type" value={type} onChange={(event) => setType(event.target.value as IdTypeValue | '')} aria-invalid={Boolean(action.fieldError('idType'))}>
                <option value="">Choisir…</option>
                {ID_TYPES.map((value) => (
                  <option key={value} value={value}>
                    {ID_TYPE_LABELS[value]}
                  </option>
                ))}
              </select>
              <p className="help-text">Seul le type est noté : pas de copie, pas de numéro.</p>
            </div>
          )}
          <label className="check-row">
            <input type="checkbox" checked={signed} disabled={!contract.issued} onChange={(event) => setSigned(event.target.checked)} />
            <span>Contrat signé par la cliente</span>
          </label>
          {!contract.issued && <p className="help-text">Émets d’abord le contrat.</p>}
          {action.error && (
            <p className="alert-error" role="alert">
              {action.fieldError('idType') ?? action.fieldError('contractSigned') ?? action.error}
            </p>
          )}
          {saved && <p className="alert-success">Enregistré.</p>}
          <div className="form-actions">
            <button type="submit" className="btn" disabled={action.pending}>
              {action.pending ? 'Enregistrement…' : 'Enregistrer les contrôles'}
            </button>
          </div>
        </form>
      )}
      {locked && (
        <p className="help-text">
          Pièce vérifiée : {idChecked ? `oui${idType && (ID_TYPES as readonly string[]).includes(idType) ? ` (${ID_TYPE_LABELS[idType as IdTypeValue]})` : ''}` : 'non'} · Contrat signé : {contractSigned ? 'oui' : 'non'}.
        </p>
      )}
    </section>
  );
}
