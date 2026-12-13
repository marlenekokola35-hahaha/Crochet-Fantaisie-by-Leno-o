// Vidéos et liens (lot D) : emplacements, limites, libellés et adresses des routes. Une seule source, lue par le navigateur et par le serveur.

export const VIDEO_SLOTS = ['HOME_HERO', 'HOME_GALLERY', 'DRESS', 'CREATION'] as const;
export type VideoSlotValue = (typeof VIDEO_SLOTS)[number];

export const VIDEO_SOURCES = ['UPLOAD', 'LINK'] as const;
export type VideoSourceValue = (typeof VIDEO_SOURCES)[number];

export const VIDEO_SLOT_LABELS: Record<VideoSlotValue, string> = {
  HOME_HERO: 'Fond du haut de l’accueil',
  HOME_GALLERY: 'Vidéos de l’accueil',
  DRESS: 'Fiche d’une robe',
  CREATION: 'Commande de création',
};

export const VIDEO_SLOT_HELP: Record<VideoSlotValue, string> = {
  HOME_HERO: 'Un fichier vidéo court, joué sans son en boucle derrière le titre. La première de la liste est affichée.',
  HOME_GALLERY: 'Un bloc « Nos vidéos » sous la collection, avec des fichiers ou des liens (TikTok, YouTube, Instagram). Il n’apparaît que s’il y a au moins une vidéo publiée.',
  DRESS: 'Sur la fiche de la robe : « la robe portée ». Fichier ou lien.',
  CREATION: 'La vidéo de la tenue terminée, à envoyer à la cliente. Jamais visible sur le site.',
};

export const VIDEO_TITLE_MAX = 120;
/** Combien de vidéos publiées par emplacement : au-delà, la page devient lourde sur un téléphone. */
export const VIDEO_LIMITS: Record<VideoSlotValue, number> = { HOME_HERO: 3, HOME_GALLERY: 8, DRESS: 4, CREATION: 3 };

/** Fichier vidéo envoyé chez Cloudinary : le plan gratuit refuse au-delà de 100 Mo (voir MAX_VIDEO_BYTES) ; on conseille bien moins. */
export const VIDEO_UPLOAD_ADVICE = 'Vidéo courte (30 secondes ou moins) : WebM, MP4 ou MOV, 100 Mo au maximum. Pour une vidéo plus longue, colle plutôt son lien TikTok ou YouTube.';

export const ADMIN_VIDEOS_PATH = '/admin/videos';
export const ADMIN_VIDEOS_API_PATH = '/api/v1/admin/videos';
export const ADMIN_VIDEO_LINK_API_PATH = '/api/v1/admin/video-link';
