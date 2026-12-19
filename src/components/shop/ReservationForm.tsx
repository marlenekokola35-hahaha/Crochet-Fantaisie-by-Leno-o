import type { FormEvent, ReactNode } from 'react';
import { DELIVERY_AREAS } from '@/content/delivery-areas';
import { OCCASIONS, RESERVATION_LIMITS } from '@/lib/constants/reservation';
import { formatFcfa } from '@/lib/money';
import type { DeliveryPosition } from '@/lib/rental/delivery-position';
import { communeSuggestions, neighborhoodSuggestions } from '@/lib/rental/delivery-areas';
import { formatDay } from '@/lib/rental/format';
import { controlIdFor, type ReservationErrors, type ReservationField, type ReservationValues } from '@/lib/shop/reservation-form';
import type { ReservationQuoteView } from '@/lib/shop/reservation-types';
import { GpsButton } from '@/components/reservation/GpsButton';
import '@/styles/gps-button.css';
import { PhoneInput } from './PhoneInput';
import { trapDomId, trapDomProps } from '@/lib/shop/honeypot';

export type ReservationStatus = 'idle' | 'sending' | 'done';

export interface ReservationAlert {
  tone: 'error' | 'conflict';
  message: string;
}

/** Récapitulatif calculé par le serveur (RM-02) : en cours, prêt, ou refusé avec le motif (dates prises, trop proches…). */
export type QuoteState = { status: 'loading' } | { status: 'ready'; quote: ReservationQuoteView } | { status: 'error'; message: string };

interface ReservationFormProps {
  idPrefix: string;
  values: ReservationValues;
  errors: ReservationErrors;
  dress: { name: string; reference: string | null; size: string | null };
  pickupDay: Date;
  slots: number;
  /** Heure minimale de livraison ce jour-là (remise en disponibilité, RM-49), ou null. */
  minTime: string | null;
  /** Heure maximale de livraison ce jour-là (la location suivante), ou null. */
  maxTime: string | null;
  quote: QuoteState;
  alert: ReservationAlert | null;
  status: ReservationStatus;
  onChange: (field: keyof ReservationValues, value: string | boolean) => void;
  /** Position GPS capturée par le bouton (ou effacée) : facultative. */
  onPositionChange: (position: DeliveryPosition | null) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onRetryQuote: () => void;
}

interface FieldProps {
  id: string;
  label: string;
  error?: string | undefined;
  help?: string;
  optional?: boolean;
  children: ReactNode;
}

function Field({ id, label, error, help, optional = false, children }: FieldProps) {
  return (
    <div className="field">
      <label htmlFor={id}>
        {label}
        {optional && <span className="field-optional"> (facultatif)</span>}
      </label>
      {children}
      {help && !error && (
        <p id={`${id}-help`} className="help-text">
          {help}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="field-error">
          {error}
        </p>
      )}
    </div>
  );
}

/** Attributs d'accessibilité d'un champ : invalide, et description = message d'erreur sinon aide. */
function a11y(id: string, error: string | undefined, hasHelp = false) {
  return {
    id,
    'aria-invalid': error ? (true as const) : undefined,
    'aria-describedby': error ? `${id}-error` : hasHelp ? `${id}-help` : undefined,
  };
}

/** Aide sous l'heure de livraison : bornes imposées par les locations voisines, sinon rappel que le retour a lieu à la même heure. */
function pickupTimeHelp(minTime: string | null, maxTime: string | null): string {
  if (minTime && maxTime) return `Ce jour-là, la robe est disponible entre ${minTime} et ${maxTime} pour ces dates.`;
  if (minTime) return `Ce jour-là, la robe revient d’une autre location : livraison possible à partir de ${minTime}.`;
  if (maxTime) return `Une autre location suit : pour ces dates, la livraison doit avoir lieu au plus tard à ${maxTime}.`;
  return 'Le retour aura lieu à la même heure.';
}

const SUBMIT_LABELS: Record<ReservationStatus, string> = {
  idle: 'Envoyer ma demande',
  sending: 'Enregistrement de votre demande…',
  done: 'Demande enregistrée',
};

/** Formulaire de demande de réservation (CDC §6.2, RM-20). Présentationnel : l'état et l'envoi vivent dans ReservationModal. */
export function ReservationForm(props: ReservationFormProps) {
  const { idPrefix, values, errors, dress, pickupDay, slots, minTime, maxTime, quote, alert, status, onChange, onPositionChange, onSubmit, onRetryQuote } = props;
  const id = (field: ReservationField | 'companyFax') => controlIdFor(idPrefix, field);
  const text = (field: 'fullName' | 'email' | 'commune' | 'neighborhood' | 'address' | 'customerNote' | 'companyFax') => ({
    name: field,
    value: values[field],
    onChange: (event: { target: { value: string } }) => onChange(field, event.target.value),
  });
  const canSubmit = quote.status === 'ready' && status === 'idle';
  // Suggestions (liste fournie par Leno'o, peut être vide) : jamais bloquantes, la saisie reste libre.
  const communes = communeSuggestions(DELIVERY_AREAS);
  const neighborhoods = neighborhoodSuggestions(DELIVERY_AREAS, values.commune);

  return (
    <form className="checkout-form" noValidate onSubmit={onSubmit} aria-busy={status === 'sending'}>
      <section className="checkout-recap" aria-label="Votre demande">
        <h3>Votre demande</h3>
        <ul>
          <li>
            <span>
              {dress.name}
              {dress.reference ? ` (${dress.reference})` : ''}
              {dress.size ? ` · taille ${dress.size}` : ''}
            </span>
          </li>
        </ul>
        <p className="help-text">
          Livraison le {formatDay(pickupDay)} · retour {slots * 24} h plus tard, à la même heure. Location à Bouaké uniquement : la robe est livrée chez vous.
        </p>
      </section>

      <fieldset className="field checkout-group">
        <legend>Vos coordonnées</legend>
        <Field id={id('fullName')} label="Nom complet" error={errors.fullName}>
          <input type="text" autoComplete="name" placeholder="Votre nom et prénom" maxLength={RESERVATION_LIMITS.fullName} {...text('fullName')} {...a11y(id('fullName'), errors.fullName)} />
        </Field>

        <Field id={id('phone')} label="Téléphone (WhatsApp)" error={errors.phone} help="Leno’o vous contactera sur ce numéro. Votre pays n’est pas dans la liste ? Tapez simplement son indicatif.">
          <PhoneInput
            id={id('phone')}
            dialCode={values.dialCode}
            phone={values.phone}
            onDialCodeChange={(dialCode) => onChange('dialCode', dialCode)}
            onPhoneChange={(phone) => onChange('phone', phone)}
            invalid={Boolean(errors.phone)}
            describedBy={errors.phone ? `${id('phone')}-error` : `${id('phone')}-help`}
            maxLength={RESERVATION_LIMITS.phone}
          />
        </Field>

        <Field id={id('email')} label="Email" optional error={errors.email} help="Pour recevoir un accusé de réception, si vous le souhaitez.">
          <input type="email" inputMode="email" autoComplete="email" maxLength={RESERVATION_LIMITS.email} {...text('email')} {...a11y(id('email'), errors.email, true)} />
        </Field>
      </fieldset>

      <fieldset className="field checkout-group">
        <legend>Livraison à Bouaké</legend>
        <Field id={id('commune')} label="Commune" error={errors.commune}>
          <input type="text" autoComplete="address-level2" list={`${id('commune')}-list`} maxLength={RESERVATION_LIMITS.commune} {...text('commune')} {...a11y(id('commune'), errors.commune)} />
          <datalist id={`${id('commune')}-list`}>
            {communes.map((name) => (
              <option key={name} value={name} />
            ))}
          </datalist>
        </Field>
        <Field id={id('neighborhood')} label="Quartier" error={errors.neighborhood}>
          <input type="text" autoComplete="address-level3" list={`${id('neighborhood')}-list`} maxLength={RESERVATION_LIMITS.neighborhood} {...text('neighborhood')} {...a11y(id('neighborhood'), errors.neighborhood)} />
          <datalist id={`${id('neighborhood')}-list`}>
            {neighborhoods.map((name) => (
              <option key={name} value={name} />
            ))}
          </datalist>
        </Field>
        <Field id={id('address')} label="Adresse précise" error={errors.address} help="Rue, repère connu… Les frais de livraison, selon le quartier, vous sont confirmés par Leno’o.">
          <input type="text" autoComplete="street-address" maxLength={RESERVATION_LIMITS.address} {...text('address')} {...a11y(id('address'), errors.address, true)} />
        </Field>
        <Field id={id('deliveryLatitude')} label="Position GPS" optional>
          <GpsButton id={id('deliveryLatitude')} value={values.deliveryPosition} onChange={onPositionChange} error={errors.deliveryLatitude} disabled={status === 'sending'} />
        </Field>
        <Field
          id={id('pickupTime')}
          label="Heure de livraison"
          error={errors.pickupTime}
          help={pickupTimeHelp(minTime, maxTime)}
        >
          <input type="time" step={900} required value={values.pickupTime} {...(minTime ? { min: minTime } : {})} {...(maxTime ? { max: maxTime } : {})} onChange={(event) => onChange('pickupTime', event.target.value)} {...a11y(id('pickupTime'), errors.pickupTime, true)} />
        </Field>
        <Field id={id('occasion')} label="Occasion" optional error={errors.occasion}>
          <select name="occasion" value={values.occasion} onChange={(event) => onChange('occasion', event.target.value)} {...a11y(id('occasion'), errors.occasion)}>
            <option value="">Choisir…</option>
            {OCCASIONS.map((occasion) => (
              <option key={occasion} value={occasion}>
                {occasion}
              </option>
            ))}
          </select>
        </Field>
      </fieldset>

      <Field id={id('customerNote')} label="Note pour Leno’o" optional error={errors.customerNote}>
        <textarea rows={3} maxLength={RESERVATION_LIMITS.note} {...text('customerNote')} {...a11y(id('customerNote'), errors.customerNote)} />
      </Field>

      {/* Champ piège : invisible et hors du parcours clavier ; un robot le remplit, pas un humain. */}
      <div className="hp-field" aria-hidden="true">
        <label htmlFor={trapDomId(idPrefix)}>Ne pas remplir</label>
        <input id={trapDomId(idPrefix)} {...trapDomProps} value={values.companyFax} onChange={(event) => onChange('companyFax', event.target.value)} />
      </div>

      <section className="checkout-recap" aria-label="Montants" aria-live="polite">
        <h3>Montants</h3>
        {quote.status === 'loading' && <p className="help-text">Calcul de votre récapitulatif…</p>}
        {quote.status === 'error' && (
          <>
            <p className="field-error" role="alert">
              {quote.message}
            </p>
            <button type="button" className="link-button" onClick={onRetryQuote}>
              Recalculer
            </button>
          </>
        )}
        {quote.status === 'ready' && (
          <>
            <ul>
              <li>
                <span>Location</span>
                <span>{formatFcfa(quote.quote.rentalTotal)}</span>
              </li>
              <li>
                <span>Acompte ({quote.quote.downPaymentPercent} %), pour confirmer</span>
                <span>{formatFcfa(quote.quote.downPayment)}</span>
              </li>
              <li>
                <span>Solde, avant la livraison</span>
                <span>{formatFcfa(quote.quote.balance)}</span>
              </li>
              <li>
                <span>Caution, rendue après vérification</span>
                <span>{formatFcfa(quote.quote.depositTotal)}</span>
              </li>
            </ul>
            <p className="help-text">Livraison : frais à confirmer selon votre quartier. Montants calculés par le site à partir des tarifs de la robe.</p>
            <p className="help-text">
              En bref : annulation, caution restituée + {quote.quote.cancelRefundPercent} % de l’acompte · retard de retour, {quote.quote.latePenaltyPercent} % de la caution par jour · nettoyage au pressing à votre charge · dégâts, coût réel de la
              réparation.
            </p>
            <p className="help-text">Votre demande réserve la robe {quote.quote.holdHours} h. Sans acompte reçu dans ce délai, les dates sont libérées.</p>
          </>
        )}
      </section>

      <div className="field checkout-confirm">
        <label className="check-row" htmlFor={id('termsAccepted')}>
          <input type="checkbox" name="termsAccepted" checked={values.termsAccepted} onChange={(event) => onChange('termsAccepted', event.target.checked)} {...a11y(id('termsAccepted'), errors.termsAccepted)} />
          <span>J’ai lu les règles de location ci-dessus et je les accepte.</span>
        </label>
        {errors.termsAccepted && (
          <p id={`${id('termsAccepted')}-error`} className="field-error">
            {errors.termsAccepted}
          </p>
        )}
        <label className="check-row" htmlFor={id('infoConfirmed')}>
          <input type="checkbox" name="infoConfirmed" checked={values.infoConfirmed} onChange={(event) => onChange('infoConfirmed', event.target.checked)} {...a11y(id('infoConfirmed'), errors.infoConfirmed)} />
          <span>J’ai vérifié les informations de ma demande.</span>
        </label>
        {errors.infoConfirmed && (
          <p id={`${id('infoConfirmed')}-error`} className="field-error">
            {errors.infoConfirmed}
          </p>
        )}
      </div>

      {alert && (
        <div className="checkout-alert" role="alert">
          <p>{alert.message}</p>
        </div>
      )}

      <button type="submit" className="btn btn-block" disabled={!canSubmit} aria-disabled={!canSubmit}>
        {SUBMIT_LABELS[status]}
      </button>
    </form>
  );
}
