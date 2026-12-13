// Textes des vidéos du site public (lot D). Le site s'adresse aux clientes en « vous ».

export const VIDEOS_CONTENT = {
  dressTitle: 'La robe portée',
  playLabel: 'Lire la vidéo',
  openLabel: (provider: string) => `Voir la vidéo sur ${provider}`,
  /** Affiché AVANT le chargement du lecteur : le clic est le geste par lequel la visiteuse accepte de le charger (aucun cookie tiers avant). */
  thirdPartyNotice: (provider: string) => `Cette vidéo est hébergée par ${provider}. En la lisant, vous chargez son lecteur, qui peut déposer ses propres cookies.`,
  fileFallback: 'Votre navigateur ne sait pas lire cette vidéo.',
} as const;
