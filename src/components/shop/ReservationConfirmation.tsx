import Link from 'next/link';
import { INACTIVE_RESERVATION_STATUSES } from '@/lib/constants/reservation';
import { COLLECTION_PATH } from '@/lib/constants/routes';
import { formatFcfa } from '@/lib/money';
import { formatDay, formatHour } from '@/lib/rental/format';
import { PayOnline } from './PayOnline';
import { isDueImmediately } from '@/lib/rental/request';
import type { ReservationCreated } from '@/lib/shop/reservation-types';
import { SwashTitle } from '@/components/shop/SwashText';
import { FeedbackInvite } from './FeedbackInvite';

const moment = (iso: string): string => {
  const date = new Date(iso);
  return `${formatDay(date)} à ${formatHour(date)}`;
};

/**
 * Confirmation d'une demande ENREGISTRÉE (CDC §6.2 point 6). Le bouton WhatsApp ouvre le message déjà rédigé à partir de la demande en base :
 * la cliente n'a plus qu'à l'envoyer (action manuelle, RM-40). Aucun paiement n'est présenté comme reçu sur la seule foi d'une redirection : seuls Leno'o, ou un paiement en ligne VÉRIFIÉ
 * auprès de SasPay, enregistrent un paiement (RM-23). Les numéros de paiement ne sont jamais affichés ici (RM-26) : Leno'o les donne sur WhatsApp.
 */
export function ReservationConfirmation({ reservation, variant = 'page', onContinue, returnedFromPayment = false }: { reservation: ReservationCreated; variant?: 'page' | 'modal'; onContinue?: () => void; returnedFromPayment?: boolean }) {
  const inModal = variant === 'modal';
  const inactive = INACTIVE_RESERVATION_STATUSES.includes(reservation.status);
  const requestedAt = reservation.createdAt ? new Date(reservation.createdAt) : null;
  const depositNow = reservation.depositDueAt && requestedAt ? isDueImmediately(new Date(reservation.depositDueAt), requestedAt) : false;

  return (
    <article className={inModal ? 'order-confirmation is-modal' : 'container order-confirmation'}>
      {inModal ? null : <h1><SwashTitle text={"Demande enregistrée"} /></h1>}
      <p>
        Votre référence : <strong className="order-reference">{reservation.reference}</strong>. Gardez-la, elle vous sera utile pour toute question.
      </p>

      {inactive && (
        <p className="checkout-alert" role="status">
          Cette demande n’est plus active : les dates ont été libérées. Vous pouvez refaire une demande depuis la fiche de la robe.
        </p>
      )}

      <section aria-labelledby="reservation-recap-title" className="order-recap">
        <h2 id="reservation-recap-title">Récapitulatif</h2>
        <ul className="order-lines">
          {reservation.lines.map((line, index) => (
            <li key={`${line.name}-${index}`}>
              <span>
                {line.name}
                {line.reference ? ` (${line.reference})` : ''}
                {line.size ? ` · taille ${line.size}` : ''}
              </span>
              <span>{formatFcfa(line.rentalAmount)}</span>
            </li>
          ))}
        </ul>
        <p className="help-text">Livraison : {moment(reservation.pickupAt)}, chez vous à Bouaké ({[reservation.commune, reservation.neighborhood, reservation.address].filter(Boolean).join(', ')}).</p>
        <p className="help-text">
          Retour : {moment(reservation.returnAt)} ({reservation.slots * 24} h).
        </p>
        <ul className="order-lines">
          <li>
            <span>Location</span>
            <span>{formatFcfa(reservation.rentalTotal)}</span>
          </li>
          <li>
            <span>Acompte, pour confirmer la réservation</span>
            <span>{formatFcfa(reservation.downPayment)}</span>
          </li>
          <li>
            <span>Solde, avant la livraison</span>
            <span>{formatFcfa(reservation.balance)}</span>
          </li>
          <li>
            <span>Caution, rendue après vérification de la robe</span>
            <span>{formatFcfa(reservation.depositTotal)}</span>
          </li>
        </ul>
        {reservation.depositDueAt && (
          <p className="help-text">
            Caution : {depositNow ? 'à régler dès la confirmation de votre réservation' : `à régler au plus tard le ${formatDay(new Date(reservation.depositDueAt))}`} ; la robe n’est jamais remise sans caution.
          </p>
        )}
      </section>

      {/* Paiement en ligne de l'ACOMPTE (SasPay) : s'affiche seulement s'il est configuré et qu'un acompte est attendu. Jamais la caution. */}
      {!inactive && <PayOnline reference={reservation.reference} returnedFromPayment={returnedFromPayment} />}

      <FeedbackInvite reference={reservation.reference} />

      <section aria-labelledby="reservation-next-title" className="order-next">
        <h2 id="reservation-next-title">Et maintenant ?</h2>
        {!inactive && reservation.whatsappUrl ? (
          <>
            <p>Envoyez votre demande à Leno’o sur WhatsApp : le message est déjà rédigé, il ne reste qu’à l’envoyer. Elle vous donnera les modalités de paiement.</p>
            <a className="btn btn-block" href={reservation.whatsappUrl} target="_blank" rel="noopener noreferrer" data-wa-direct data-track="whatsapp_reservation">
              Envoyer ma demande sur WhatsApp
            </a>
          </>
        ) : inactive ? null : (
          <p>Leno’o vous contactera sur WhatsApp, au numéro indiqué dans votre demande.</p>
        )}
        {!inactive && reservation.holdUntil && (
          <p className="help-text">
            Votre demande réserve la robe jusqu’au {moment(reservation.holdUntil)}. Sans acompte reçu d’ici là, les dates sont libérées. Un paiement en ligne n’est enregistré qu’après vérification auprès de SasPay ; sinon, Leno’o confirme chaque paiement.
          </p>
        )}
      </section>

      <p>
        <Link className="btn btn-quiet" href={COLLECTION_PATH} {...(onContinue ? { onClick: onContinue } : {})}>
          Retour à la collection
        </Link>
      </p>
    </article>
  );
}
