'use client';

import { useCallback, useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { FEEDBACK_TEXT as T } from '@/content/feedback';
import { postJson } from '@/lib/api-client';
import { FEEDBACK_API_PATH, FEEDBACK_LIMITS, FEEDBACK_OPEN_ATTRIBUTE, FEEDBACK_REFERENCE_PARAM, FEEDBACK_TOPICS, FEEDBACK_TOPIC_LABELS, type FeedbackTopic } from '@/lib/constants/feedback';
import { createIdempotencyKey } from '@/lib/shop/checkout-form';
import { buildFeedbackPayload, cleanReference, emptyFeedbackValues, FEEDBACK_FIELD_ORDER, toFeedbackErrors, validateFeedback, type FeedbackErrors, type FeedbackField, type FeedbackValues } from '@/lib/shop/feedback';
import { FEEDBACK_REFERENCE_ATTRIBUTE, OPEN_FEEDBACK_EVENT } from '@/lib/shop/feedback-events';
import { requestUiSound } from '@/lib/shop/sound';
import { StarRating } from './StarRating';
import { trapDomId, trapDomProps } from '@/lib/shop/honeypot';

type Status = 'idle' | 'sending' | 'done';
const SEND_TIMEOUT_MS = 15_000;

/**
 * Fenêtre d'avis (notes du site et du service, sujets à améliorer, message, « on me répond », accord d'affichage). Aucun bouton flottant : elle
 * s'ouvre depuis le lien « Donner votre avis » du pied de page et l'invitation de la confirmation de réservation (tout élément portant
 * `data-feedback-open`), depuis un autre composant (évènement), ou par l'adresse `?avis=LOC-XXXXXXXX` de l'e-mail de remerciement (la référence est
 * préremplie ; `?avis=1` ouvre sans référence). Fenêtre native <dialog> : même habillage que la feuille « Écrire à Leno'o » (panneau vert, filet or).
 */
export function FeedbackSheet() {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const [open, setOpen] = useState(false);
  const [initialReference, setInitialReference] = useState('');
  const [session, setSession] = useState(0);

  const show = useCallback((reference?: string | null) => {
    openerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setInitialReference(cleanReference(reference));
    setSession((current) => current + 1); // un formulaire neuf à chaque ouverture (et une nouvelle clé d'envoi)
    setOpen(true);
  }, []);

  useEffect(() => {
    const onOpen = (event: Event) => show((event as CustomEvent<{ reference?: string }>).detail?.reference);
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      if (!(event.target instanceof Element)) return;
      const trigger = event.target.closest(`[${FEEDBACK_OPEN_ATTRIBUTE}]`);
      if (!trigger) return;
      event.preventDefault();
      show(trigger.getAttribute(FEEDBACK_REFERENCE_ATTRIBUTE));
    };
    window.addEventListener(OPEN_FEEDBACK_EVENT, onOpen);
    document.addEventListener('click', onClick, true);
    // Lien reçu par e-mail : la fenêtre s'ouvre toute seule, une fois, puis le paramètre disparaît de l'adresse.
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.has(FEEDBACK_REFERENCE_PARAM)) {
        const reference = params.get(FEEDBACK_REFERENCE_PARAM);
        params.delete(FEEDBACK_REFERENCE_PARAM);
        const query = params.toString();
        window.history.replaceState(null, '', `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`);
        show(reference);
      }
    } catch {
      /* adresse illisible : on n'ouvre rien */
    }
    return () => {
      window.removeEventListener(OPEN_FEEDBACK_EVENT, onOpen);
      document.removeEventListener('click', onClick, true);
    };
  }, [show]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (open && dialog && !dialog.open) dialog.showModal();
  }, [open]);

  const close = useCallback(() => dialogRef.current?.close(), []);

  return (
    <dialog
      ref={dialogRef}
      className="ws fb"
      aria-label={T.title}
      onClose={() => {
        setOpen(false);
        openerRef.current?.focus?.();
      }}
      onClick={(event) => {
        // Un clic sur le fond (la fenêtre elle-même, pas son contenu) la ferme.
        if (event.target === event.currentTarget) close();
      }}
    >
      {open ? <FeedbackForm key={session} initialReference={initialReference} onClose={close} /> : null}
    </dialog>
  );
}

function FeedbackForm({ initialReference, onClose }: { initialReference: string; onClose: () => void }) {
  const ids = useId();
  const [values, setValues] = useState<FeedbackValues>(() => emptyFeedbackValues(initialReference));
  const [errors, setErrors] = useState<FeedbackErrors>({});
  const [status, setStatus] = useState<Status>('idle');
  const [problem, setProblem] = useState<string | null>(null);
  // Une clé par ouverture : un double clic ou un renvoi ne crée pas deux avis.
  const keyRef = useRef<string>('');
  if (!keyRef.current) keyRef.current = createIdempotencyKey();
  const doneRef = useRef<HTMLDivElement>(null);

  const set = <K extends keyof FeedbackValues>(field: K, value: FeedbackValues[K]) => {
    setValues((current) => ({ ...current, [field]: value }));
    if (field in errors) setErrors(({ [field as FeedbackField]: _removed, ...rest }) => rest);
  };
  const fieldId = (field: string) => `${ids}-${field}`;

  useEffect(() => {
    if (status === 'done') doneRef.current?.focus();
  }, [status]);

  function showErrors(found: FeedbackErrors) {
    setErrors(found);
    const first = FEEDBACK_FIELD_ORDER.find((field) => found[field]);
    if (first) document.getElementById(fieldId(first))?.focus();
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (status === 'sending') return;
    setProblem(null);
    const invalid = validateFeedback(values, keyRef.current);
    if (invalid) {
      showErrors(invalid);
      return;
    }
    setErrors({});
    setStatus('sending');
    const result = await postJson<{ saved: true }>(FEEDBACK_API_PATH, buildFeedbackPayload(values, keyRef.current), { timeoutMs: SEND_TIMEOUT_MS });
    if (result.ok) {
      setStatus('done');
      requestUiSound('sent');
      return;
    }
    setStatus('idle');
    if (result.error.fields) {
      const found = toFeedbackErrors(result.error.fields);
      if (Object.keys(found).length > 0) {
        showErrors(found);
        return;
      }
    }
    setProblem(result.error.code === 'RATE_LIMITED' || result.error.code === 'SERVICE_UNAVAILABLE' ? result.error.message : T.error);
  }

  const invalid = (field: FeedbackField) => (errors[field] ? true : undefined);
  const describe = (field: FeedbackField, extra?: string) => [extra, errors[field] ? `${fieldId(field)}-error` : undefined].filter(Boolean).join(' ') || undefined;
  const fieldError = (field: FeedbackField) =>
    errors[field] ? (
      <p id={`${fieldId(field)}-error`} className="cx__error" role="alert">
        {errors[field]}
      </p>
    ) : null;

  const closeButton = (
    <button type="button" className="ws__close" onClick={onClose} aria-label={T.close}>
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
        <path d="M5 5l14 14M19 5L5 19" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    </button>
  );

  if (status === 'done') {
    return (
      <div className="ws__panel">
        {closeButton}
        <h2 className="ws__title">{T.thanksTitle}</h2>
        <div className="cx cx--done" ref={doneRef} role="status" tabIndex={-1}>
          <p className="ws__text">{T.thanksBody}</p>
          {values.wantsReply && <p className="ws__text">{T.thanksReply}</p>}
          <div className="cx__actions">
            <button type="button" className="btn btn-arrow" onClick={onClose}>
              {T.close}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="ws__panel">
      {closeButton}
      <h2 className="ws__title">{T.title}</h2>
      <p className="ws__text">{T.intro}</p>

      <form className="cx fb__form" method="post" noValidate onSubmit={submit} aria-busy={status === 'sending'}>
        <StarRating id={fieldId('siteRating')} legend={T.siteRating} value={values.siteRating} onChange={(value) => set('siteRating', value)} error={errors.siteRating} />
        <StarRating id={fieldId('serviceRating')} legend={T.serviceRating} hint={T.serviceHint} value={values.serviceRating} onChange={(value) => set('serviceRating', value)} clearable error={errors.serviceRating} />

        <fieldset className="fb__topics">
          <legend>{T.topicsLegend}</legend>
          <div className="fb__chips">
            {FEEDBACK_TOPICS.map((topic: FeedbackTopic) => (
              <label key={topic} className="fb-chip">
                <input type="checkbox" checked={values.topics.includes(topic)} onChange={(event) => set('topics', event.target.checked ? [...values.topics, topic] : values.topics.filter((entry) => entry !== topic))} />
                <span>{FEEDBACK_TOPIC_LABELS[topic]}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="cx__field">
          <label htmlFor={fieldId('message')}>{T.messageLabel}</label>
          <textarea
            id={fieldId('message')}
            className="cx__input cx__textarea"
            rows={4}
            maxLength={FEEDBACK_LIMITS.message}
            value={values.message}
            placeholder={T.messagePlaceholder}
            aria-invalid={invalid('message')}
            aria-describedby={describe('message')}
            onChange={(event) => set('message', event.target.value)}
          />
          {fieldError('message')}
          <p className="cx__help cx__count" aria-hidden="true">
            {T.counter(values.message.length, FEEDBACK_LIMITS.message)}
          </p>
        </div>

        <div className="cx__field">
          <label htmlFor={fieldId('reservationReference')}>{T.referenceLabel}</label>
          <input
            id={fieldId('reservationReference')}
            className="cx__input"
            type="text"
            autoCapitalize="characters"
            autoComplete="off"
            spellCheck={false}
            value={values.reservationReference}
            placeholder={T.referencePlaceholder}
            aria-invalid={invalid('reservationReference')}
            aria-describedby={describe('reservationReference', `${fieldId('reservationReference')}-hint`)}
            onChange={(event) => set('reservationReference', event.target.value)}
          />
          <p id={`${fieldId('reservationReference')}-hint`} className="cx__help">
            {T.referenceHint}
          </p>
          {fieldError('reservationReference')}
        </div>

        <div className="cx__field">
          <label className="cx__check" htmlFor={fieldId('wantsReply')}>
            <input id={fieldId('wantsReply')} type="checkbox" checked={values.wantsReply} onChange={(event) => set('wantsReply', event.target.checked)} />
            <span>{T.replyLabel}</span>
          </label>
          {values.wantsReply && (
            <div className="fb__sub">
              <label htmlFor={fieldId('contact')}>{`${T.replyEmail} · ${T.replyPhone}`}</label>
              <input
                id={fieldId('contact')}
                className="cx__input"
                type="text"
                autoComplete="email"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                maxLength={FEEDBACK_LIMITS.email}
                value={values.contact}
                placeholder="07 00 00 00 00 ou prenom@exemple.com"
                aria-invalid={invalid('contact')}
                aria-describedby={describe('contact', `${fieldId('contact')}-hint`)}
                onChange={(event) => set('contact', event.target.value)}
              />
              <p id={`${fieldId('contact')}-hint`} className="cx__help">
                {T.replyNote}
              </p>
              {fieldError('contact')}
            </div>
          )}
        </div>

        <div className="cx__field">
          <label className="cx__check" htmlFor={fieldId('publishConsent')}>
            <input id={fieldId('publishConsent')} type="checkbox" checked={values.publishConsent} onChange={(event) => set('publishConsent', event.target.checked)} />
            <span>
              {T.publishLabel}
              <small className="cx__help fb__small">{T.publishHint}</small>
            </span>
          </label>
          {values.publishConsent && (
            <div className="fb__sub">
              <label htmlFor={fieldId('firstName')}>{T.firstNameLabel}</label>
              <input
                id={fieldId('firstName')}
                className="cx__input"
                type="text"
                autoComplete="given-name"
                maxLength={FEEDBACK_LIMITS.firstName}
                value={values.firstName}
                aria-invalid={invalid('firstName')}
                aria-describedby={describe('firstName')}
                onChange={(event) => set('firstName', event.target.value)}
              />
              {fieldError('firstName')}
            </div>
          )}
        </div>

        {/* Champ piège : hors de l'écran, hors du parcours clavier et ignoré des lecteurs d'écran ; un robot le remplit, pas une personne. */}
        <div className="cx__trap" aria-hidden="true">
          <label htmlFor={trapDomId(fieldId('trap'))}>Ne pas remplir</label>
          <input id={trapDomId(fieldId('trap'))} {...trapDomProps} value={values.companyFax} onChange={(event) => set('companyFax', event.target.value)} />
        </div>

        {problem ? (
          <p className="cx__alert" role="alert">
            {problem}
          </p>
        ) : null}

        <div className="cx__actions">
          <button type="submit" className="btn btn-arrow" disabled={status === 'sending'}>
            {status === 'sending' ? T.sending : T.submit}
          </button>
        </div>
      </form>
    </div>
  );
}
