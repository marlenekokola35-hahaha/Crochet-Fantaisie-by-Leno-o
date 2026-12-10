import { DAY_MS, HOUR_MS, type LineKind, type RentalSettings } from './rules';

// Disponibilités (CDC §3.3, RM-09 à RM-14, RM-48 à RM-50). Fonctions pures : la garantie « jamais deux occupations qui se chevauchent »
// reste portée par la base (contrainte d'exclusion PostgreSQL, CDC §9.3) ; ce code sert à AFFICHER juste et à refuser tôt avec un bon message.

/**
 * Occupation d'un exemplaire : de `startsAt` (retrait) à `endsAt` (retour + battement), intervalle semi-ouvert [startsAt, endsAt).
 * Un blocage (entretien, retouche…) est une occupation comme une autre (RM-11).
 */
export interface Occupation {
  startsAt: Date;
  endsAt: Date;
  /** Demande non confirmée : n'occupe la robe que jusqu'à cette date (RM-13). Absent pour une réservation confirmée ou un blocage. */
  holdUntil?: Date | null;
}

export const startOfDay = (date: Date): Date => new Date(Math.floor(date.getTime() / DAY_MS) * DAY_MS);
export const addDays = (date: Date, days: number): Date => new Date(date.getTime() + days * DAY_MS);

/** Occupation créée par une location : du retrait au retour + battement (RM-09). */
export function occupationFor(pickupAt: Date, returnAt: Date, bufferHours: number): Occupation {
  if (returnAt.getTime() <= pickupAt.getTime()) throw new RangeError('Le retour doit être après le retrait.');
  return { startsAt: pickupAt, endsAt: new Date(returnAt.getTime() + bufferHours * HOUR_MS) };
}

/** Deux occupations se chevauchent si leurs intervalles semi-ouverts se recoupent : finir à 29 h et commencer à 29 h n'est PAS un conflit. */
export const overlaps = (a: Occupation, b: Occupation): boolean => a.startsAt.getTime() < b.endsAt.getTime() && b.startsAt.getTime() < a.endsAt.getTime();

/** Une demande dont le délai de 48 h est dépassé libère la robe tout de suite, sans attendre la tâche planifiée (RM-13). */
export const isHoldExpired = (occupation: Occupation, now: Date): boolean => Boolean(occupation.holdUntil && occupation.holdUntil.getTime() <= now.getTime());
export const liveOccupations = (occupations: readonly Occupation[], now: Date): Occupation[] => occupations.filter((occupation) => !isHoldExpired(occupation, now));

/** Premier jour où un retrait est possible (RM-12) : début du jour de `now` + délai minimum. */
export function earliestPickupDay(now: Date, settings: Pick<RentalSettings, 'minLeadDaysAvailable' | 'minLeadDaysCustom'>, kind: LineKind): Date {
  const days = kind === 'AVAILABLE' ? settings.minLeadDaysAvailable : settings.minLeadDaysCustom;
  return startOfDay(addDays(now, days));
}

/**
 * Premier instant du jour `day` où une location d'au moins 24 h, battement de fin compris, tient sans chevaucher une occupation ; null si le jour
 * n'offre aucun retrait possible (RM-50 : un jour qui ne laisse pas le battement avant la réservation suivante est désactivé).
 * Exemple (RM-49) : louée du 27 au 28 à 10 h, battement jusqu'au 29 à 10 h → le 27 et le 28 n'offrent rien, le 29 offre 10 h.
 */
export function firstBookableInstant(day: Date, occupations: readonly Occupation[], bufferHours: number): Date | null {
  const dayStart = startOfDay(day).getTime();
  const dayEnd = dayStart + DAY_MS;
  const minLength = DAY_MS + bufferHours * HOUR_MS;
  let instant = dayStart;
  for (;;) {
    const candidateEnd = instant + minLength;
    const blockers = occupations.filter((occupation) => occupation.startsAt.getTime() < candidateEnd && occupation.endsAt.getTime() > instant);
    if (blockers.length === 0) return new Date(instant);
    instant = Math.max(...blockers.map((occupation) => occupation.endsAt.getTime()));
    if (instant >= dayEnd) return null;
  }
}

export type DayState = 'FREE' | 'OCCUPIED' | 'TOO_SOON';

/** État d'un jour pour le calendrier public (RM-14) : libre, occupé ou trop proche. Jamais de détail sur l'occupation. */
export function dayState(day: Date, occupations: readonly Occupation[], earliestDay: Date, bufferHours: number): DayState {
  if (startOfDay(day).getTime() < earliestDay.getTime()) return 'TOO_SOON';
  return firstBookableInstant(day, occupations, bufferHours) === null ? 'OCCUPIED' : 'FREE';
}

export type BookingProblem = 'INVALID_RANGE' | 'TOO_SOON' | 'CONFLICT';
export type BookingCheck = { ok: true } | { ok: false; reason: BookingProblem };

/**
 * Une période est acceptée si elle ET son battement de fin tiennent avant la réservation suivante (RM-50), après le délai minimum (RM-12).
 * `occupations` : celles de l'exemplaire (les demandes expirées sont ignorées, RM-13).
 */
export function checkBooking(input: {
  pickupAt: Date;
  returnAt: Date;
  bufferHours: number;
  occupations: readonly Occupation[];
  now: Date;
  earliestDay: Date;
}): BookingCheck {
  const { pickupAt, returnAt, bufferHours, occupations, now, earliestDay } = input;
  if (!(returnAt.getTime() > pickupAt.getTime())) return { ok: false, reason: 'INVALID_RANGE' };
  if (startOfDay(pickupAt).getTime() < earliestDay.getTime()) return { ok: false, reason: 'TOO_SOON' };
  const candidate = occupationFor(pickupAt, returnAt, bufferHours);
  if (liveOccupations(occupations, now).some((occupation) => overlaps(candidate, occupation))) return { ok: false, reason: 'CONFLICT' };
  return { ok: true };
}

/**
 * Nombre maximal de tranches de 24 h réservables à partir d'un retrait, battement de fin compris : sert à désactiver dans le calendrier
 * les jours de retour qui ne laissent pas le battement (RM-50). 0 si le retrait lui-même est impossible. `capSlots` borne la recherche.
 */
export function maxSlotsFrom(pickupAt: Date, occupations: readonly Occupation[], bufferHours: number, now: Date, capSlots = 30): number {
  const live = liveOccupations(occupations, now);
  let free = 0;
  for (let slots = 1; slots <= capSlots; slots += 1) {
    const candidate = occupationFor(pickupAt, new Date(pickupAt.getTime() + slots * DAY_MS), bufferHours);
    if (live.some((occupation) => overlaps(candidate, occupation))) break;
    free = slots;
  }
  return free;
}

/**
 * Dernier instant de remise du jour `day` pour `slots` tranches de 24 h : plus tard, le retour et son battement dépasseraient le début de la
 * location suivante. Le calendrier raisonne par jour mais la cliente choisit une HEURE : sans cette borne, une heure tardive créerait un conflit
 * que le calendrier n'annonçait pas. null : aucune borne dans la journée (rien ne suit, ou la borne tombe le jour d'après).
 */
export function latestPickupInstant(day: Date, slots: number, occupations: readonly Occupation[], bufferHours: number): Date | null {
  const earliest = firstBookableInstant(day, occupations, bufferHours);
  if (!earliest) return null;
  const dayEnd = startOfDay(day).getTime() + DAY_MS;
  const nextStart = occupations
    .map((occupation) => occupation.startsAt.getTime())
    .filter((start) => start > earliest.getTime())
    .sort((a, b) => a - b)[0];
  if (nextStart === undefined) return null;
  const latest = nextStart - slots * DAY_MS - bufferHours * HOUR_MS;
  return latest < dayEnd ? new Date(Math.max(latest, earliest.getTime())) : null;
}
