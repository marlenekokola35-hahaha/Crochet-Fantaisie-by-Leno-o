'use client';

import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { trackStep } from '@/lib/analytics/client';
import { postJson } from '@/lib/api-client';
import type { ApiError } from '@/lib/api-result';
import { RESERVATION_API_PATH, RESERVATION_QUOTE_API_PATH } from '@/lib/constants/reservation';
import { MODAL_HASHES } from '@/lib/constants/routes';
import type { DeliveryPosition } from '@/lib/rental/delivery-position';
import { constrainedPickupFrom, formatTimeInput, isoDay, parseDay, suggestedPickupTime, TIME_PATTERN } from '@/lib/rental/request';
import {
  buildReservationPayload,
  controlIdFor,
  createIdempotencyKey,
  emptyReservationValues,
  firstInvalidReservationField,
  requestSignature,
  toReservationErrors,
  type BookingChoice,
  type ReservationErrors,
  type ReservationValues,
} from '@/lib/shop/reservation-form';
import type { ReservationCreated, ReservationQuoteView } from '@/lib/shop/reservation-types';
import { reservationInputSchema } from '@/lib/validation/reservation.schema';
import { CurtainModal } from './CurtainModal';
import { ReservationConfirmation } from './ReservationConfirmation';
import { ReservationForm, type QuoteState, type ReservationAlert, type ReservationStatus } from './ReservationForm';
import { useModal } from './useModal';

/** Au-delà, on propose « Réessayer » plutôt que d'attendre sans fin (la clé d'idempotence rend le renvoi sûr). */
const RESERVATION_TIMEOUT_MS = 20_000;
const QUOTE_TIMEOUT_MS = 10_000;
/** Délai avant de recalculer le récapitulatif quand la cliente change l'heure (évite une requête par chiffre). */
const QUOTE_DEBOUNCE_MS = 350;

export interface ReservationSelection {
  startDay: Date;
  /** Nombre de tranches de 24 h (RM-06). */
  slots: number;
  /** Premier instant de livraison permis ce jour-là (RM-49), ou null. */
  pickupFrom: Date | null;
  /** Dernier instant permis si une autre location suit de près, ou null. */
  pickupTo: Date | null;
}

interface ReservationModalProps {
  dress: { name: string; reference: string | null; size: string | null };
  /** Exemplaire (taille) choisi : c'est lui qui est réservé, jamais un prix. */
  variantId: string;
  selection: ReservationSelection | null;
  /** Demande enregistrée : la fiche vide sa sélection et recharge les disponibilités (RM-51 : les dates passent en rouge). */
  onBooked: () => void;
  /** Dates devenues indisponibles pendant la saisie : la fiche recharge les disponibilités. */
  onStale: () => void;
}

/**
 * Demande de réservation en modal, à droite (CDC §5 `#reserver`). Deux écrans dans le même modal : le formulaire, puis la confirmation avec le
 * bouton WhatsApp. Le récapitulatif vient du SERVEUR (devis) ; la demande est enregistrée avant l'ouverture de WhatsApp (RM-15).
 */
export function ReservationModal({ dress, variantId, selection, onBooked, onStale }: ReservationModalProps) {
  const { isOpen, close } = useModal(MODAL_HASHES.reserve);
  const idPrefix = useId();

  const [values, setValues] = useState<ReservationValues>(() => emptyReservationValues());
  const [errors, setErrors] = useState<ReservationErrors>({});
  const [alert, setAlert] = useState<ReservationAlert | null>(null);
  const [status, setStatus] = useState<ReservationStatus>('idle');
  const [created, setCreated] = useState<ReservationCreated | null>(null);
  const [quote, setQuote] = useState<QuoteState>({ status: 'loading' });
  const [quoteRetry, setQuoteRetry] = useState(0);

  // Valeurs primitives : l'objet `selection` est recréé à chaque rendu de la fiche, il ne peut pas servir de dépendance.
  const pickupDay = selection ? isoDay(selection.startDay) : null;
  const slots = selection?.slots ?? 0;
  const pickupFromMs = selection?.pickupFrom ? selection.pickupFrom.getTime() : null;
  const pickupToMs = selection?.pickupTo ? selection.pickupTo.getTime() : null;
  const minTime = pickupDay && pickupFromMs !== null ? minTimeFor(pickupDay, pickupFromMs) : null;
  const maxTime = pickupToMs !== null ? formatTimeInput(new Date(pickupToMs)) : null;

  // RM-16 : une clé par tentative. Elle survit à un échec réseau (le renvoi ne crée pas de doublon) et change dès que la demande change.
  const keyRef = useRef<string | null>(null);
  const signature = pickupDay ? requestSignature({ variantIds: [variantId], pickupDay, slots }, values) : '';
  useEffect(() => {
    keyRef.current = null;
  }, [signature]);

  const startedTracked = useRef(false);
  useEffect(() => {
    if (!isOpen) startedTracked.current = false;
  }, [isOpen]);

  // À chaque ouverture avec des dates : écran de formulaire, heure proposée. Nom, téléphone et adresse déjà saisis sont conservés.
  useEffect(() => {
    if (!isOpen || !pickupDay) return;
    const day = parseDay(pickupDay);
    if (!day) return;
    // Une seule fois par ouverture (l'effet se rejoue quand l'heure ou les dates changent, formulaire ouvert).
    if (!startedTracked.current) {
      startedTracked.current = true;
      trackStep('request_started');
    }
    setCreated(null);
    setStatus('idle');
    setAlert(null);
    setErrors({});
    setValues((current) => ({ ...current, pickupTime: suggestedPickupTime(day, pickupFromMs === null ? null : new Date(pickupFromMs), pickupToMs === null ? null : new Date(pickupToMs)) }));
  }, [isOpen, pickupDay, pickupFromMs, pickupToMs, slots, variantId]);

  // Récapitulatif calculé par le serveur (RM-02) : à l'ouverture, quand les dates ou l'heure changent.
  useEffect(() => {
    if (!isOpen || !pickupDay || slots < 1 || !TIME_PATTERN.test(values.pickupTime)) return;
    let cancelled = false;
    setQuote({ status: 'loading' });
    const timer = setTimeout(async () => {
      const result = await postJson<ReservationQuoteView>(
        RESERVATION_QUOTE_API_PATH,
        { items: [{ variantId }], mode: 'EVENT', pickupDay, pickupTime: values.pickupTime, slots },
        { timeoutMs: QUOTE_TIMEOUT_MS },
      );
      if (cancelled) return;
      if (result.ok) setQuote({ status: 'ready', quote: result.data });
      else {
        setQuote({ status: 'error', message: quoteMessage(result.error) });
        if (result.error.code === 'CONFLICT') onStale();
      }
    }, QUOTE_DEBOUNCE_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
    // onStale vient de la fiche (rechargement des disponibilités) : l'inclure relancerait le calcul à chaque rendu.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, pickupDay, slots, variantId, values.pickupTime, quoteRetry]);

  function changeField(field: keyof ReservationValues, value: string | boolean) {
    setValues((current) => ({ ...current, [field]: value }));
    if (field in errors) {
      setErrors((current) => {
        const next = { ...current };
        delete next[field as keyof ReservationErrors];
        return next;
      });
    }
  }

  /** Position GPS facultative : capturée par le bouton, ou effacée. Elle lève l'erreur de position éventuelle. */
  function changePosition(position: DeliveryPosition | null) {
    setValues((current) => ({ ...current, deliveryPosition: position }));
    setErrors((current) => {
      if (current.deliveryLatitude === undefined) return current;
      const next = { ...current };
      delete next.deliveryLatitude;
      return next;
    });
  }

  function showErrors(found: ReservationErrors, general?: string | null) {
    setErrors(found);
    setAlert({ tone: 'error', message: general ?? 'Certains champs sont à compléter avant de continuer.' });
    const first = firstInvalidReservationField(found);
    if (first) document.getElementById(controlIdFor(idPrefix, first))?.focus();
  }

  function handleFailure(error: ApiError) {
    setStatus('idle');
    if (error.code === 'NETWORK_ERROR') {
      setAlert({ tone: 'error', message: 'La connexion semble interrompue. Vos informations sont conservées : vérifiez votre réseau puis réessayez.' });
    } else if (error.code === 'VALIDATION_ERROR') {
      const { errors: found, general } = toReservationErrors(error.fields);
      showErrors(found, general ?? error.message);
    } else if (error.code === 'CONFLICT') {
      // Dates prises entre-temps, ou clé déjà utilisée avec d'autres informations : on repart d'une clé neuve et on recharge la fiche.
      keyRef.current = null;
      setAlert({ tone: 'conflict', message: error.message });
      onStale();
    } else {
      setAlert({ tone: 'error', message: error.message });
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status !== 'idle' || !pickupDay || quote.status !== 'ready') return;

    const choice: BookingChoice = { variantIds: [variantId], pickupDay, slots };
    keyRef.current ??= createIdempotencyKey();
    const payload = buildReservationPayload(values, choice, keyRef.current);

    // Confort : on signale les erreurs tout de suite. Le serveur revalide tout de toute façon.
    const parsed = reservationInputSchema.safeParse(payload);
    if (!parsed.success) {
      showErrors(toReservationErrors(parsed.error.flatten().fieldErrors).errors);
      return;
    }

    setStatus('sending');
    setAlert(null);
    setErrors({});
    const result = await postJson<ReservationCreated>(RESERVATION_API_PATH, payload, { timeoutMs: RESERVATION_TIMEOUT_MS });
    if (!result.ok) {
      handleFailure(result.error);
      return;
    }

    // Demande enregistrée : la robe est bloquée. La confirmation (et le bouton WhatsApp) prend la place du formulaire.
    keyRef.current = null;
    setStatus('done');
    setCreated(result.data);
    trackStep('request_submitted');
    onBooked();
  }

  let body;
  if (created) {
    body = <ReservationConfirmation reservation={created} variant="modal" onContinue={close} />;
  } else if (!selection || !pickupDay) {
    body = (
      <div className="empty-state">
        {alert && <p role="alert">{alert.message}</p>}
        <p>Choisissez d’abord vos dates dans le calendrier de la robe.</p>
        <button type="button" className="btn" onClick={close}>
          Choisir mes dates
        </button>
      </div>
    );
  } else {
    body = (
      <ReservationForm
        idPrefix={idPrefix}
        values={values}
        errors={errors}
        dress={dress}
        pickupDay={selection.startDay}
        slots={slots}
        minTime={minTime}
        maxTime={maxTime}
        quote={quote}
        alert={alert}
        status={status}
        onChange={changeField}
        onPositionChange={changePosition}
        onSubmit={handleSubmit}
        onRetryQuote={() => setQuoteRetry((count) => count + 1)}
      />
    );
  }

  return (
    <CurtainModal hash={MODAL_HASHES.reserve} title={created ? 'Demande enregistrée' : 'Demander cette réservation'} closeLabel="Fermer la demande" className="modal-checkout modal-reservation">
      {body}
    </CurtainModal>
  );
}

/** Heure minimale de livraison ce jour-là, « HH:MM », si la remise en disponibilité la contraint (RM-49). */
function minTimeFor(pickupDay: string, pickupFromMs: number): string | null {
  const day = parseDay(pickupDay);
  if (!day) return null;
  const constrained = constrainedPickupFrom(day, new Date(pickupFromMs));
  return constrained ? formatTimeInput(constrained) : null;
}

/** Le message le plus précis : l'erreur du champ de dates ou de robe d'abord, sinon le message général du serveur. */
function quoteMessage(error: ApiError): string {
  return error.fields?.pickupDay?.[0] ?? error.fields?.items?.[0] ?? error.fields?.slots?.[0] ?? error.fields?.pickupTime?.[0] ?? error.message;
}
