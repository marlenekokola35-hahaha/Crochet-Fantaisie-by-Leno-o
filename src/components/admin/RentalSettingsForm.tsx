'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { adminApi } from '@/lib/admin-api';
import type { ApiFieldErrors } from '@/lib/api-result';
import { formatFcfa } from '@/lib/money';
import { RENTAL_SETTING_FIELDS, RENTAL_SETTING_GROUPS, RENTAL_SETTING_KEYS, RENTAL_SETTING_UNIT_LABELS, describeHours, lateFeeExample, type RentalSettingKey, type RentalSettingValues } from '@/lib/rental/desk/settings';
import { rentalSettingsSchema } from '@/lib/validation/rental-settings.schema';

type Draft = Record<RentalSettingKey, string>;

const toDraft = (values: RentalSettingValues): Draft => Object.fromEntries(RENTAL_SETTING_KEYS.map((key) => [key, String(values[key])])) as Draft;

/** Texte saisi → nombre ; vide ou illisible → undefined (le schéma répond « saisis un nombre »). Les espaces (« 1 000 ») sont tolérés. */
const toNumber = (text: string): number | undefined => {
  const compact = text.replace(/[\s\u00a0\u202f]/g, '');
  return /^\d+$/.test(compact) ? Number(compact) : undefined;
};

export function RentalSettingsForm({ initial }: { initial: RentalSettingValues }) {
  const router = useRouter();
  const [draft, setDraft] = useState<Draft>(() => toDraft(initial));
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<ApiFieldErrors>({});
  const [saved, setSaved] = useState<string | null>(null);

  const latePercent = toNumber(draft.latePenaltyPercent);
  const example = latePercent !== undefined && latePercent <= 100 ? lateFeeExample({ latePenaltyPercent: latePercent }) : null;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSaved(null);
    const candidate = Object.fromEntries(RENTAL_SETTING_KEYS.map((key) => [key, toNumber(draft[key])]));
    const parsed = rentalSettingsSchema.safeParse(candidate);
    if (!parsed.success) {
      setFields(parsed.error.flatten().fieldErrors as ApiFieldErrors);
      setError('Corrige les champs signalés, puis enregistre de nouveau.');
      return;
    }
    setFields({});
    setPending(true);
    const result = await adminApi.rentalSettings.update(parsed.data);
    setPending(false);
    if (!result.ok) {
      setError(result.error.message);
      setFields(result.error.fields ?? {});
      return;
    }
    setSaved(result.data.changed === 0 ? 'Rien n’a changé.' : `Réglages enregistrés (${result.data.changed} modifié${result.data.changed > 1 ? 's' : ''}).`);
    router.refresh();
  }

  return (
    <form className="settings-grid" onSubmit={submit} noValidate>
      <p className="help-text">
        Ces réglages s’appliquent aux <strong>nouvelles</strong> demandes et aux calculs faits à partir de maintenant (décompte du retour, annulation). Une demande déjà enregistrée garde son acompte, ses échéances et son blocage ; un contrat déjà émis garde les règles du jour de son émission. Le battement entre deux locations se règle par exemplaire, dans la fiche de la robe.
      </p>

      {RENTAL_SETTING_GROUPS.map((group) => (
        <section className="card form-section" key={group.id} aria-labelledby={`group-${group.id}`}>
          <h2 id={`group-${group.id}`}>{group.title}</h2>
          <p className="help-text">{group.intro}</p>
          {RENTAL_SETTING_FIELDS.filter((field) => field.group === group.id).map((field) => {
            const message = fields[field.key]?.[0];
            const hours = field.unit === 'hours' ? toNumber(draft[field.key]) : undefined;
            const spoken = hours !== undefined && hours >= 24 ? describeHours(hours) : null;
            return (
              <div className="field" key={field.key}>
                <label htmlFor={`rs-${field.key}`}>{field.label}</label>
                <div className="input-unit">
                  <input
                    id={`rs-${field.key}`}
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    value={draft[field.key]}
                    onChange={(event) => setDraft((current) => ({ ...current, [field.key]: event.target.value }))}
                    aria-invalid={Boolean(message)}
                    aria-describedby={`rs-${field.key}-help`}
                    maxLength={4}
                  />
                  <span className="unit">{RENTAL_SETTING_UNIT_LABELS[field.unit]}</span>
                  {spoken && <span className="help-text">soit {spoken}</span>}
                </div>
                <p className="help-text" id={`rs-${field.key}-help`}>
                  {field.help} <span>({field.min} à {field.max} {RENTAL_SETTING_UNIT_LABELS[field.unit]})</span>
                </p>
                {field.key === 'latePenaltyPercent' && example && (
                  <p className="setting-example">
                    Exemple : pour une caution de {formatFcfa(example.deposit)}, chaque jour de retard coûte {formatFcfa(example.perDay)}.
                  </p>
                )}
                {message && <p className="field-error">{message}</p>}
              </div>
            );
          })}
        </section>
      ))}

      {error && (
        <p className="alert-error" role="alert">
          {error}
        </p>
      )}
      {saved && <p className="alert-success">{saved}</p>}
      <div className="form-actions">
        <button type="submit" className="btn" disabled={pending}>
          {pending ? 'Enregistrement…' : 'Enregistrer les réglages'}
        </button>
      </div>
    </form>
  );
}
