'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { PURCHASE } from '@/content/purchase';
import { COLLECTION_PATH, MODAL_HASHES, collectionPath } from '@/lib/constants/routes';
import { trackStep } from '@/lib/analytics/client';
import { liveOccupations, latestPickupInstant } from '@/lib/rental/availability';
import type { DressAvailability } from '@/lib/rental/current-availability';
import { clickDay, EMPTY_SELECTION, isSelectionValid, pickupInstant, selectionEndDay, type CalendarContext, type Selection, type ViewedDay } from '@/lib/rental/calendar';
import { formatDay, formatHour } from '@/lib/rental/format';
import { computeAmounts, eventRentalPrice } from '@/lib/rental/pricing';
import { constrainedPickupFrom } from '@/lib/rental/request';
import { formatFcfa } from '@/lib/money';
import { openModal } from '@/lib/shop/modal-state';
import { reservationLink } from '@/lib/shop/rental-message';
import type { DressSize } from '@/server/services/rental-catalog.queries';
import { AvailabilityCalendar } from './AvailabilityCalendar';
import { Countdown } from './Countdown';
import { FavoriteButton } from './FavoriteButton';
import { ProductGallery } from './ProductGallery';
import { usePurchaseCart } from './PurchaseCartProvider';
import { ReservationModal } from './ReservationModal';
import { SwashTitle } from './SwashText';

export interface DressBookingProps {
  storeName: string;
  productId: string;
  slug: string;
  dressName: string;
  description: string;
  category: { slug: string; name: string } | null;
  /** Prix d'achat (FCFA) ; null = sur demande. */
  purchasePrice: number | null;
  colorHex: string | null;
  /** Réservée maintenant (toutes les tailles) ? Sinon, quand redevient-elle libre ? */
  availability: DressAvailability;
  /** Détails sous les boutons : caution, mesures, vidéos, entretien (rendus par le serveur). */
  children?: ReactNode;
  reference: string | null;
  images: ReadonlyArray<{ url: string; alt: string }>;
  sizes: readonly DressSize[];
  /** Premier jour de retrait possible, en ISO (délai minimum, RM-12). */
  earliestDayIso: string;
  nowIso: string;
  price24h: number | null;
  pricePerExtraDay: number | null;
  depositAmount: number | null;
  downPaymentPercent: number;
  whatsappNumber: string | null;
}

const MAX_MONTHS_AHEAD = 12;

/**
 * Fiche robe interactive (RM-48 à RM-51 ; mise en page v0.21 sur le modèle de la référence : fil d'Ariane, nom, prix, texte, tailles, pastille de couleur,
 * deux boutons « Acheter » et « Louer », grande photo à droite). « Acheter » ajoute la robe au panier (tiroir) ; « Louer » déroule le calendrier :
 * la cliente choisit ses dates dans le calendrier ; si elle consulte un jour occupé, un grand bandeau
 * « Réservé » en rouge s'affiche et la photo passe en noir et blanc (le mot reste écrit : la couleur ne porte jamais seule l'information).
 * Les montants affichés sont une ESTIMATION : le serveur les recalcule à la demande (RM-02).
 * La robe est livrée chez la cliente (D-38) et l'essayage a lieu à la livraison, après 100 % du paiement (D-39) : pas de bouton d'essayage.
 * « Demander cette réservation » ouvre le modal #reserver : la demande est ENREGISTRÉE sur le serveur, la robe est bloquée, puis WhatsApp s'ouvre
 * avec le récapitulatif (RM-15, RM-51). Seul un tarif manquant ramène au simple message WhatsApp, sans enregistrement (RM-03).
 */
export function DressBooking(props: DressBookingProps) {
  const router = useRouter();
  const { add } = usePurchaseCart();
  const { storeName, productId, slug, dressName, description, category, purchasePrice, colorHex, availability, children, reference, images, sizes, earliestDayIso, nowIso, price24h, pricePerExtraDay, depositAmount, downPaymentPercent, whatsappNumber } = props;
  const earliestDay = useMemo(() => new Date(earliestDayIso), [earliestDayIso]);
  const now = useMemo(() => new Date(nowIso), [nowIso]);
  const [sizeId, setSizeId] = useState(sizes[0]?.id ?? '');
  const [selection, setSelection] = useState<Selection>(EMPTY_SELECTION);
  const [viewed, setViewed] = useState<ViewedDay>(null);
  // Analytique (lot G) : « dates choisies » une seule fois par choix (jour de retrait + nombre de journées), pas à chaque rendu.
  const lastTrackedChoice = useRef('');
  const [cursor, setCursor] = useState({ year: earliestDay.getUTCFullYear(), monthIndex: earliestDay.getUTCMonth() });
  // « Louer » déroule le calendrier ; il reste dans la page (même sans JavaScript, la page se lit) mais n'occupe la place qu'une fois demandé.
  const [rentOpen, setRentOpen] = useState(false);
  const bookingRef = useRef<HTMLElement>(null);
  const [added, setAdded] = useState(false);

  const size = sizes.find((candidate) => candidate.id === sizeId) ?? sizes[0] ?? null;
  const context = useMemo<CalendarContext | null>(() => {
    if (!size) return null;
    return {
      occupations: size.occupations.map((occupation) => ({ startsAt: new Date(occupation.startsAt), endsAt: new Date(occupation.endsAt), holdUntil: occupation.holdUntil ? new Date(occupation.holdUntil) : null })),
      bufferHours: size.bufferHours,
      earliestDay,
      now,
    };
  }, [size, earliestDay, now]);

  // Après un rechargement des disponibilités (autre cliente, ou demande qui vient d'être enregistrée), une sélection peut ne plus tenir.
  useEffect(() => {
    if (context && !isSelectionValid(selection, context)) {
      setSelection(EMPTY_SELECTION);
      setViewed(null);
    }
  }, [context, selection]);

  useEffect(() => {
    if (!rentOpen) return;
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    bookingRef.current?.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' });
  }, [rentOpen]);

  useEffect(() => {
    if (!added) return undefined;
    const timer = window.setTimeout(() => setAdded(false), 2500);
    return () => window.clearTimeout(timer);
  }, [added]);

  if (!size || !context) {
    return (
      <>
        <h1 id="dress-title" className="dress-title">
          <SwashTitle text={dressName} />
        </h1>
        <ProductGallery images={images} name={dressName} />
      </>
    );
  }

  const monthsFromStart = (cursor.year - now.getUTCFullYear()) * 12 + cursor.monthIndex - now.getUTCMonth();
  // « Réservé » : la robe l'est maintenant (toutes les tailles), ou la cliente consulte un jour occupé du calendrier.
  const reserved = availability.reserved || viewed?.state === 'OCCUPIED';
  const ref = { storeName, dressName, reference, size: size.size ?? size.label };

  useEffect(() => {
    const openFromHash = () => {
      if (window.location.hash === '#louer') setRentOpen(true);
    };
    openFromHash();
    window.addEventListener('hashchange', openFromHash);
    return () => window.removeEventListener('hashchange', openFromHash);
  }, []);

  function handleBuy() {
    const image = images[0];
    add({ productId, slug, name: dressName, imageUrl: image?.url ?? null, imageAlt: image?.alt ?? dressName, size: size ? (size.size ?? size.label) : null, unitPrice: purchasePrice });
    setAdded(true);
  }

  function handleRent() {
    const image = images[0];
    if (!rentOpen) add({ productId, slug, name: dressName, imageUrl: image?.url ?? null, imageAlt: image?.alt ?? dressName, size: size ? (size.size ?? size.label) : null, unitPrice: price24h, mode: 'rent' });
    if (rentOpen) bookingRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    else setRentOpen(true);
  }

  function changeSize(id: string) {
    setSizeId(id);
    setSelection(EMPTY_SELECTION);
    setViewed(null);
  }

  function changeMonth(delta: -1 | 1) {
    setCursor((current) => {
      const date = new Date(Date.UTC(current.year, current.monthIndex + delta, 1));
      return { year: date.getUTCFullYear(), monthIndex: date.getUTCMonth() };
    });
  }

  function handleDay(day: Date) {
    if (!context) return;
    const result = clickDay(selection, day, context);
    setSelection(result.selection);
    setViewed(result.viewed);
    const chosen = result.selection;
    if (chosen.startDay && selectionEndDay(chosen) && isSelectionValid(chosen, context)) {
      const choice = `${chosen.startDay.toISOString()}|${chosen.slots}`;
      if (choice !== lastTrackedChoice.current) {
        lastTrackedChoice.current = choice;
        trackStep('dates_selected');
      }
    }
  }

  const endDay = selectionEndDay(selection);
  // Un jour entièrement libre propose minuit : on ne montre « à partir de » que si la remise en disponibilité contraint la journée (RM-49).
  const pickupFrom = selection.startDay ? constrainedPickupFrom(selection.startDay, pickupInstant(selection.startDay, context)) : null;
  // Heure limite de remise ce jour-là si une autre location suit de près (le calendrier raisonne par jour, la cliente choisit une heure).
  const pickupTo = selection.startDay ? latestPickupInstant(selection.startDay, selection.slots, liveOccupations(context.occupations, context.now), context.bufferHours) : null;
  const rental = selection.startDay && price24h !== null && (selection.slots === 1 || pricePerExtraDay !== null) ? eventRentalPrice({ price24h, priceExtra24h: pricePerExtraDay ?? price24h }, selection.slots) : null;
  // Sans caution renseignée, le serveur refuse la demande (D-32 : jamais de robe sans caution) : on n'annonce pas de montants qu'il ne confirmera pas.
  const amounts = rental !== null && depositAmount !== null ? computeAmounts({ rental, deposit: depositAmount }, { downPaymentPercent }) : null;
  // Repli sans enregistrement : seulement quand le tarif n'est pas renseigné (le serveur ne peut pas chiffrer la demande).
  const fallbackHref = selection.startDay && endDay ? reservationLink(whatsappNumber, ref, { pickupDay: selection.startDay, pickupFrom, returnDay: endDay, slots: selection.slots }) : null;

  function refreshAvailability() {
    router.refresh();
  }

  // RM-51 : dès l'enregistrement, ces dates passent en rouge et l'état « Réservé » s'affiche (bandeau, photo en noir et blanc).
  function handleBooked() {
    const bookedDay = selection.startDay;
    setSelection(EMPTY_SELECTION);
    setViewed(bookedDay ? { day: bookedDay, state: 'OCCUPIED' } : null);
    router.refresh();
  }

  const availableAt = availability.reserved && availability.availableAtIso ? new Date(availability.availableAtIso) : null;

  return (
    <>
      <nav className="pd-crumb" aria-label="Fil d’Ariane">
        <Link href={COLLECTION_PATH}>
          <span aria-hidden="true">← </span>
          Collection
        </Link>
        <span aria-hidden="true"> / </span>
        {category ? <Link href={collectionPath(category.slug)}>{category.name}</Link> : <span>Toutes</span>}
      </nav>

      <div className="pd-grid">
        <div className="pd-info">
          {reference && <p className="section-kicker">{reference}</p>}
          <h1 id="dress-title" className="dress-title pd-title">
            <SwashTitle text={dressName} />
          </h1>
          <p className="pd-price">
            <span>{purchasePrice !== null ? `${PURCHASE.buy} · ${formatFcfa(purchasePrice)}` : `${PURCHASE.buy} · ${PURCHASE.priceOnRequest.toLowerCase()}`}</span>
            <span>{price24h !== null ? `${PURCHASE.rent} · ${formatFcfa(price24h)} / 24 h` : 'Location · tarif à confirmer'}</span>
          </p>
          <FavoriteButton slug={slug} name={dressName} withLabel />
          <p className="pd-desc">{description}</p>

          <fieldset className="pd-sizes">
            <legend className="visually-hidden">Taille</legend>
            <div className="pd-size-list">
              {sizes.map((candidate) => (
                <button key={candidate.id} type="button" className={candidate.id === size.id ? 'pd-size is-on' : 'pd-size'} aria-pressed={candidate.id === size.id} onClick={() => changeSize(candidate.id)}>
                  {candidate.size ?? candidate.label}
                </button>
              ))}
            </div>
          </fieldset>

          {colorHex && <span className="pd-dot" style={{ backgroundColor: colorHex }} role="img" aria-label={`Couleur ${colorHex}`} />}

          {availableAt && (
            <div className="pd-avail" role="status">
              <p className="pd-avail__tag">{PURCHASE.reserved}</p>
              <p className="pd-avail__date">
                {PURCHASE.availableFrom}{' '}
                <time dateTime={availableAt.toISOString()}>
                  {formatDay(availableAt)} à {formatHour(availableAt)}
                </time>
              </p>
              <p className="pd-avail__label">{PURCHASE.availableIn}</p>
              <Countdown targetIso={availableAt.toISOString()} nowIso={nowIso} />
            </div>
          )}

          <p className="pd-note">{PURCHASE.madeToOrder}</p>
          <p className="pd-note">{PURCHASE.rentNote}</p>

          <div className="pd-buttons">
            <button type="button" className="pd-btn pd-btn--buy" onClick={handleBuy} data-track="dress_buy">
              {added ? PURCHASE.addedToCart : PURCHASE.buy}
            </button>
            <button type="button" className="pd-btn" onClick={handleRent} aria-expanded={rentOpen} aria-controls="louer" data-track="dress_rent">
              {PURCHASE.rent}
            </button>
          </div>

          <section id="louer" ref={bookingRef} className="dress-booking pd-booking" aria-labelledby="booking-title" hidden={!rentOpen}>
            <h2 id="booking-title" className="dress-section-title">
              Choisir mes dates
            </h2>

            <AvailabilityCalendar
              context={context}
              selection={selection}
              viewed={viewed}
              year={cursor.year}
              monthIndex={cursor.monthIndex}
              canGoPrev={monthsFromStart > 0}
              canGoNext={monthsFromStart < MAX_MONTHS_AHEAD}
              onMonthChange={changeMonth}
              onDayClick={handleDay}
            />

            <p className="dress-note" role="status">
              {viewed?.state === 'OCCUPIED' && `Cette robe est réservée le ${formatDay(viewed.day)}. Choisissez d’autres dates.`}
              {viewed?.state === 'TOO_SOON' && `Trop proche : la réservation est possible à partir du ${formatDay(earliestDay)}.`}
              {!viewed && !selection.startDay && 'Touchez un jour libre pour la livraison, puis un jour plus tard pour allonger la durée.'}
            </p>

            {selection.startDay && endDay && (
              <div className="dress-summary">
                <p>
                  <strong>Livraison</strong> le {formatDay(selection.startDay)}
                  {pickupFrom ? ` à partir de ${formatHour(pickupFrom)}` : ''}
                </p>
                <p>
                  <strong>Retour</strong> le {formatDay(endDay)} ({selection.slots * 24} h)
                </p>
                {amounts ? (
                  <ul className="dress-amounts">
                    <li>Location : {formatFcfa(amounts.total)}</li>
                    <li>Acompte ({downPaymentPercent} %) : {formatFcfa(amounts.downPayment)}</li>
                    {amounts.deposit > 0 && <li>Caution : {formatFcfa(amounts.deposit)}</li>}
                  </ul>
                ) : (
                  <p>Tarif à confirmer avec Leno’o.</p>
                )}
                <p className="help-text">Estimation : les montants sont recalculés à la demande.</p>
                {amounts ? (
                  <button type="button" className="btn btn-block" data-track="reserve_request" onClick={() => openModal(MODAL_HASHES.reserve)}>
                    Demander cette réservation
                  </button>
                ) : (
                  fallbackHref && (
                    <a className="btn btn-block" href={fallbackHref} target="_blank" rel="noopener noreferrer">
                      Demander sur WhatsApp
                    </a>
                  )
                )}
              </div>
            )}

            <p className="help-text">Leno’o livre la robe chez vous, à Bouaké, et vous la fait essayer sur place une fois le paiement complet reçu. L’essayage est gratuit.</p>
          </section>

          {children}
        </div>

        <div className={reserved ? 'dress-media pd-media is-reserved' : 'dress-media pd-media'}>
          <ProductGallery images={images} name={dressName} />
          {reserved && (
            <p className="reserved-badge" role="status">
              {PURCHASE.reserved}
            </p>
          )}
        </div>
      </div>

      <ReservationModal
        dress={{ name: dressName, reference, size: size.size ?? size.label }}
        variantId={size.id}
        selection={selection.startDay ? { startDay: selection.startDay, slots: selection.slots, pickupFrom, pickupTo } : null}
        onBooked={handleBooked}
        onStale={refreshAvailability}
      />
    </>
  );
}
