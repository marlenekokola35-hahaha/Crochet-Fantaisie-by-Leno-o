'use client';

import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { WRITE_SHEET } from '@/content/write-sheet';
import { postJson } from '@/lib/api-client';
import { CONTACT_LIMITS } from '@/lib/constants/contact';
import { buildMinimalContactPayload, MINIMAL_FIELD_ORDER, toMinimalErrors, validateMinimalContact, type MinimalContactValues, type MinimalErrors, type MinimalField } from '@/lib/contact-minimal';
import { createIdempotencyKey } from '@/lib/shop/checkout-form';
import { requestUiSound } from '@/lib/shop/sound';
import { cleanOrigin, parseWhatsappLink, prefillMessage, sourceOfLink, type SheetSource } from '@/lib/write-sheet';
import { trapDomId, trapDomProps } from '@/lib/shop/honeypot';

const copy = WRITE_SHEET;
/** Au-delà, la cliente est prévenue et garde un accès direct à WhatsApp : la feuille ne la retient jamais plus longtemps. */
const SEND_TIMEOUT_MS = 8_000;
const COUNTER_FROM = CONTACT_LIMITS.message - 200;

type Status = 'idle' | 'sending' | 'done';

interface Opened {
  source: SheetSource;
  /** Identifiant du bouton touché (liste fermée des statistiques), pour retrouver d'où vient le message. */
  origin: string | null;
  /** Lien du bouton touché : sert de secours si l'enregistrement échoue, pour ne jamais fermer l'accès à WhatsApp. */
  directHref: string;
}

const emptyValues = (message: string): MinimalContactValues => ({ name: '', contact: '', message, consent: false, companyFax: '' });

/**
 * Feuille « Écrire à Leno'o ». Les boutons WhatsApp du site restent de vrais liens `wa.me` (sans JavaScript, rien ne change) ; avec JavaScript, un
 * clic ordinaire est capté ici : la cliente laisse son nom et un moyen de la joindre, le message (déjà écrit par le bouton touché : robe, dates,
 * panier…) est ENREGISTRÉ dans l'onglet Messages de l'admin, Leno'o est prévenue par e-mail, puis WhatsApp s'ouvre sur son numéro avec le message.
 *
 *  - On ne capte pas un clic avec Ctrl, Cmd, Maj, Alt ou un autre bouton de souris : la personne veut un nouvel onglet, le lien le lui donne.
 *  - Les liens marqués `data-wa-direct` (confirmation de réservation, mentions légales, liens de secours de cette feuille) restent directs.
 *  - Si l'enregistrement échoue (réseau, 8 s dépassées, limite atteinte), un message clair et le lien du bouton touché : WhatsApp reste toujours accessible.
 *  - Même champ « WhatsApp ou e-mail », mêmes contrôles et mêmes limites que le formulaire de contact de l'accueil (lib/contact-minimal.ts).
 */
export function WriteSheet() {
  const idPrefix = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [opened, setOpened] = useState<Opened | null>(null);
  const [values, setValues] = useState<MinimalContactValues>(() => emptyValues(''));
  const [errors, setErrors] = useState<MinimalErrors>({});
  const [alert, setAlert] = useState<string | null>(null);
  const [status, setStatus] = useState<Status>('idle');
  const [key, setKey] = useState<string | null>(null);
  const [whatsappUrl, setWhatsappUrl] = useState<string | null>(null);
  const doneRef = useRef<HTMLDivElement>(null);

  const id = (name: string) => `${idPrefix}-${name}`;

  // Capte les clics sur les liens WhatsApp du site.
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      if (!(event.target instanceof Element)) return;
      const link = event.target.closest('a[href]');
      if (!(link instanceof HTMLAnchorElement)) return;
      if (link.closest('[data-wa-direct]') || dialogRef.current?.contains(link)) return;
      const parts = parseWhatsappLink(link.href);
      if (!parts) return;

      event.preventDefault(); // pas de stopPropagation : le comptage des clics de boutons (statistiques) continue de fonctionner
      const heading = document.querySelector('h1')?.textContent ?? null;
      setOpened({ source: sourceOfLink(link.closest('.cd-root') !== null), origin: cleanOrigin(link.getAttribute('data-track')), directHref: link.href });
      setValues(emptyValues(prefillMessage({ linkText: parts.text, pathname: window.location.pathname, heading })));
      setErrors({});
      setAlert(null);
      setStatus('idle');
      setKey(createIdempotencyKey());
      setWhatsappUrl(null);
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, []);

  // Ouvre la fenêtre native quand un bouton vient d'être touché (la fenêtre native garde le focus, ferme à Échap et bloque l'arrière-plan).
  useEffect(() => {
    const dialog = dialogRef.current;
    if (opened && dialog && !dialog.open) dialog.showModal();
  }, [opened]);

  useEffect(() => {
    if (status === 'done') doneRef.current?.focus();
  }, [status]);

  function close() {
    dialogRef.current?.close();
  }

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

  /** Ouvre WhatsApp dans un nouvel onglet, comme le lien d'origine. Si le navigateur refuse (téléphone), le bouton « Continuer » reste là. */
  function openWhatsapp(url: string) {
    try {
      const tab = window.open(url, '_blank');
      if (tab) tab.opener = null;
    } catch {
      /* le bouton « Continuer sur WhatsApp » prend le relais */
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status !== 'idle' || !opened) return;

    const attemptKey = key ?? createIdempotencyKey();
    setKey(attemptKey);
    const invalid = validateMinimalContact(values, attemptKey);
    if (invalid) {
      showErrors(invalid);
      return;
    }
    const payload = { ...buildMinimalContactPayload(values, attemptKey), source: opened.source, ...(opened.origin ? { origin: opened.origin } : {}) };

    setStatus('sending');
    setAlert(null);
    setErrors({});
    const result = await postJson<{ saved: boolean; whatsappUrl: string | null }>('/api/v1/messages', payload, { timeoutMs: SEND_TIMEOUT_MS });
    if (!result.ok) {
      setStatus('idle');
      const serverErrors = result.error.code === 'VALIDATION_ERROR' && result.error.fields ? toMinimalErrors(result.error.fields, values.contact) : {};
      if (Object.keys(serverErrors).length > 0) showErrors(serverErrors);
      else setAlert(result.error.code === 'RATE_LIMITED' ? `${result.error.message} ${copy.failed}` : copy.failed);
      return;
    }
    // Le lien du serveur porte le numéro des Réglages et le message de la cliente ; à défaut (champ piège), le lien du bouton touché.
    const url = result.data.whatsappUrl ?? opened.directHref;
    setWhatsappUrl(url);
    setStatus('done');
    setKey(null);
    requestUiSound('sent');
    openWhatsapp(url);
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
    <dialog
      ref={dialogRef}
      className="ws"
      aria-labelledby={id('title')}
      onClose={() => {
        setOpened(null);
        setStatus('idle');
        setWhatsappUrl(null);
        setKey(null);
      }}
      onClick={(event) => {
        // Un clic sur le fond (la fenêtre elle-même, pas son contenu) la ferme.
        if (event.target === event.currentTarget && status !== 'sending') close();
      }}
    >
      {opened ? (
        <div className="ws__panel">
          <button type="button" className="ws__close" onClick={close} aria-label={copy.close}>
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
              <path d="M5 5l14 14M19 5L5 19" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
          </button>
          <h2 id={id('title')} className="ws__title">
            {copy.title}
          </h2>

          {status === 'done' ? (
            <div className="cx cx--done" ref={doneRef} role="status" tabIndex={-1}>
              <p className="cx__done-text">{copy.doneTitle}</p>
              <p className="ws__text">{copy.doneText}</p>
              <div className="cx__actions">
                <a className="btn btn-arrow" href={whatsappUrl ?? opened.directHref} target="_blank" rel="noopener noreferrer" data-wa-direct>
                  {copy.doneAction}
                </a>
                <button type="button" className="cx__again" onClick={close}>
                  {copy.close}
                </button>
              </div>
            </div>
          ) : (
            <>
              <p className="ws__text">{copy.intro}</p>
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
                    <p>
                      <a href={opened.directHref} target="_blank" rel="noopener noreferrer" data-wa-direct>
                        {copy.failedAction}
                      </a>
                    </p>
                  </div>
                ) : null}

                <div className="cx__actions">
                  <button type="submit" className="btn btn-arrow" disabled={status === 'sending'}>
                    {status === 'sending' ? copy.sending : copy.submit}
                  </button>
                  <a className="cx__again ws__direct" href={opened.directHref} target="_blank" rel="noopener noreferrer" data-wa-direct>
                    {copy.direct}
                  </a>
                </div>
              </form>
            </>
          )}
        </div>
      ) : null}
    </dialog>
  );
}
