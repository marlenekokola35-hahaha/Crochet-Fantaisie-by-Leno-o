// Lettres calligraphiées des titres (maquette de référence, 10 déc. 2026). Fonctions PURES, rendues par components/shop/SwashText.tsx.

/** Le même texte sans accolades (titres de page, métadonnées). */
export const plainSwash = (text: string): string => text.replace(/\{([^{}])\}/g, '$1');

// Lettres qui font une belle capitale calligraphiée ; on évite I et J (trop proches d'un trait) et les lettres accentuées.
const SCRIPT_LETTERS = /^[A-HK-Za-hk-z]$/;

/**
 * Place une lettre calligraphiée (deux pour un titre de 12 lettres ou plus) au milieu des mots les plus longs, jamais en première ni en
 * dernière lettre d'un mot. Déterministe : le même titre est toujours orné au même endroit (rendu serveur et navigateur identiques).
 * Un titre qui a déjà ses accolades est laissé tel quel ; un titre trop court (mots de moins de 4 lettres) reste sans ornement.
 */
export function autoSwash(text: string): string {
  if (/\{[^{}]\}/.test(text)) return text;
  const words = [...text.matchAll(/\p{L}+/gu)].map((match) => ({ start: match.index ?? 0, word: match[0] }));
  const letters = words.reduce((total, entry) => total + entry.word.length, 0);
  const wanted = letters >= 12 ? 2 : 1;
  const candidates = words.filter((entry) => entry.word.length >= 4).sort((a, b) => b.word.length - a.word.length || a.start - b.start);
  const marks: number[] = [];
  for (const { start, word } of candidates) {
    if (marks.length >= wanted) break;
    const middle = Math.floor(word.length / 2);
    for (let offset = 0; offset < word.length; offset += 1) {
      const position = offset % 2 === 0 ? middle + offset / 2 : middle - (offset + 1) / 2;
      if (position <= 0 || position >= word.length - 1) continue;
      if (SCRIPT_LETTERS.test(word[position]!)) {
        marks.push(start + position);
        break;
      }
    }
  }
  if (marks.length === 0) return text;
  marks.sort((a, b) => b - a);
  let result = text;
  for (const index of marks) result = `${result.slice(0, index)}{${result[index]}}${result.slice(index + 1)}`;
  return result;
}
