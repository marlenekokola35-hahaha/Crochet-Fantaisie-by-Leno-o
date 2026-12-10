// Aides de mise en page du contrat PDF (RM-38). Pures : la mesure d'un texte est passée en argument (pdf-lib en production, un compteur en test).

/**
 * Les polices standard du PDF (Helvetica) n'encodent que le jeu WinAnsi : un caractère hors de ce jeu (espace fine insécable des montants
 * formatés en français U+202F, flèches, tirets exotiques, emoji) FAIT ÉCHOUER l'écriture. On remplace ces caractères avant d'écrire.
 */
const REPLACEMENTS: Record<string, string> = {
  '\u202f': ' ',
  '\u00a0': ' ',
  '\u2009': ' ',
  '\u2007': ' ',
  '\u2192': '->',
  '\u2190': '<-',
  '\u2011': '-',
  '\u2212': '-',
  '\u2022': '-',
  '\u2713': 'x',
  '\u2264': '<=',
  '\u2265': '>=',
};

// Caractères WinAnsi hors ASCII imprimable et Latin-1 : ceux de la plage 0x80-0x9F de Windows-1252.
const WIN_ANSI_EXTRAS = new Set('€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ');

export function toPdfSafe(text: string): string {
  let out = '';
  for (const char of text.replace(/\r\n?/g, '\n')) {
    const mapped = REPLACEMENTS[char] ?? char;
    for (const piece of mapped) {
      const code = piece.codePointAt(0) as number;
      const printable = piece === '\n' || (code >= 0x20 && code <= 0x7e) || (code >= 0xa1 && code <= 0xff) || WIN_ANSI_EXTRAS.has(piece);
      out += printable ? piece : '?';
    }
  }
  return out;
}

/** Retour à la ligne par mots ; un mot plus long qu'une ligne est coupé. `measure` donne la largeur d'un texte. */
export function wrapText(text: string, maxWidth: number, measure: (value: string) => number): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split('\n')) {
    const words = paragraph.split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push('');
      continue;
    }
    let current = '';
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (measure(candidate) <= maxWidth) {
        current = candidate;
        continue;
      }
      if (current) lines.push(current);
      current = word;
      while (measure(current) > maxWidth && current.length > 1) {
        let cut = current.length - 1;
        while (cut > 1 && measure(current.slice(0, cut)) > maxWidth) cut -= 1;
        lines.push(current.slice(0, cut));
        current = current.slice(cut);
      }
    }
    lines.push(current);
  }
  return lines;
}
