// Robes réelles du lancement (CDC §17.3, cinq robes prévues). À REMPLIR avec les informations et les photos de Leno'o.
// Le seed les crée au déploiement ; une robe déjà en base n'est jamais écrasée (voir prisma/seed.ts).
//
// Photos : déposer les fichiers dans `public/robes/<slug>/` (1.webp, 2.webp…) et les lister dans `images` (chemin commençant par `/robes/`).
// Prix en FCFA, entiers. Un prix inconnu = `null` : la fiche affiche alors « Tarif à confirmer » (RM-03), jamais 0.
// Exemple de forme (à copier, puis supprimer l'exemple) :
//
// {
//   reference: 'R001',                      // unique, jamais réutilisée
//   slug: 'robe-emeraude',                  // adresse /robe/robe-emeraude : minuscules, chiffres, tirets
//   name: 'Émeraude',
//   description: 'Robe courte en crochet vert, perles et franges.',
//   characteristics: ['Crochet main', 'Perles', 'Franges'],
//   careInstructions: 'Pressing à la charge de la cliente.',
//   occasions: ['Anniversaire', 'Soirée'],
//   price24h: null, pricePerExtraDay: null, depositAmount: null, replacementValue: null,
//   sizes: [{ size: '38', measurements: { poitrine: 88, taille: 68, hanches: 94 }, isAdjustable: false }],
//   images: [{ src: '/robes/robe-emeraude/1.webp', alt: 'Robe Émeraude vue de face' }],
//   published: false,                       // true = visible sur le site dès le déploiement
//   isFeatured: false,
// }

export interface SeedDressSize {
  size: string;
  measurements: { poitrine?: number; taille?: number; hanches?: number; longueur?: number };
  isAdjustable: boolean;
}

export interface SeedDress {
  reference: string;
  slug: string;
  name: string;
  description: string;
  characteristics: string[];
  careInstructions: string | null;
  occasions: string[];
  price24h: number | null;
  pricePerExtraDay: number | null;
  depositAmount: number | null;
  replacementValue: number | null;
  sizes: SeedDressSize[];
  images: Array<{ src: string; alt: string }>;
  published: boolean;
  isFeatured: boolean;
}

export const CATALOG_DRESSES: readonly SeedDress[] = [];
