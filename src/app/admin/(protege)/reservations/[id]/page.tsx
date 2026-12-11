import type { Metadata } from 'next';
import { mapsUrl } from '@/lib/rental/delivery-position';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { OrderEmails } from '@/components/admin/OrderEmails';
import { ReservationAdjust } from '@/components/admin/ReservationAdjust';
import { ReservationCancel } from '@/components/admin/ReservationCancel';
import { ReservationChecks } from '@/components/admin/ReservationChecks';
import { ReservationInspections } from '@/components/admin/ReservationInspections';
import { ReservationMessages } from '@/components/admin/ReservationMessages';
import { ReservationNote } from '@/components/admin/ReservationNote';
import { ReservationPayments } from '@/components/admin/ReservationPayments';
import { ReservationSettlement } from '@/components/admin/ReservationSettlement';
import { ReservationStatusBar } from '@/components/admin/ReservationStatusBar';
import { ADMIN_RESERVATIONS_PATH } from '@/lib/constants/reservation-admin';
import { formatFcfa } from '@/lib/money';
import { dateTime, plural, shortDateTime } from '@/lib/rental/desk/display';
import { DEPOSIT_STATUS_LABELS, PAYMENT_STATUS_LABELS, RESERVATION_STATUS_BADGES, RESERVATION_STATUS_LABELS, type InspectionStageValue } from '@/lib/rental/desk/labels';
import { requireAdminPage } from '@/server/auth/guards';
import { listReservationEmails } from '@/server/services/reservation-emails.service';
import { listOnlinePaymentReviews } from '@/server/services/reservation-online-payments.service';
import { getAdminReservation } from '@/server/services/reservations-admin.service';

export const metadata: Metadata = { title: 'Réservation' };
export const dynamic = 'force-dynamic';

interface Props {
  params: { id: string };
}

export default async function ReservationPage({ params }: Props) {
  await requireAdminPage();
  const reservation = await getAdminReservation(params.id);
  if (!reservation) notFound();
  // Argent reçu en ligne mais pas enregistré tout seul (montant, demande expirée, doublon…) : visible ici, jamais perdu.
  // E-mails automatiques (lot C) : état de chaque envoi, et « Renvoyer » pour un e-mail abandonné.
  const [onlineReviews, emails] = await Promise.all([listOnlinePaymentReviews(reservation.id), listReservationEmails(reservation.id)]);

  const { status, ledger } = reservation;
  const beforeDelivery = status === 'REQUESTED' || status === 'CONFIRMED' || status === 'IN_PRODUCTION' || status === 'READY';
  const openStages: InspectionStageValue[] = [...(status === 'CONFIRMED' || status === 'IN_PRODUCTION' || status === 'READY' ? (['DEPARTURE'] as const) : []), ...(status === 'RETURNED' ? (['RETURN'] as const) : [])];
  const hasMadeToMeasure = reservation.items.some((item) => item.kind === 'MADE_TO_MEASURE');
  const phoneDigits = reservation.customer.phone.replace(/\D/g, '');

  return (
    <main>
      <Link className="back-link" href={ADMIN_RESERVATIONS_PATH}>
        ← Réservations
      </Link>
      <div className="page-head">
        <h1>{reservation.customer.fullName}</h1>
        <p className="help-text">{reservation.reference}</p>
      </div>
      <p className="badge-row">
        <span className={`badge ${RESERVATION_STATUS_BADGES[status]}`}>{RESERVATION_STATUS_LABELS[status]}</span>
        <span className="badge badge-outline">{PAYMENT_STATUS_LABELS[ledger.paymentStatus]}</span>
        <span className="badge badge-outline">Caution {DEPOSIT_STATUS_LABELS[ledger.depositStatus].toLowerCase()}</span>
        {reservation.lateDays > 0 && (
          <span className="badge badge-warn">
            En retard : {reservation.lateDays} {plural(reservation.lateDays, 'jour', 'jours')}
          </span>
        )}
      </p>

      {status === 'REQUESTED' && reservation.holdUntil && <p className="alert-note">Acompte attendu : les dates sont bloquées jusqu’au {dateTime(reservation.holdUntil)}, puis la demande expire.</p>}
      {status === 'CANCELLED' && <p className="alert-note">Annulée{reservation.cancelReason ? ` : ${reservation.cancelReason}` : ''}.</p>}
      {onlineReviews.map((review) => (
        <p key={review.id} className="alert-note" role="alert">
          Paiement en ligne à vérifier : {formatFcfa(review.amount)}. {review.reason} Référence SasPay : {review.providerPaymentId ?? 'inconnue'}. À rembourser depuis SasPay, ou à enregistrer à la main si c’est un paiement valable.
        </p>
      ))}
      {status === 'EXPIRED' && <p className="alert-note">Expirée : l’acompte n’est pas arrivé à temps, les dates ont été libérées.</p>}

      <div className="detail-grid">
        <section className="card" aria-labelledby="cliente">
          <h2 id="cliente">Cliente et livraison</h2>
          <dl className="kv">
            <dt>Téléphone</dt>
            <dd>
              <a href={`tel:+${phoneDigits}`}>{reservation.customer.phone}</a> ·{' '}
              <a href={`https://wa.me/${phoneDigits}`} target="_blank" rel="noopener">
                WhatsApp
              </a>
            </dd>
            {reservation.customer.email && (
              <>
                <dt>E-mail</dt>
                <dd>{reservation.customer.email}</dd>
              </>
            )}
            <dt>Livraison</dt>
            <dd>{dateTime(reservation.pickupAt)}</dd>
            <dt>Retour</dt>
            <dd>
              {dateTime(reservation.returnAt)} ({reservation.slots} × 24 h)
            </dd>
            {reservation.commune && (
              <>
                <dt>Commune</dt>
                <dd>{reservation.commune}</dd>
              </>
            )}
            <dt>Quartier</dt>
            <dd>{reservation.neighborhood}</dd>
            <dt>Adresse</dt>
            <dd>{reservation.address}</dd>
            <dt>Position GPS</dt>
            <dd>
              {reservation.deliveryPosition ? (
                <a href={mapsUrl(reservation.deliveryPosition)} target="_blank" rel="noopener noreferrer">
                  Ouvrir dans la carte
                </a>
              ) : (
                <span className="help-text">GPS manquant : demandez la position à la cliente sur WhatsApp avant la remise.</span>
              )}
            </dd>
            {reservation.occasion && (
              <>
                <dt>Occasion</dt>
                <dd>{reservation.occasion}</dd>
              </>
            )}
          </dl>
          {reservation.customerNote && <p className="alert-note">Message de la cliente : {reservation.customerNote}</p>}
        </section>

        <section className="card" aria-labelledby="robes">
          <h2 id="robes">{reservation.items.length > 1 ? 'Robes' : 'Robe'}</h2>
          <ul className="line-list">
            {reservation.items.map((item) => (
              <li key={item.id}>
                <span>
                  <strong>{item.name}</strong>
                  <span className="help-text">
                    {' '}
                    {item.reference ? `${item.reference} · ` : ''}
                    {item.size ? `taille ${item.size} · ` : ''}caution {formatFcfa(item.depositAmount)}
                    {item.kind === 'MADE_TO_MEASURE' ? ' · sur mesure' : ''}
                  </span>
                </span>
                <strong>{formatFcfa(item.rentalAmount)}</strong>
              </li>
            ))}
          </ul>
          <dl className="kv" style={{ marginTop: '0.75rem' }}>
            {reservation.amounts.discountAmount > 0 && (
              <>
                <dt>Remise</dt>
                <dd>
                  − {formatFcfa(reservation.amounts.discountAmount)}
                  {reservation.amounts.discountReason ? ` (${reservation.amounts.discountReason})` : ''}
                </dd>
              </>
            )}
            <dt>Livraison</dt>
            <dd>{reservation.amounts.deliveryFee === null ? 'à confirmer' : formatFcfa(reservation.amounts.deliveryFee)}</dd>
            <dt>Acompte demandé</dt>
            <dd>{formatFcfa(reservation.amounts.downPayment)}</dd>
            <dt className="is-total">Total à payer</dt>
            <dd>{formatFcfa(ledger.rentalDue)}</dd>
          </dl>
        </section>
      </div>

      <ReservationStatusBar
        reservationId={reservation.id}
        status={status}
        transitions={reservation.transitions}
        deliveryChecklist={reservation.deliveryChecklist}
        closeChecklist={reservation.closeChecklist}
        canExtendHold={reservation.canExtendHold}
      />

      <ReservationMessages messages={reservation.messages} hasPaymentNumbers={reservation.hasPaymentNumbers} />

      <ReservationPayments reservationId={reservation.id} ledger={ledger} payments={reservation.payments} locked={status === 'EXPIRED' || status === 'CLOSED'} />

      <ReservationAdjust
        reservationId={reservation.id}
        rentalTotal={reservation.amounts.rentalTotal}
        discountAmount={reservation.amounts.discountAmount}
        discountReason={reservation.amounts.discountReason}
        deliveryFee={reservation.amounts.deliveryFee}
        zones={reservation.deliveryZones}
        locked={!beforeDelivery}
      />

      {status !== 'EXPIRED' && status !== 'CANCELLED' && (
        <ReservationChecks
          reservationId={reservation.id}
          idChecked={reservation.checks.idChecked}
          idType={reservation.checks.idType}
          contractSigned={reservation.checks.contractSigned}
          contract={reservation.contract}
          locked={!beforeDelivery}
        />
      )}

      {(openStages.length > 0 || reservation.items.some((item) => item.departure || item.returned)) && <ReservationInspections reservationId={reservation.id} items={reservation.items} openStages={openStages} />}

      {reservation.settlement && <ReservationSettlement key={reservation.settlement.validated ? 'validated' : 'draft'} reservationId={reservation.id} settlement={reservation.settlement} ledger={ledger} />}

      {reservation.canCancel && reservation.cancelProposal && <ReservationCancel reservationId={reservation.id} proposal={reservation.cancelProposal} hasMadeToMeasure={hasMadeToMeasure} />}

      <section className="card" aria-labelledby="emails-auto">
        <h2 id="emails-auto">E-mails automatiques</h2>
        <p className="help-text">WhatsApp reste le canal principal. Ces e-mails partent en plus : à vous à chaque demande, acompte en ligne ou paiement à vérifier ; à la cliente si elle a donné son adresse.</p>
        <OrderEmails reservationId={reservation.id} emails={emails} />
      </section>

      <section className="card" aria-labelledby="historique">
        <h2 id="historique">Historique</h2>
        {reservation.history.length === 0 ? (
          <p className="help-text">Aucun changement d’étape enregistré.</p>
        ) : (
          <ol className="timeline">
            {reservation.history.map((entry) => (
              <li key={`${entry.createdAt}-${entry.toStatus}-${entry.note ?? ''}`}>
                <strong>{RESERVATION_STATUS_LABELS[entry.toStatus]}</strong>
                <span className="help-text"> · {shortDateTime(entry.createdAt)}</span>
                {entry.note && <p className="help-text">{entry.note}</p>}
              </li>
            ))}
          </ol>
        )}
      </section>

      <ReservationNote reservationId={reservation.id} initial={reservation.internalNote} />
    </main>
  );
}
