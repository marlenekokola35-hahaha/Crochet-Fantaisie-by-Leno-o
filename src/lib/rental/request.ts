import { DAY_MS, HOUR_MS } from './rules';
import { startOfDay } from './availability';
import { plannedReturn } from './pricing';

// Dates d'une demande de réservation (RM-48, RM-49). Fonctions pures. Bouaké est à UTC+0 toute l'année (CDC §9.4) :
// le jour « 2026-12-03 » et l'heure « 10:00 » désignent l'instant 2026-12-03T10:00:00Z.

const DAY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
export const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;

/** Heure de livraison proposée quand rien ne la contraint : 10 h (valeur de confort, modifiable par la cliente). */
export const DEFAULT_PICKUP_HOUR = 10;

const pad = (value: number): string => String(value).padStart(2, '0');

/** « 2026-12-03 » → minuit UTC de ce jour ; null si ce n'est pas une vraie date (30 février, mois 13…). */
export function parseDay(value: string): Date | null {
  const match = DAY_PATTERN.exec(value);
  if (!match) return null;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(Date.UTC(year, month - 1, day));
  const roundTrips = date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
  return roundTrips ? date : null;
}

/** Minuit UTC d'un jour → « 2026-12-03 ». */
export const isoDay = (date: Date): string => `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;

/** La caution est due « tout de suite » quand l'échéance calculée (14 jours avant la livraison, RM-27) tombe moins d'un jour après la demande. */
export const isDueImmediately = (dueAt: Date, requestedAt: Date): boolean => dueAt.getTime() - requestedAt.getTime() < DAY_MS;

/** « 10:30 » pour un instant (UTC = heure de Bouaké). */
export const formatTimeInput = (date: Date): string => `${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}`;

/** Jour + heure saisis → instant de la livraison ; null si l'un des deux est invalide. */
export function parsePickupAt(day: string, time: string): Date | null {
  const dayStart = parseDay(day);
  const match = TIME_PATTERN.exec(time);
  if (!dayStart || !match) return null;
  return new Date(dayStart.getTime() + Number(match[1]) * HOUR_MS + Number(match[2]) * 60_000);
}

export interface BookingWindow {
  pickupAt: Date;
  /** Retour : exactement `slots` tranches de 24 h après la livraison, donc à la MÊME heure (RM-06). */
  returnAt: Date;
}

/** Fenêtre d'une demande : null si la date ou l'heure est invalide. */
export function bookingWindow(day: string, time: string, slots: number): BookingWindow | null {
  const pickupAt = parsePickupAt(day, time);
  if (!pickupAt || !Number.isInteger(slots) || slots < 1) return null;
  return { pickupAt, returnAt: plannedReturn(pickupAt, slots) };
}

/**
 * Premier instant de livraison proposé par le calendrier, SEULEMENT s'il contraint la journée (RM-49 : une robe rendue le 28 à 10 h
 * redevient livrable le 29 à 10 h). Un jour entièrement libre propose minuit, ce qui n'a aucun sens pour la cliente : null.
 */
export function constrainedPickupFrom(day: Date, pickupFrom: Date | null): Date | null {
  if (!pickupFrom) return null;
  return pickupFrom.getTime() > startOfDay(day).getTime() ? pickupFrom : null;
}

/** Heure proposée dans le formulaire : 10 h, ou plus tard si la remise en disponibilité l'impose, ou plus tôt si la location suivante l'impose (« HH:MM »). */
export function suggestedPickupTime(day: Date, pickupFrom: Date | null, pickupTo: Date | null = null): string {
  const dayStart = startOfDay(day).getTime();
  const defaultInstant = dayStart + DEFAULT_PICKUP_HOUR * HOUR_MS;
  const constrained = constrainedPickupFrom(day, pickupFrom);
  const afterMin = constrained ? Math.max(constrained.getTime(), defaultInstant) : defaultInstant;
  // La location suivante peut imposer une heure limite (latestPickupInstant) : on ne propose jamais une heure qu'elle refuserait.
  const instant = pickupTo ? Math.min(afterMin, pickupTo.getTime()) : afterMin;
  // Garde-fou : jamais au-delà de la fin du jour.
  return formatTimeInput(new Date(Math.min(instant, dayStart + DAY_MS - 60_000)));
}
