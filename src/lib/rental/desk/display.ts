import { formatDay, formatHour, formatShortDay } from '../format';

// Affichage et saisie du back-office : petites fonctions pures partagées par les écrans (serveur et navigateur).

/** « jeudi 12 mars à 10 h 00 » */
export const dateTime = (iso: string): string => {
  const date = new Date(iso);
  return `${formatDay(date)} à ${formatHour(date)}`;
};

/** « 12 mars, 10 h 00 » : court, pour les listes et la chronologie. */
export const shortDateTime = (iso: string): string => {
  const date = new Date(iso);
  return `${formatShortDay(date)}, ${formatHour(date)}`;
};

/** Montant saisi (« 12 500 », « 12500 ») → entier de FCFA ; null si vide ou invalide (jamais 0 par défaut). */
export function parseAmount(value: string): number | null {
  const compact = value.replace(/[\s\u00a0\u202f]/g, '');
  if (!/^\d{1,9}$/.test(compact)) return null;
  return Number(compact);
}

/** Valeur d'un champ date (AAAA-MM-JJ) pour aujourd'hui, jour UTC (Bouaké = UTC+0). */
export const todayInputValue = (now: Date = new Date()): string => now.toISOString().slice(0, 10);

/** Accord au pluriel d'un libellé (« 1 jour », « 2 jours »). */
export const plural = (count: number, one: string, many: string): string => (count > 1 ? many : one);
