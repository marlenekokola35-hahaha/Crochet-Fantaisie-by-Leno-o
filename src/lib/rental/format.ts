// Affichage des dates de location en français. Le fuseau est Africa/Abidjan (UTC+0 toute l'année, CDC §9.4) : l'heure affichée est
// l'heure stockée, mais on passe par le fuseau pour rester juste si l'hébergement change.
const TIME_ZONE = 'Africa/Abidjan';

const dayFormat = new Intl.DateTimeFormat('fr-FR', { timeZone: TIME_ZONE, day: 'numeric', month: 'long', year: 'numeric' });
const shortDayFormat = new Intl.DateTimeFormat('fr-FR', { timeZone: TIME_ZONE, day: 'numeric', month: 'long' });
const monthFormat = new Intl.DateTimeFormat('fr-FR', { timeZone: TIME_ZONE, month: 'long', year: 'numeric' });
const hourFormat = new Intl.DateTimeFormat('fr-FR', { timeZone: TIME_ZONE, hour: 'numeric', minute: '2-digit', hourCycle: 'h23' });

/** 29 novembre 2026 */
export const formatDay = (date: Date): string => dayFormat.format(date);
/** 29 novembre */
export const formatShortDay = (date: Date): string => shortDayFormat.format(date);
/** novembre 2026 */
export const formatMonth = (date: Date): string => monthFormat.format(date);

/** 10 h, 10 h 30 */
export function formatHour(date: Date): string {
  const parts = hourFormat.formatToParts(date);
  const hour = parts.find((part) => part.type === 'hour')?.value ?? '0';
  const minute = parts.find((part) => part.type === 'minute')?.value ?? '00';
  return minute === '00' ? `${Number(hour)} h` : `${Number(hour)} h ${minute}`;
}
