// Contrôle de la robe au départ et au retour (CDC RM-29, RM-30, objectif 7 : justifier une retenue). Constantes partagées par le
// formulaire (confort) et le serveur (vérité).

/** « 2 à 6 photos de l'état de départ » (RM-29). Le même plafond vaut pour le retour. */
export const MIN_INSPECTION_PHOTOS = 2;
export const MAX_INSPECTION_PHOTOS = 6;
export const INSPECTION_NOTE_MAX = 500;

export type PhotoCountCheck = { ok: true } | { ok: false; message: string };

export function checkPhotoCount(count: number): PhotoCountCheck {
  if (count < MIN_INSPECTION_PHOTOS) return { ok: false, message: `Ajoute au moins ${MIN_INSPECTION_PHOTOS} photos de la robe.` };
  if (count > MAX_INSPECTION_PHOTOS) return { ok: false, message: `${MAX_INSPECTION_PHOTOS} photos au maximum par contrôle.` };
  return { ok: true };
}
