// Titre des pages légales : grandes capitales, avec un petit mot en italique minuscule (« POLITIQUE de CONFIDENTIALITÉ »).
// Fonction PURE (rendue par components/shop/LegalHeader.tsx) : le même titre est toujours découpé au même endroit.

export interface TitlePart {
  text: string;
  /** Mot de liaison rendu en italique minuscule. */
  accent: boolean;
}

// Mots de liaison courants. Jamais le premier mot du titre (« La politique… » reste en capitales).
const CONNECTORS = new Set(['de', 'du', 'des', 'et', 'ou', 'la', 'le', 'les', 'mes', 'mon', 'ma', 'vos', 'votre', 'sur', 'en', 'au', 'aux', 'à']);

/**
 * Découpe un titre en segments. Sans mot de liaison, un titre de deux mots ou plus met son dernier mot en italique
 * (« MENTIONS légales ») ; un titre d'un seul mot reste en capitales (« CRÉDITS »).
 */
export function splitLegalTitle(title: string): TitlePart[] {
  const words = title.trim().split(/\s+/).filter(Boolean);
  if (words.length < 2) return words.length ? [{ text: words[0]!, accent: false }] : [];

  let accented = new Set(words.flatMap((word, index) => (index > 0 && CONNECTORS.has(word.toLowerCase()) ? [index] : [])));
  if (accented.size === 0) accented = new Set([words.length - 1]);

  const parts: TitlePart[] = [];
  words.forEach((word, index) => {
    const accent = accented.has(index);
    const last = parts[parts.length - 1];
    if (last && last.accent === accent) last.text += ` ${word}`;
    else parts.push({ text: parts.length ? ` ${word}` : word, accent });
  });
  return parts;
}
