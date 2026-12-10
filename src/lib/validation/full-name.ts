// Règle « nom et prénom complets » de la demande de réservation (plan maj 8, étape 5 « Maj 7 »).
// On garde le champ `fullName` existant : aucune migration. Au moins deux mots, chacun d'au moins
// deux lettres (une initiale seule ne suffit pas), sans chiffres.

export const FULL_NAME_MESSAGE = "Indiquez votre nom et votre prénom (au moins deux mots).";

const MAX_LENGTH = 120;
// Un mot commence par une lettre ; ensuite lettres, accents combinés, apostrophe, point et tiret.
const WORD = /^\p{L}[\p{L}\p{M}'’.-]*$/u;

/** Supprime les espaces en trop (espaces insécables compris) en début, fin et entre les mots. */
export function normalizeFullName(raw: string): string {
  return raw.replace(/[\s\u00A0\u202F]+/g, ' ').trim();
}

function countLetters(word: string): number {
  return (word.match(/\p{L}/gu) ?? []).length;
}

export function isFullName(raw: string): boolean {
  const name = normalizeFullName(raw);
  if (name.length === 0 || name.length > MAX_LENGTH) return false;
  const words = name.split(' ');
  if (words.length < 2) return false;
  return words.every((word) => WORD.test(word) && countLetters(word) >= 2);
}
