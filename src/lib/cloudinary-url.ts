/** Insère une transformation Cloudinary dans une URL déjà stockée (miniature, recadrage…). */
export function cloudinaryTransform(url: string, transformation: string): string {
  const marker = '/image/upload/';
  const index = url.indexOf(marker);
  if (index === -1) return url;
  const cut = index + marker.length;
  return `${url.slice(0, cut)}${transformation}/${url.slice(cut)}`;
}

/** Miniature carrée, format et qualité choisis automatiquement par Cloudinary. */
export function cloudinaryThumbnail(url: string, size = 240): string {
  return cloudinaryTransform(url, `c_fill,w_${size},h_${size},f_auto,q_auto`);
}

// --- Vidéos (lot D) -------------------------------------------------------------------------------------------------------------------
// Une vidéo envoyée depuis un téléphone peut être en 4K : on la fait livrer plus légère (largeur bornée, qualité automatique), sans toucher au fichier d'origine.

const VIDEO_MARKER = '/video/upload/';

function insertVideoTransformation(url: string, transformation: string): string {
  const index = url.indexOf(VIDEO_MARKER);
  if (index === -1) return url;
  const cut = index + VIDEO_MARKER.length;
  return `${url.slice(0, cut)}${transformation}/${url.slice(cut)}`;
}

/** Vidéo livrée avec une largeur maximale et une qualité automatique (Cloudinary ne l'agrandit jamais). Autre adresse : renvoyée telle quelle. */
export function cloudinaryVideoUrl(url: string, maxWidth = 960): string {
  return insertVideoTransformation(url, `c_limit,w_${maxWidth},q_auto`);
}

/** Première image de la vidéo, en JPEG : sert d'affiche avant la lecture et quand le mouvement est réduit. */
export function cloudinaryVideoPoster(url: string, width = 960): string {
  const transformed = insertVideoTransformation(url, `so_0,c_limit,w_${width},f_jpg,q_auto`);
  return transformed === url ? url : transformed.replace(/\.[A-Za-z0-9]{2,5}(?=$|\?)/, '.jpg');
}
