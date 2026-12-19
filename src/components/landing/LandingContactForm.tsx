'use client';

import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { HOME_CONTACT } from '@/content/home';
import { postJson } from '@/lib/api-client';
import { CONTACT_LIMITS } from '@/lib/constants/contact';
import { buildMinimalContactPayload, MINIMAL_FIELD_ORDER, toMinimalErrors, validateMinimalContact, type MinimalContactValues, type MinimalErrors, type MinimalField } from '@/lib/contact-minimal';
import { createIdempotencyKey } from '@/lib/shop/checkout-form';
import { trapDomId, trapDomProps } from '@/lib/shop/honeypot';

const copy = HOME_CONTACT;
const SEND_TIMEOUT_MS = 15_000;
/** Le compteur n'apparaît que près de la limite : en dessous, il n'apporte que du bruit. */
const COUNTER_FROM = CONTACT_LIMITS.message - 200;

type Status = 'idle' | 'sending' | 'done';

const emptyValues = (): MinimalContactValues => ({ name: '', contact: '', message: '', consent: false, companyFax: '' });

/**
 * Formulaire de contact de l'accueil (bloc « Contact »), version minimale : nom, « WhatsApp ou e-mail », message, une case, un bouton.
 * Il ne crée aucune page : il vit dans la section #contact de l'accueil et envoie par la route existante `POST /api/v1/contact`
 * (même origine obligatoire, limites de débit, champ piège, schéma partagé). Depuis la v0.40 le message est enregistré (onglet « Messages » de
 * l'admin) avant l'alerte e-mail à Leno'o par Resend. Le lien de secours vers WhatsApp reste direct (`data-wa-direct`) : il apparaît
 * justement quand l'enregistrement a échoué.
 *
 * Précautions propres au navigateur :
 *  - le bouton reste grisé tant que le script n'a pas démarré, et le formulaire est en `method="post"` : sans JavaScript, Entrée ne peut
 *    jamais envoyer le message dans l'adresse de la page (en GET) ;
 *  - une clé par tentative : un renvoi après coupure réseau ne crée pas de doublon ;
 *  - les informations saisies sont conservées si l'envoi échoue ; rien n'est écrit dans le stockage du navigateur ;
 *  - les erreurs de saisie sont posées champ par champ (toutes d'un coup) et le focus va sur le premier champ à corriger ; le cadre d'alerte
 *    avec le lien WhatsApp ne sert qu'aux échecs d'envoi (réseau, limite atteinte, service indisponible).
 */
export function LandingContactForm({ whatsappHref }: { whatsappHref: string | null }) {
  const idPrefix = useId();
  const [values, setValues] = useState<MinimalContactValues>(emptyValues);
  const [errors, setErrors] = useState<MinimalErrors>({});
  const [alert, setAlert] = useState<string | null>(null);
  const [status, setStatus] = useState<Status>('idle');
  const [key, setKey] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const doneRef = useRef<HTMLDivElement>(null);

  useEffect(() => setReady(true), []);
  useEffect(() => {
    if (status === 'done') doneRef.current?.focus();
  }, [status]);

  const id = (name: string) => `${idPrefix}-${name}`;

  function change<K extends keyof MinimalContactValues>(field: K, value: MinimalContactValues[K]) {
    setValues((current) => ({ ...current, [field]: value }));
    if (field in errors) {
      setErrors((current) => {
        const next = { ...current };
        delete next[field as MinimalField];
        return next;
      });
    }
  }

  function showErrors(found: MinimalErrors) {
    setErrors(found);
    setAlert(null);
    const firstField = MINIMAL_FIELD_ORDER.find((field) => found[field]);
    if (firstField) document.getElementById(id(firstField))?.focus();
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status !== 'idle' || !ready) return;

    const attemptKey = key ?? createIdempotencyKey();
    setKey(attemptKey);
    const invalid = validateMinimalContact(values, attemptKey);
    if (invalid) {
      showErrors(invalid);
      return;
    }
    const payload = buildMinimalContactPayload(values, attemptKey);

    setStatus('sending');
    setAlert(null);
    setErrors({});
    const result = await postJson<{ sent: boolean }>('/api/v1/contact', payload, { timeoutMs: SEND_TIMEOUT_MS });
    if (!result.ok) {
      setStatus('idle');
      const serverErrors = result.error.code === 'VALIDATION_ERROR' && result.error.fields ? toMinimalErrors(result.error.fields, values.contact) : {};
      if (Object.keys(serverErrors).length > 0) showErrors(serverErrors);
      else setAlert(result.error.code === 'NETWORK_ERROR' ? copy.error : result.error.message);
      return;
    }
    setStatus('done');
    setKey(null);
    setValues(emptyValues());
  }

  if (status === 'done') {
    return (
      <div className="cx cx--done" ref={doneRef} role="status" tabIndex={-1}>
        <p className="cx__done-text">{copy.success}</p>
        <button type="button" className="cx__again" onClick={() => setStatus('idle')}>
          {copy.again}
        </button>
      </div>
    );
  }

  const describe = (field: MinimalField, helpId?: string) => ({
    id: id(field),
    'aria-invalid': errors[field] ? (true as const) : undefined,
    'aria-describedby': errors[field] ? `${id(field)}-error` : helpId,
  });
  const fieldError = (field: MinimalField) =>
    errors[field] ? (
      <p id={`${id(field)}-error`} className="cx__error">
        {errors[field]}
      </p>
    ) : null;

  return (
    <form className="cx" method="post" noValidate onSubmit={handleSubmit} aria-busy={status === 'sending'}>
      <div className="cx__row">
        <div className="cx__field">
          <label htmlFor={id('name')}>{copy.nameLabel}</label>
          <input
            {...describe('name')}
            className="cx__input"
            type="text"
            name="name"
            autoComplete="name"
            maxLength={CONTACT_LIMITS.name}
            placeholder={copy.namePlaceholder}
            value={values.name}
            onChange={(event) => change('name', event.target.value)}
          />
          {fieldError('name')}
        </div>

        <div className="cx__field">
          <label htmlFor={id('contact')}>{copy.contactLabel}</label>
          <input
            {...describe('contact', `${id('contact')}-help`)}
            className="cx__input"
            type="text"
            name="contact"
            autoComplete="tel"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            maxLength={CONTACT_LIMITS.email}
            placeholder={copy.contactPlaceholder}
            value={values.contact}
            onChange={(event) => change('contact', event.target.value)}
          />
          {errors.contact ? (
            fieldError('contact')
          ) : (
            <p id={`${id('contact')}-help`} className="cx__help">
              {copy.contactHelp}
            </p>
          )}
        </div>
      </div>

      <div className="cx__field">
        <label htmlFor={id('message')}>{copy.messageLabel}</label>
        <textarea
          {...describe('message', `${id('message')}-count`)}
          className="cx__input cx__textarea"
          name="message"
          rows={4}
          maxLength={CONTACT_LIMITS.message}
          placeholder={copy.messagePlaceholder}
          value={values.message}
          onChange={(event) => change('message', event.target.value)}
        />
        {fieldError('message')}
        {values.message.length >= COUNTER_FROM ? (
          <p id={`${id('message')}-count`} className="cx__help cx__count">
            {values.message.length} / {CONTACT_LIMITS.message}
          </p>
        ) : null}
      </div>

      <div className="cx__field">
        <label className="cx__check" htmlFor={id('consent')}>
          <input {...describe('consent')} type="checkbox" name="consent" checked={values.consent} onChange={(event) => change('consent', event.target.checked)} />
          <span>{copy.consent}</span>
        </label>
        {fieldError('consent')}
      </div>

      {/* Champ piège : hors de l'écran, hors du parcours clavier et ignoré des lecteurs d'écran ; un robot le remplit, pas une personne. */}
      <div className="cx__trap" aria-hidden="true">
        <label htmlFor={trapDomId(id('trap'))}>Ne pas remplir</label>
        <input id={trapDomId(id('trap'))} {...trapDomProps} value={values.companyFax} onChange={(event) => change('companyFax', event.target.value)} />
      </div>

      {alert ? (
        <div className="cx__alert" role="alert">
          <p>{alert}</p>
          {whatsappHref ? (
            <p>
              <a href={whatsappHref} target="_blank" rel="noopener noreferrer" data-wa-direct>
                {copy.whatsappFallback}
              </a>
            </p>
          ) : null}
        </div>
      ) : null}

      <div className="cx__actions">
        <button type="submit" className="btn btn-arrow" disabled={!ready || status === 'sending'}>
          {status === 'sending' ? copy.sending : copy.submit}
        </button>
      </div>
      <noscript>
        <p className="cx__help">{copy.noScript}</p>
      </noscript>
    </form>
  );
}
