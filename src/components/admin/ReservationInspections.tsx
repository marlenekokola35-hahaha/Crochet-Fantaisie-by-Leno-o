'use client';

import { useState, type FormEvent } from 'react';
import { adminApi } from '@/lib/admin-api';
import { INSPECTION_OUTCOMES, INSPECTION_OUTCOME_LABELS, INSPECTION_STAGE_LABELS, type InspectionOutcomeValue, type InspectionStageValue } from '@/lib/rental/desk/labels';
import { MAX_INSPECTION_PHOTOS, MIN_INSPECTION_PHOTOS } from '@/lib/rental/desk/inspection';
import { formatFcfa } from '@/lib/money';
import { parseAmount, shortDateTime } from '@/lib/rental/desk/display';
import type { InspectionView, ReservationItemView } from '@/lib/rental/desk/views';
import type { ProductImageInput } from '@/lib/validation/product.schema';
import { ImageUploader } from './ImageUploader';
import { useAdminAction } from './use-admin-action';

interface Props {
  reservationId: string;
  items: ReservationItemView[];
  /** Étapes ouvertes à la saisie selon le statut de la réservation. */
  openStages: InspectionStageValue[];
}

function Existing({ inspection }: { inspection: InspectionView }) {
  return (
    <div>
      <p className="badge-row">
        <span className={`badge ${inspection.outcome === 'GOOD' ? 'badge-ok' : 'badge-warn'}`}>{INSPECTION_OUTCOME_LABELS[inspection.outcome]}</span>
        <span className="help-text">
          {inspection.photos.length} photos · {shortDateTime(inspection.inspectedAt)}
        </span>
      </p>
      <ul className="image-grid">
        {inspection.photos.map((url) => (
          <li key={url} className="image-card">
            <a href={url} target="_blank" rel="noopener">
              {/* Photos hébergées chez Cloudinary : aperçu simple, ouverture en grand dans un nouvel onglet. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={url} alt="Photo du contrôle de la robe" loading="lazy" />
            </a>
          </li>
        ))}
      </ul>
      {inspection.cleaningAmount !== null && <p className="help-text">Frais d’entretien : {formatFcfa(inspection.cleaningAmount)}</p>}
      {inspection.damageAmount !== null && <p className="help-text">Coût de la réparation : {formatFcfa(inspection.damageAmount)}</p>}
      {inspection.notes && <p className="help-text">{inspection.notes}</p>}
    </div>
  );
}

function InspectionForm({ reservationId, item, stage, hasExisting }: { reservationId: string; item: ReservationItemView; stage: InspectionStageValue; hasExisting: boolean }) {
  const action = useAdminAction((body: Parameters<typeof adminApi.reservations.act>[1]) => adminApi.reservations.act(reservationId, body));
  const [photos, setPhotos] = useState<ProductImageInput[]>([]);
  const [outcome, setOutcome] = useState<InspectionOutcomeValue>('GOOD');
  const [cleaning, setCleaning] = useState('');
  const [damage, setDamage] = useState('');
  const [notes, setNotes] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const id = `${stage}-${item.id}`;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLocalError(null);
    setSaved(false);
    if (photos.length < MIN_INSPECTION_PHOTOS) return setLocalError(`Ajoute au moins ${MIN_INSPECTION_PHOTOS} photos de la robe.`);
    const cleaningValue = outcome === 'DIRTY' && cleaning.trim() ? parseAmount(cleaning) : null;
    const damageValue = outcome === 'DAMAGE' && damage.trim() ? parseAmount(damage) : null;
    if (outcome === 'DIRTY' && cleaning.trim() && cleaningValue === null) return setLocalError('Les frais d’entretien doivent être un nombre entier de FCFA.');
    if (outcome === 'DAMAGE' && damage.trim() && damageValue === null) return setLocalError('Le coût de la réparation doit être un nombre entier de FCFA.');
    const done = await action.run({
      action: 'inspection',
      itemId: item.id,
      stage,
      outcome: stage === 'DEPARTURE' ? 'GOOD' : outcome,
      photos: photos.map((photo) => ({ url: photo.url, publicId: photo.publicId, alt: photo.alt })),
      ...(cleaningValue !== null ? { cleaningAmount: cleaningValue } : {}),
      ...(damageValue !== null ? { damageAmount: damageValue } : {}),
      ...(notes.trim() ? { notes: notes.trim() } : {}),
    });
    if (done) {
      setSaved(true);
      setPhotos([]);
    }
  }

  return (
    <form className="pay-form" onSubmit={submit} noValidate>
      <h3>{hasExisting ? 'Refaire le contrôle' : 'Enregistrer le contrôle'}</h3>
      <p className="help-text">
        {MIN_INSPECTION_PHOTOS} à {MAX_INSPECTION_PHOTOS} photos de la robe{hasExisting ? ' ; les nouvelles photos remplacent les précédentes' : ''}.
      </p>
      <ImageUploader images={photos} onChange={(update) => setPhotos((current) => update(current).slice(0, MAX_INSPECTION_PHOTOS))} defaultAlt={`${item.name} — ${INSPECTION_STAGE_LABELS[stage]}`} error={action.fieldError('photos')} />

      {stage === 'RETURN' && (
        <fieldset className="field">
          <legend>État de la robe au retour</legend>
          {INSPECTION_OUTCOMES.map((value) => (
            <label key={value} className="radio-row">
              <input type="radio" name={`outcome-${id}`} checked={outcome === value} onChange={() => setOutcome(value)} />
              <span>{INSPECTION_OUTCOME_LABELS[value]}</span>
            </label>
          ))}
        </fieldset>
      )}
      {stage === 'RETURN' && outcome === 'DIRTY' && (
        <div className="field">
          <label htmlFor={`${id}-cleaning`}>Frais d’entretien réels (FCFA)</label>
          <input id={`${id}-cleaning`} inputMode="numeric" value={cleaning} onChange={(event) => setCleaning(event.target.value)} />
          <p className="help-text">Retenus sur la caution : la cliente devait rendre la robe propre (D-34). Tu peux aussi les saisir au décompte.</p>
        </div>
      )}
      {stage === 'RETURN' && outcome === 'DAMAGE' && (
        <div className="field">
          <label htmlFor={`${id}-damage`}>Coût réel de la réparation (FCFA)</label>
          <input id={`${id}-damage`} inputMode="numeric" value={damage} onChange={(event) => setDamage(event.target.value)} />
          <p className="help-text">Le prix exact de la réparation est retenu, avec un motif (D-18).</p>
        </div>
      )}
      {stage === 'RETURN' && outcome === 'LOSS' && (
        <p className="alert-note">
          La cliente doit la valeur de remplacement{item.replacementValue !== null ? ` (${formatFcfa(item.replacementValue)})` : ' — non renseignée sur la fiche de la robe : tu la saisiras au décompte'} ; la location et la caution déjà versées s’imputent dessus (D-33).
        </p>
      )}
      <div className="field">
        <label htmlFor={`${id}-notes`}>Note (facultatif)</label>
        <textarea id={`${id}-notes`} rows={2} value={notes} onChange={(event) => setNotes(event.target.value)} maxLength={500} />
      </div>
      {(localError || action.error) && (
        <p className="alert-error" role="alert">
          {localError ?? action.fieldError('photos') ?? action.error}
        </p>
      )}
      {saved && <p className="alert-success">Contrôle enregistré.</p>}
      <div className="form-actions">
        <button type="submit" className="btn" disabled={action.pending}>
          {action.pending ? 'Enregistrement…' : 'Enregistrer le contrôle'}
        </button>
      </div>
    </form>
  );
}

/** Photos de l'état de la robe au départ et au retour (RM-29, RM-30) : elles justifient une retenue (objectif 7). */
export function ReservationInspections({ reservationId, items, openStages }: Props) {
  return (
    <section className="card" aria-labelledby="controle-photos">
      <h2 id="controle-photos">Photos de la robe</h2>
      {items.map((item) => (
        <div key={item.id} className="field">
          <h3>
            {item.name}
            {item.size ? ` · taille ${item.size}` : ''}
          </h3>
          {!item.hasVariant && <p className="alert-note">Robe sur mesure : l’exemplaire est créé à la confirmation de la réservation.</p>}
          {(['DEPARTURE', 'RETURN'] as const).map((stage) => {
            const existing = stage === 'DEPARTURE' ? item.departure : item.returned;
            const open = item.hasVariant && openStages.includes(stage);
            if (!existing && !open) return null;
            return (
              <div key={stage}>
                <h4>{INSPECTION_STAGE_LABELS[stage]}</h4>
                {existing ? <Existing inspection={existing} /> : <p className="help-text">Pas encore de contrôle.</p>}
                {open && <InspectionForm reservationId={reservationId} item={item} stage={stage} hasExisting={Boolean(existing)} />}
              </div>
            );
          })}
        </div>
      ))}
    </section>
  );
}
