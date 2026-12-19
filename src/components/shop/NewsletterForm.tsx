'use client';

import { useId, useState, type FormEvent } from 'react';
import { NEWSLETTER_CONTENT } from '@/content/newsletter';
import { postJson } from '@/lib/api-client';
import { NEWSLETTER_API_PATH, NEWSLETTER_CONSENT_TEXT, type NewsletterSource } from '@/lib/constants/newsletter';
import { PUBLIC_ROUTES } from '@/lib/constants/routes';
import { newsletterSubscribeSchema } from '@/lib/validation/newsletter.schema';
import { trapDomId, trapDomProps } from '@/lib/shop/honeypot';

// Inscription à la newsletter (lot F), dans le pied de page. La case de consentement n'est JAMAIS cochée d'avance ; la phrase affichée est celle
// qui est enregistrée avec l'inscription. Le serveur répond pareil que l'adresse soit nouvelle ou déjà inscrite : on n'annonce donc jamais « déjà
// inscrite ». Après l'envoi, la messagerie reçoit un lien de confirmation : sans ce clic, rien n'est envoyé (double adhésion).

type Status = { kind: 'idle' } | { kind: 'sending' } | { kind: 'done' } | { kind: 'error'; message: string };

export function NewsletterForm({ source = 'footer' }: { source?: NewsletterSource }) {
  const id = useId();
  const [email, setEmail] = useState('');
  const [consent, setConsent] = useState(false);
  const [trap, setTrap] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; consent?: string }>({});
  const [status, setStatus] = useState<Status>({ kind: 'idle' });

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status.kind === 'sending') return;
    // Retour immédiat avec la même règle que le serveur (qui revérifie tout).
    const parsed = newsletterSubscribeSchema.safeParse({ email, consent: consent ? true : undefined, source });
    if (!parsed.success) {
      const errors = parsed.error.flatten().fieldErrors;
      setFieldErrors({ ...(errors.email?.[0] ? { email: errors.email[0] } : {}), ...(errors.consent?.[0] ? { consent: errors.consent[0] } : {}) });
      setStatus({ kind: 'idle' });
      return;
    }
    setFieldErrors({});
    setStatus({ kind: 'sending' });
    const result = await postJson<{ status: string }>(NEWSLETTER_API_PATH, { email: parsed.data.email, consent: true, source, ...(trap ? { companyFax: trap } : {}) }, { timeoutMs: 15_000 });
    if (result.ok) {
      setStatus({ kind: 'done' });
      return;
    }
    const fields = result.error.fields;
    if (fields?.email?.[0] || fields?.consent?.[0]) {
      setFieldErrors({ ...(fields.email?.[0] ? { email: fields.email[0] } : {}), ...(fields.consent?.[0] ? { consent: fields.consent[0] } : {}) });
      setStatus({ kind: 'idle' });
      return;
    }
    setStatus({ kind: 'error', message: result.error.code === 'RATE_LIMITED' ? result.error.message : NEWSLETTER_CONTENT.unavailable });
  }

  if (status.kind === 'done') {
    return (
      <div className="newsletter" role="status">
        <h2 className="footer-heading">{NEWSLETTER_CONTENT.title}</h2>
        <p className="newsletter__done">{NEWSLETTER_CONTENT.success}</p>
      </div>
    );
  }

  return (
    <form className="newsletter" onSubmit={handleSubmit} noValidate aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`} className="footer-heading">
        {NEWSLETTER_CONTENT.title}
      </h2>
      <p className="newsletter__lead">{NEWSLETTER_CONTENT.lead}</p>

      <div className="newsletter__row">
        <label htmlFor={`${id}-email`} className="visually-hidden">
          {NEWSLETTER_CONTENT.emailLabel}
        </label>
        <input
          id={`${id}-email`}
          className="newsletter__input"
          type="email"
          inputMode="email"
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          placeholder={NEWSLETTER_CONTENT.emailPlaceholder}
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          aria-invalid={fieldErrors.email ? true : undefined}
          aria-describedby={fieldErrors.email ? `${id}-email-error` : undefined}
          maxLength={254}
        />
        <button type="submit" className="newsletter__button" disabled={status.kind === 'sending'} data-track="newsletter_submit">
          {status.kind === 'sending' ? NEWSLETTER_CONTENT.submitting : NEWSLETTER_CONTENT.submit}
        </button>
      </div>
      {fieldErrors.email && (
        <p id={`${id}-email-error`} className="newsletter__error" role="alert">
          {fieldErrors.email}
        </p>
      )}

      {/* Champ piège : invisible pour une personne, rempli par un robot. */}
      <div className="newsletter__trap" aria-hidden="true">
        <label htmlFor={trapDomId(id)}>Ne pas remplir</label>
        <input id={trapDomId(id)} {...trapDomProps} value={trap} onChange={(event) => setTrap(event.target.value)} />
      </div>

      <label className="newsletter__consent">
        <input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} aria-invalid={fieldErrors.consent ? true : undefined} aria-describedby={fieldErrors.consent ? `${id}-consent-error` : undefined} />
        <span>{NEWSLETTER_CONSENT_TEXT}</span>
      </label>
      {fieldErrors.consent && (
        <p id={`${id}-consent-error`} className="newsletter__error" role="alert">
          {fieldErrors.consent}
        </p>
      )}
      {status.kind === 'error' && (
        <p className="newsletter__error" role="alert">
          {status.message}
        </p>
      )}
      <a className="newsletter__privacy" href={PUBLIC_ROUTES.privacy} data-track="footer_link">
        {NEWSLETTER_CONTENT.privacyLink}
      </a>
    </form>
  );
}
