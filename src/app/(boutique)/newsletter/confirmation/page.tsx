import type { Metadata } from 'next';
import Link from 'next/link';
import { NEWSLETTER_PAGES } from '@/content/newsletter';
import { PUBLIC_ROUTES } from '@/lib/constants/routes';
import { confirmNewsletterSubscription } from '@/server/services/newsletter.service';

// Page propre à une personne : jamais indexée, jamais en cache, et sans « referrer » (le jeton est dans l'adresse).
export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Inscription à la newsletter', robots: { index: false, follow: false }, referrer: 'no-referrer' };

/** Lien reçu par e-mail : c'est ce clic qui confirme l'inscription (double adhésion). Sans effet si le jeton est inconnu ou déjà utilisé. */
export default async function NewsletterConfirmationPage({ searchParams }: { searchParams: { t?: string | string[] } }) {
  const token = (Array.isArray(searchParams.t) ? searchParams.t[0] : searchParams.t) ?? '';
  const result = await confirmNewsletterSubscription(token);
  const copy = result === 'confirmed' ? NEWSLETTER_PAGES.confirmed : result === 'already' ? NEWSLETTER_PAGES.alreadyConfirmed : NEWSLETTER_PAGES.invalid;

  return (
    <div className="container section newsletter-page">
      <div className="newsletter-page__result" role="status">
        <h1>{copy.title}</h1>
        <p>{copy.text}</p>
        <Link className="btn btn-ghost btn-arrow" href={PUBLIC_ROUTES.home}>
          {NEWSLETTER_PAGES.backHome}
        </Link>
      </div>
    </div>
  );
}
