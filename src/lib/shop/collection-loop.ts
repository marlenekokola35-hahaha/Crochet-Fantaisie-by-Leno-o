// Grille « boucle » de l'accueil (v0.47) : chaque robe n'y existe qu'une fois. La grille se répète à l'infini en glissant, avec une période plus grande
// que l'écran : une même robe n'apparaît jamais deux fois en même temps. Fonctions pures : testées sans navigateur.
export interface LoopLayout {
  tileWidth: number;
  tileHeight: number;
  /** Largeur et hauteur de la période (px). */
  width: number;
  height: number;
  /** Position de départ de chaque robe dans la période. */
  cells: Array<{ x: number; y: number }>;
}

/** Remet `value` dans l'intervalle [min, max[ (le modulo ne rend jamais de négatif). */
export const wrap = (value: number, min: number, max: number): number => ((((value - min) % (max - min)) + (max - min)) % (max - min)) + min;

/** Hauteur de la zone de texte et des boutons sous la photo d'une carte (px). */
export const CARD_INFO_HEIGHT = 160;

export function computeLoopLayout(count: number, viewportWidth: number, viewportHeight: number): LoopLayout {
  const mobile = viewportWidth < 860;
  const gap = mobile ? 14 : 24;
  const tileWidth = mobile ? 150 : Math.min(230, Math.round(viewportWidth / 6.5));
  const tileHeight = Math.round((tileWidth * 5) / 4) + CARD_INFO_HEIGHT;
  const minWidth = viewportWidth + tileWidth + gap;
  const minHeight = viewportHeight + tileHeight + gap;
  if (count <= 0) return { tileWidth, tileHeight, width: minWidth, height: minHeight, cells: [] };
  const columns = Math.max(1, Math.round(Math.sqrt((count * minWidth) / minHeight)));
  const rows = Math.ceil(count / columns);
  const width = Math.max(minWidth, columns * (tileWidth + gap));
  const height = Math.max(minHeight, rows * (tileHeight + gap));
  const cellWidth = width / columns;
  const cellHeight = height / rows;
  const spreadX = Math.max(0, cellWidth - tileWidth - gap) / 2;
  const spreadY = Math.max(0, cellHeight - tileHeight - gap) / 2;
  const jitter = (seed: number) => Math.sin(seed * 91.7) * 0.8; // décalage fixe (pas de hasard) : même grille à chaque affichage
  const cells = Array.from({ length: count }, (_, index) => ({
    x: ((index % columns) + 0.5) * cellWidth - tileWidth / 2 + jitter(index + 1) * spreadX,
    y: (Math.floor(index / columns) + 0.5) * cellHeight - tileHeight / 2 + jitter(index + 7) * spreadY,
  }));
  return { tileWidth, tileHeight, width, height, cells };
}
