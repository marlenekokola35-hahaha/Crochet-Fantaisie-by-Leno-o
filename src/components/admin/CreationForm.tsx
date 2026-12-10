'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { adminApi } from '@/lib/admin-api';
import { creationAdminPath } from '@/lib/constants/reservation-admin';
import { formatFcfa } from '@/lib/money';
import { parseAmount, todayInputValue } from '@/lib/rental/desk/display';
import { advanceFor } from '@/lib/rental/desk/creation';
import type { ApiFieldErrors } from '@/lib/api-result';

/**
 * Nouvelle commande de création (RM-52, RM-53) : la cliente écrit sur WhatsApp, Leno'o enregistre la commande ici. Pas de calendrier, pas de
 * caution : une avance (50 % par défaut), la confection, la vidéo de la tenue terminée, le solde, puis la livraison.
 */
export function CreationForm({ advancePercent }: { advancePercent: number }) {
  const router = useRouter();
  const [values, setValues] = useState({ fullName: '', phone: '', email: '', title: '', modelName: '', details: '', total: '', promisedOn: '', shipping: false, deliveryAddress: '' });
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<ApiFieldErrors>({});
  const set = <K extends keyof typeof values>(key: K, value: (typeof values)[K]) => setValues((current) => ({ ...current, [key]: value }));
  const fieldError = (key: string): string | undefined => fields[key]?.[0];
  const total = parseAmount(values.total);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setFields({});
    if (total === null || total <= 0) {
      setFields({ totalAmount: ['Indique le prix convenu en chiffres (FCFA).'] });
      return setError('Certaines informations sont à corriger.');
    }
    setPending(true);
    const result = await adminApi.creations.create({
      fullName: values.fullName,
      phone: values.phone,
      ...(values.email.trim() ? { email: values.email.trim() } : {}),
      title: values.title,
      ...(values.modelName.trim() ? { modelName: values.modelName.trim() } : {}),
      ...(values.details.trim() ? { details: values.details.trim() } : {}),
      totalAmount: total,
      shipping: values.shipping,
      ...(values.deliveryAddress.trim() ? { deliveryAddress: values.deliveryAddress.trim() } : {}),
      ...(values.promisedOn ? { promisedOn: values.promisedOn } : {}),
    });
    if (!result.ok) {
      setPending(false);
      setError(result.error.message);
      setFields(result.error.fields ?? {});
      return;
    }
    router.push(creationAdminPath(result.data.id));
    router.refresh();
  }

  const input = (key: 'fullName' | 'phone' | 'email' | 'title' | 'modelName' | 'deliveryAddress', label: string, extra: { type?: string; placeholder?: string; maxLength?: number; required?: boolean; help?: string } = {}) => (
    <div className="field">
      <label htmlFor={`cr-${key}`}>{label}</label>
      <input id={`cr-${key}`} type={extra.type ?? 'text'} value={values[key]} onChange={(event) => set(key, event.target.value)} placeholder={extra.placeholder} maxLength={extra.maxLength ?? 120} required={extra.required} aria-invalid={Boolean(fieldError(key))} />
      {extra.help && <p className="help-text">{extra.help}</p>}
      {fieldError(key) && <p className="field-error">{fieldError(key)}</p>}
    </div>
  );

  return (
    <form className="product-form" onSubmit={submit} noValidate>
      <section className="card form-section">
        <h2>Cliente</h2>
        {input('fullName', 'Nom et prénom', { required: true })}
        {input('phone', 'Téléphone (WhatsApp)', { type: 'tel', placeholder: '07 00 00 00 00', maxLength: 30, required: true })}
        {input('email', 'E-mail (facultatif)', { type: 'email' })}
      </section>

      <section className="card form-section">
        <h2>Commande</h2>
        {input('title', 'La création commandée', { placeholder: 'Robe de mariée en crochet blanc…', required: true })}
        {input('modelName', 'Modèle de départ (facultatif)', { help: 'Si la cliente part d’un modèle existant.' })}
        <div className="field">
          <label htmlFor="cr-details">Détails (facultatif)</label>
          <textarea id="cr-details" rows={4} value={values.details} onChange={(event) => set('details', event.target.value)} maxLength={1000} placeholder="Mesures, couleurs, occasion…" />
        </div>
        <div className="field">
          <label htmlFor="cr-total">Prix convenu (FCFA)</label>
          <input id="cr-total" inputMode="numeric" value={values.total} onChange={(event) => set('total', event.target.value)} aria-invalid={Boolean(fieldError('totalAmount'))} />
          <p className="help-text">{total !== null && total > 0 ? `Avance de ${advancePercent} % : ${formatFcfa(advanceFor(total, advancePercent))}, le solde après la vidéo.` : `L’avance est de ${advancePercent} % du prix.`}</p>
          {fieldError('totalAmount') && <p className="field-error">{fieldError('totalAmount')}</p>}
        </div>
        <div className="field">
          <label htmlFor="cr-promised">Livraison promise le (facultatif)</label>
          <input id="cr-promised" type="date" value={values.promisedOn} min={todayInputValue()} onChange={(event) => set('promisedOn', event.target.value)} />
          <p className="help-text">Le délai de confection reste à fixer avec la cliente : rien n’est calculé à ta place.</p>
        </div>
        <label className="check-row">
          <input type="checkbox" checked={values.shipping} onChange={(event) => set('shipping', event.target.checked)} />
          <span>Expédition (hors Bouaké)</span>
        </label>
        {input('deliveryAddress', values.shipping ? 'Adresse d’expédition' : 'Adresse de livraison (facultatif)', { maxLength: 300 })}
      </section>

      {error && (
        <p className="alert-error" role="alert">
          {error}
        </p>
      )}
      <div className="form-actions">
        <button type="submit" className="btn" disabled={pending}>
          {pending ? 'Enregistrement…' : 'Enregistrer la commande'}
        </button>
      </div>
    </form>
  );
}
