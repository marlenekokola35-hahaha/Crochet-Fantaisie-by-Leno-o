// Type de pièce (v0.47) : robe, chemise ou ensemble. Sert aux pastilles de la page collection et de l'accueil, et au formulaire de l'admin.
export const GARMENTS = ['DRESS', 'SHIRT', 'SET'] as const;
export type Garment = (typeof GARMENTS)[number];

export const GARMENT_LABEL: Record<Garment, string> = { DRESS: 'Robe', SHIRT: 'Chemise', SET: 'Ensemble' };

export const isGarment = (value: unknown): value is Garment => typeof value === 'string' && (GARMENTS as readonly string[]).includes(value);
