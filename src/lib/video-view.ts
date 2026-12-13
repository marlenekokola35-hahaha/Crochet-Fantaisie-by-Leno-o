import { cloudinaryVideoPoster, cloudinaryVideoUrl } from '@/lib/cloudinary-url';
import { embedUrlFor, providerLabel, safeExternalHref } from '@/lib/video-link';

// Ce qu'une vidéo devient pour l'affichage (lot D). Fonction PURE : le serveur l'appelle pour construire ce qui part au navigateur, qui ne reçoit
// jamais l'adresse brute d'un lien ni un identifiant non vérifié. Une vidéo dont l'adresse ne passe pas les contrôles est RETIRÉE (null), jamais affichée de travers.

export interface VideoRow {
  id: string;
  title: string;
  source: string;
  provider: string;
  url: string;
  externalId: string | null;
}

export interface PublicVideo {
  id: string;
  title: string;
  /** Fichier envoyé : lu par la balise vidéo. */
  src: string | null;
  poster: string | null;
  /** Lecteur intégré (YouTube, TikTok, Instagram) : chargé seulement après un geste de la visiteuse. */
  embedUrl: string | null;
  /** Lien ordinaire : ouvert dans un nouvel onglet. */
  href: string | null;
  /** « CLOUDINARY », « YOUTUBE », « TIKTOK », « INSTAGRAM » ou « OTHER » : sert à choisir la forme du lecteur (vertical pour TikTok et Instagram). */
  provider: string;
  providerName: string;
}

/** Une vidéo de NOTRE Cloudinary, en https : le navigateur ne lira jamais autre chose dans une balise vidéo. */
function isCloudinaryVideoUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' && parsed.hostname === 'res.cloudinary.com' && parsed.pathname.includes('/video/upload/');
  } catch {
    return false;
  }
}

export function toPublicVideo(row: VideoRow, width = 960): PublicVideo | null {
  if (row.source === 'UPLOAD') {
    if (!isCloudinaryVideoUrl(row.url)) return null;
    return { id: row.id, title: row.title, src: cloudinaryVideoUrl(row.url, width), poster: cloudinaryVideoPoster(row.url, width), embedUrl: null, href: null, provider: 'CLOUDINARY', providerName: providerLabel('CLOUDINARY') };
  }
  const embedUrl = embedUrlFor(row.provider, row.externalId);
  const href = safeExternalHref(row.url);
  if (!embedUrl && !href) return null;
  return { id: row.id, title: row.title, src: null, poster: null, embedUrl, href, provider: row.provider, providerName: providerLabel(row.provider, row.url) };
}

export function toPublicVideos(rows: readonly VideoRow[], width = 960): PublicVideo[] {
  return rows.flatMap((row) => {
    const video = toPublicVideo(row, width);
    return video ? [video] : [];
  });
}
