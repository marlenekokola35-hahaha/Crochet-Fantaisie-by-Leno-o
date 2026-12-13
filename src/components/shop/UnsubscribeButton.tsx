'use client';

import Link from 'next/link';
import { useState } from 'react';
import { NEWSLETTER_PAGES } from '@/content/newsletter';
import { postJson } from '@/lib/api-client';
import { NEWSLETTER_UNSUBSCRIBE_API_PATH } from '@/lib/constants/newsletter';
import { PUBLIC_ROUTES } from '@/lib/constants/routes';

type State = { kind: 'idle' } | { kind: 'sending' } | { kind: 'done' } | { kind: 'invalid' } | { kind: 'error' };

/**
 * Désabonnement en un clic : un seul bouton, aucune question, aucune connexion. Le lien de l'e-mail ne désabonne PAS à l'ouverture de la page (les
 * antivirus des messageries ouvrent les liens et désabonneraient tout le monde) : c'est ce clic qui le fait. Gmail et Apple Mail ont en plus leur
 * propre bouton « Se désabonner », qui désabonne sans passer par ici (en-tête List-Unsubscribe).
 */
export function UnsubscribeButton({ token }: { token: string }) {
  const [state, setState] = useState<State>({ kind: 'idle' });

  async function unsubscribe() {
    if (state.kind === 'sending') return;
    setState({ kind: 'sending' });
    const result = await postJson<{ result: string }>(NEWSLETTER_UNSUBSCRIBE_API_PATH, { token }, { timeoutMs: 15_000 });
    if (result.ok) setState({ kind: 'done' });
    else setState({ kind: result.error.code === 'NOT_FOUND' ? 'invalid' : 'error' });
  }

  if (state.kind === 'done' || state.kind === 'invalid') {
    const copy = state.kind === 'done' ? NEWSLETTER_PAGES.unsubscribed : NEWSLETTER_PAGES.unsubscribeInvalid;
    return (
      <div role="status" className="newsletter-page__result">
        <h1>{copy.title}</h1>
        <p>{copy.text}</p>
        <Link className="btn btn-ghost btn-arrow" href={PUBLIC_ROUTES.home}>
          {NEWSLETTER_PAGES.backHome}
        </Link>
      </div>
    );
  }

  return (
    <div className="newsletter-page__result">
      <h1>{NEWSLETTER_PAGES.unsubscribeTitle}</h1>
      <p>{NEWSLETTER_PAGES.unsubscribeText}</p>
      <button type="button" className="btn" onClick={() => void unsubscribe()} disabled={state.kind === 'sending'}>
        {state.kind === 'sending' ? NEWSLETTER_PAGES.unsubscribing : NEWSLETTER_PAGES.unsubscribeButton}
      </button>
      {state.kind === 'error' && (
        <p role="alert" className="newsletter__error">
          {NEWSLETTER_PAGES.unsubscribeFailed}
        </p>
      )}
    </div>
  );
}
