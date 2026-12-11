import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { ReservationConfirmation } from '@/components/shop/ReservationConfirmation';
import { RESERVATION_RATE_LIMITS, RESERVATION_REFERENCE_PATTERN } from '@/lib/constants/reservation';
import { PUBLIC_ROUTES } from '@/lib/constants/routes';
import { hashIdentifier } from '@/server/auth/tokens';
import { clientIpFromHeaders } from '@/server/http';
import { consumeRateLimit } from '@/server/services/rate-limit';
import { getReservationConfirmation } from '@/server/services/reservations.service';
import { SwashTitle } from '@/components/shop/SwashText';

// Page propre à une cliente : jamais indexée, jamais mise en cache, et sans « referrer » (la référence est dans l'adresse).
export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'Demande enregistrée',
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
};

export default async function ReservationConfirmationPage({ searchParams }: { searchParams: { ref?: string | string[]; paiement?: string | string[] } }) {
  const raw = Array.isArray(searchParams.ref) ? searchParams.ref[0] : searchParams.ref;
  const reference = (raw ?? '').trim().toUpperCase();
  // Une référence invalide ramène à l'accueil.
  if (!RESERVATION_REFERENCE_PATTERN.test(reference)) redirect(PUBLIC_ROUTES.home);

  // La référence est le seul secret de la page : on freine toute tentative de les essayer une à une.
  const { limit, windowSeconds } = RESERVATION_RATE_LIMITS.confirmationPerIp;
  const attempt = await consumeRateLimit(`reservation-confirmation:ip:${hashIdentifier(clientIpFromHeaders(headers()))}`, limit, windowSeconds);
  if (!attempt.allowed) {
    return (
      <div className="container">
        <h1><SwashTitle text={"Un instant"} /></h1>
        <p>Trop de consultations en peu de temps. Réessayez dans quelques minutes.</p>
      </div>
    );
  }

  const reservation = await getReservationConfirmation(reference);
  if (!reservation) redirect(PUBLIC_ROUTES.home);
  // Au retour de SasPay (`paiement=retour`), la page interroge le serveur : rien n'est annoncé « reçu » sur la seule redirection.
  const returned = (Array.isArray(searchParams.paiement) ? searchParams.paiement[0] : searchParams.paiement) === 'retour';
  return <ReservationConfirmation reservation={reservation} variant="page" returnedFromPayment={returned} />;
}
