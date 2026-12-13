import type { Metadata } from 'next';
import Link from 'next/link';
import { UnsubscribeButton } from '@/components/shop/UnsubscribeButton';
import { NEWSLETTER_PAGES } from '@/content/newsletter';
import { NEWSLETTER_TOKEN_PATTERN } from '@/lib/constants/newsletter';
import { PUBLIC_ROUTES } from '@/lib/constants/routes';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Se désabonner de la newsletter', robots: { index: false, follow: false }, referrer: 'no-referrer' };

/** Ouvrir cette page ne désabonne personne (les antivirus des messageries ouvrent les liens) : le bouton le fait, en un clic. */
export default function NewsletterUnsubscribePage({ searchParams }: { searchParams: { t?: string | string[] } }) {
  const token = (Array.isArray(searchParams.t) ? searchParams.t[0] : searchParams.t) ?? '';
  return (
    <div className="container section newsletter-page">
      {NEWSLETTER_TOKEN_PATTERN.test(token) ? (
        <UnsubscribeButton token={token} />
      ) : (
        <div className="newsletter-page__result" role="status">
          <h1>{NEWSLETTER_PAGES.unsubscribeInvalid.title}</h1>
          <p>{NEWSLETTER_PAGES.unsubscribeInvalid.text}</p>
          <Link className="btn btn-ghost btn-arrow" href={PUBLIC_ROUTES.home}>
            {NEWSLETTER_PAGES.backHome}
          </Link>
        </div>
      )}
    </div>
  );
}
