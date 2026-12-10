// Position de livraison capturée par le bouton GPS de la demande de réservation
// (plan maj 8, étape 5 « Maj 7 »). Module pur, sans dépendance : utilisable dans le navigateur
// comme sur le serveur.
//
// Ce sont des données personnelles : ne jamais les afficher publiquement, ne jamais les mettre
// dans les données structurées (JSON-LD) ni dans l'analytique.

export interface DeliveryPosition {
  latitude: number;
  longitude: number;
}

export type DeliveryPositionIssue = 'incomplete' | 'not_a_number' | 'out_of_range';

export type DeliveryPositionResult =
  | { ok: true; position: DeliveryPosition | null }
  | { ok: false; reason: DeliveryPositionIssue };

/** Messages affichés à la cliente (vouvoiement, CDC §14.1-28). `missing` : GPS exigé mais absent. */
export const DELIVERY_POSITION_MESSAGES: Record<DeliveryPositionIssue | 'missing', string> = {
  missing: "Appuyez sur « Utiliser ma position » pour que nous retrouvions votre adresse.",
  incomplete: "La position est incomplète. Appuyez de nouveau sur « Utiliser ma position ».",
  not_a_number: "La position reçue n'est pas valable. Appuyez de nouveau sur « Utiliser ma position ».",
  out_of_range: "La position reçue n'est pas valable. Appuyez de nouveau sur « Utiliser ma position ».",
};

/** Six décimales : environ 10 cm, bien au-delà de la précision d'un téléphone. */
const STORED_DECIMALS = 6;
/** Affichage à l'écran : quatre décimales (environ 11 m). */
const DISPLAYED_DECIMALS = 4;

const DECIMAL_NUMBER = /^-?\d+(\.\d+)?$/;

function toNumber(value: unknown): number | null | 'invalid' {
  if (value === null || value === undefined) return null;
  if (typeof value === 'number') return Number.isFinite(value) ? value : 'invalid';
  if (typeof value === 'string') {
    const trimmed = value.trim().replace(',', '.');
    if (trimmed === '') return null;
    if (!DECIMAL_NUMBER.test(trimmed)) return 'invalid';
    const parsed = Number(trimmed);
    return Number.isFinite(parsed) ? parsed : 'invalid';
  }
  return 'invalid';
}

function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  // « + 0 » transforme -0 en 0.
  return Math.round(value * factor) / factor + 0;
}

export function isValidLatitude(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= -90 && value <= 90;
}

export function isValidLongitude(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= -180 && value <= 180;
}

/**
 * Lit la paire latitude / longitude d'une demande.
 * - les deux absentes (null, undefined, chaîne vide) : `ok` avec `position: null` (à l'appelant d'exiger ou non) ;
 * - une seule présente : `incomplete` ;
 * - pas un nombre : `not_a_number` ; hors bornes : `out_of_range`.
 * Les chaînes sont acceptées (champs de formulaire), virgule décimale comprise.
 */
export function parseDeliveryPosition(latitude: unknown, longitude: unknown): DeliveryPositionResult {
  const lat = toNumber(latitude);
  const lng = toNumber(longitude);
  if (lat === 'invalid' || lng === 'invalid') return { ok: false, reason: 'not_a_number' };
  if (lat === null && lng === null) return { ok: true, position: null };
  if (lat === null || lng === null) return { ok: false, reason: 'incomplete' };
  if (!isValidLatitude(lat) || !isValidLongitude(lng)) return { ok: false, reason: 'out_of_range' };
  return {
    ok: true,
    position: { latitude: roundTo(lat, STORED_DECIMALS), longitude: roundTo(lng, STORED_DECIMALS) },
  };
}

/** « 7.6900, -5.0300 » : ce que la cliente voit à l'écran après la capture. */
export function formatPositionForDisplay(position: DeliveryPosition): string {
  const format = (value: number): string => {
    const text = roundTo(value, DISPLAYED_DECIMALS).toFixed(DISPLAYED_DECIMALS);
    return /^-0\.0+$/.test(text) ? text.slice(1) : text;
  };
  return `${format(position.latitude)}, ${format(position.longitude)}`;
}

/** Lien « Ouvrir dans la carte » (schéma d'URL officiel de Google Maps). À n'afficher que dans l'admin ou à la cliente elle-même. */
export function mapsUrl(position: DeliveryPosition): string {
  return `https://www.google.com/maps/search/?api=1&query=${position.latitude},${position.longitude}`;
}

/** Codes de `GeolocationPositionError.code` : 1 refusée, 2 indisponible, 3 trop longue. */
export function geolocationErrorMessage(code: number | undefined): string {
  switch (code) {
    case 1:
      return "La position est bloquée. Autorisez-la dans les réglages du navigateur, puis réessayez, ou indiquez précisément votre adresse.";
    case 2:
      return "Position introuvable. Activez le GPS de votre téléphone ou sortez à l'air libre, puis réessayez.";
    case 3:
      return "La recherche de la position a pris trop de temps. Réessayez.";
    default:
      return "Impossible d'obtenir votre position pour le moment.";
  }
}
