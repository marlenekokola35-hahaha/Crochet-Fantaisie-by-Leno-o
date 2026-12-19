'use client';

import { useId, useState, type FormEvent } from 'react';
import { WAITLIST } from '@/content/teaser';
import { postJson } from '@/lib/api-client';
import { DEFAULT_DIAL_CODE } from '@/lib/shop/phone';
import { waitlistInputSchema } from '@/lib/validation/waitlist.schema';
import { PhoneInput } from './PhoneInput';
import { trapDomId, trapDomProps } from '@/lib/shop/honeypot';

interface Values {
  firstName: string;
  dialCode: string;
  phone: string;
  consent: boolean;
  companyFax: string;
}

type FieldName = 'firstName' | 'phone' | 'consent';
type Errors = Partial<Record<FieldName, string>>;
type Status = 'idle' | 'sending' | 'done';

const FIELD_ORDER: FieldName[] = ['firstName', 'phone', 'consent'];
const SEND_TIMEOUT_MS = 15_000;
const emptyValues = (): Values => ({ firstName: '', dialCode: DEFAULT_DIAL_CODE, phone: '', consent: false, companyFax: '' });

/** Première erreur de chaque champ, dans l'ordre du formulaire. */
function toErrors(fieldErrors: Record<string, string[] | undefined>): Errors {
  const errors: Errors = {};
  for (const field of FIELD_ORDER) {
    const message = fieldErrors[field]?.[0];
    if (message) errors[field] = message;
  }
  return errors;
}

/**
 * Liste d'attente du teaser : prénom, numéro WhatsApp (indicatif libre, 225 par défaut), consentement.
 * Le même schéma zod que le serveur valide ici ; les erreurs sont posées champ par champ et le focus va sur le premier champ à corriger.
 */
export function WaitlistForm() {
  const idPrefix = useId();
  const [values, setValues] = useState<Values>(emptyValues);
  const [errors, setErrors] = useState<Errors>({});
  const [alert, setAlert] = useState<string | null>(null);
  const [status, setStatus] = useState<Status>('idle');
  const id = (name: string) => `${idPrefix}-${name}`;

  function change<K extends keyof Values>(field: K, value: Values[K]) {
    setValues((current) => ({ ...current, [field]: value }));
    if (field in errors) {
      setErrors((current) => {
        const next = { ...current };
        delete next[field as FieldName];
        return next;
      });
    }
  }

  function showErrors(found: Errors, general?: string) {
    setErrors(found);
    setAlert(general ?? WAITLIST.incomplete);
    const first = FIELD_ORDER.find((field) => found[field]);
    if (first) document.getElementById(id(first))?.focus();
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status !== 'idle') return;
    const parsed = waitlistInputSchema.safeParse(values);
    if (!parsed.success) {
      showErrors(toErrors(parsed.error.flatten().fieldErrors));
      return;
    }
    setStatus('sending');
    setAlert(null);
    setErrors({});
    const result = await postJson<{ registered: boolean }>('/api/v1/liste-attente', values, { timeoutMs: SEND_TIMEOUT_MS });
    if (!result.ok) {
      setStatus('idle');
      if (result.error.code === 'VALIDATION_ERROR') showErrors(toErrors(result.error.fields ?? {}), result.error.message);
      else setAlert(result.error.code === 'NETWORK_ERROR' ? WAITLIST.error : result.error.message);
      return;
    }
    setStatus('done');
    setValues(emptyValues());
  }

  if (status === 'done') {
    return (
      <div className="waitlist-done" role="status">
        <p>{WAITLIST.success}</p>
      </div>
    );
  }

  const describe = (field: FieldName) => ({
    id: id(field),
    'aria-invalid': errors[field] ? (true as const) : undefined,
    'aria-describedby': errors[field] ? `${id(field)}-error` : undefined,
  });
  const fieldError = (field: FieldName) =>
    errors[field] ? (
      <p id={`${id(field)}-error`} className="field-error">
        {errors[field]}
      </p>
    ) : null;

  return (
    <form className="waitlist" noValidate onSubmit={handleSubmit} aria-busy={status === 'sending'}>
      <h2 className="teaser-title" style={{ fontSize: '1.25rem' }}>
        {WAITLIST.title}
      </h2>
      {alert && (
        <p className="alert-error" role="alert">
          {alert}
        </p>
      )}

      <div className="field">
        <label htmlFor={id('firstName')}>{WAITLIST.firstNameLabel}</label>
        <input {...describe('firstName')} type="text" name="firstName" autoComplete="given-name" placeholder={WAITLIST.firstNamePlaceholder} value={values.firstName} onChange={(event) => change('firstName', event.target.value)} />
        {fieldError('firstName')}
      </div>

      <div className="field">
        <label htmlFor={id('phone')}>{WAITLIST.phoneLabel}</label>
        <PhoneInput
          id={id('phone')}
          dialCode={values.dialCode}
          phone={values.phone}
          onDialCodeChange={(dialCode) => change('dialCode', dialCode)}
          onPhoneChange={(phone) => change('phone', phone)}
          invalid={Boolean(errors.phone)}
          describedBy={errors.phone ? `${id('phone')}-error` : undefined}
        />
        {fieldError('phone')}
      </div>

      {/* Champ piège : invisible pour une personne, rempli par un robot. */}
      <div aria-hidden="true" style={{ position: 'absolute', left: '-9999px' }}>
        <label htmlFor={trapDomId(id('trap'))}>Ne pas remplir</label>
        <input id={trapDomId(id('trap'))} {...trapDomProps} value={values.companyFax} onChange={(event) => change('companyFax', event.target.value)} />
      </div>

      <div className="field">
        <label className="check-row" htmlFor={id('consent')}>
          <input {...describe('consent')} type="checkbox" name="consent" checked={values.consent} onChange={(event) => change('consent', event.target.checked)} />
          <span>{WAITLIST.consent}</span>
        </label>
        {fieldError('consent')}
      </div>

      <button type="submit" className="btn btn-gold btn-block" disabled={status === 'sending'}>
        {status === 'sending' ? WAITLIST.sending : WAITLIST.submit}
      </button>
    </form>
  );
}
