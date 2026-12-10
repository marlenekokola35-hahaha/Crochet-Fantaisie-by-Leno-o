'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { adminApi } from '@/lib/admin-api';
import type { ApiFieldErrors } from '@/lib/api-result';
import type { PaymentNumbers } from '@/lib/validation/payment-numbers.schema';

const FIELDS: Array<{ key: keyof PaymentNumbers; label: string }> = [
  { key: 'wave', label: 'Wave' },
  { key: 'orange', label: 'Orange Money' },
  { key: 'mtn', label: 'MTN Money' },
  { key: 'moov', label: 'Moov Money' },
];

export function PaymentNumbersForm({ initial }: { initial: Required<PaymentNumbers> }) {
  const router = useRouter();
  const [values, setValues] = useState(initial);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<ApiFieldErrors>({});
  const [saved, setSaved] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    setFields({});
    setSaved(false);
    const result = await adminApi.paymentNumbers.update(values);
    setPending(false);
    if (!result.ok) {
      setError(result.error.message);
      setFields(result.error.fields ?? {});
      return;
    }
    setSaved(true);
    router.refresh();
  }

  return (
    <form className="card form-section" onSubmit={submit} noValidate>
      <h2>Numéros de paiement</h2>
      <p className="help-text">Ces numéros ne s’affichent jamais sur le site : ils apparaissent seulement dans les messages WhatsApp que tu envoies à une cliente (confirmation, rappel de caution). Laisse vide pour ne pas en citer.</p>
      {FIELDS.map(({ key, label }) => (
        <div className="field" key={key}>
          <label htmlFor={`pn-${key}`}>{label}</label>
          <input id={`pn-${key}`} type="tel" inputMode="tel" value={values[key]} onChange={(event) => setValues((current) => ({ ...current, [key]: event.target.value }))} maxLength={20} placeholder="+225 01 53 50 53 27" aria-invalid={Boolean(fields[key]?.[0])} />
          {fields[key]?.[0] && <p className="field-error">{fields[key]?.[0]}</p>}
        </div>
      ))}
      {error && (
        <p className="alert-error" role="alert">
          {error}
        </p>
      )}
      {saved && <p className="alert-success">Numéros enregistrés.</p>}
      <div className="form-actions">
        <button type="submit" className="btn" disabled={pending}>
          {pending ? 'Enregistrement…' : 'Enregistrer'}
        </button>
      </div>
    </form>
  );
}
