// Liens vidéo collés depuis le téléphone (lot D). Fonctions PURES, partagées par le navigateur (retour immédiat dans le formulaire) et par le
// serveur (qui revalide toujours : le navigateur n'est jamais cru).
//
// Trois lecteurs sont intégrables, et ils sont NOMMÉS dans la politique de sécurité (config/security-headers.mjs, `frame-src`) :
//   YouTube (version sans cookie youtube-nocookie.com), TikTok et Instagram.
// Tout autre lien (Facebook, Vimeo, un site…) est enregistré mais s'ouvre dans un nouvel onglet : il n'est jamais intégré, parce qu'un joker
// dans `frame-src` ouvrirait le site à n'importe quel cadre. Aucune adresse intégrée n'est jamais construite à partir du texte saisi :
// seulement à partir d'un identifiant qui a passé un motif strict.

export const VIDEO_LINK_PROVIDERS = ['YOUTUBE', 'TIKTOK', 'INSTAGRAM', 'OTHER'] as const;
export type VideoLinkProvider = (typeof VIDEO_LINK_PROVIDERS)[number];

/** Origines des lecteurs intégrables. Recopiées dans `config/security-headers.mjs` ; tests/unit/csp.test.ts vérifie qu'elles restent identiques. */
export const VIDEO_EMBED_ORIGINS = ['https://www.youtube-nocookie.com', 'https://www.tiktok.com', 'https://www.instagram.com'] as const;

export const VIDEO_LINK_MAX_LENGTH = 2000;

export interface ParsedVideoLink {
  provider: VideoLinkProvider;
  /** YouTube : 11 caractères. TikTok : chiffres. Instagram : « reel/Cxyz123 ». Absent pour un lien ordinaire. */
  externalId: string | null;
  /** Adresse nettoyée (sans suivi, sans paramètres inutiles), toujours en https. */
  canonicalUrl: string;
  embeddable: boolean;
}

export type VideoLinkParse =
  | { kind: 'ok'; link: ParsedVideoLink }
  /** Lien court TikTok (vm.tiktok.com, vt.tiktok.com, tiktok.com/t/…) : l'identifiant n'est connu qu'après redirection, que seul le serveur suit. */
  | { kind: 'short'; url: string }
  | { kind: 'error'; message: string };

const YOUTUBE_HOSTS = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtube-nocookie.com', 'www.youtube-nocookie.com']);
const TIKTOK_HOSTS = new Set(['tiktok.com', 'www.tiktok.com', 'm.tiktok.com']);
const TIKTOK_SHORT_HOSTS = new Set(['vm.tiktok.com', 'vt.tiktok.com']);
const INSTAGRAM_HOSTS = new Set(['instagram.com', 'www.instagram.com']);

const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;
const TIKTOK_ID = /^\d{8,25}$/;
const TIKTOK_USER = /^@[A-Za-z0-9._]{1,40}$/;
const INSTAGRAM_EXTERNAL = /^(?:reel|p|tv)\/[A-Za-z0-9_-]{5,40}$/;
const TIKTOK_SHORT_CODE = /^[A-Za-z0-9]{4,20}$/;

/** Paramètres de suivi retirés d'un lien ordinaire. */
const TRACKING_PARAMS = /^(?:utm_[a-z]+|fbclid|gclid|igshid|igsh|si|mc_cid|mc_eid|_r|_t|share_app_id|share_link_id|sender_device|is_from_webapp)$/i;

const error = (message: string): VideoLinkParse => ({ kind: 'error', message });
const ok = (link: ParsedVideoLink): VideoLinkParse => ({ kind: 'ok', link });

/** Adresse de la machine locale, d'un réseau privé ou d'une adresse IP : jamais acceptée comme lien. */
export function isPrivateOrIpHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/\.$/, '');
  if (host === '' || host === 'localhost' || !host.includes('.')) return true;
  if (/\.(?:local|localhost|internal|lan|home|corp|intranet)$/.test(host)) return true;
  if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(host)) return true;
  if (host.startsWith('[') || host.includes(':')) return true;
  return false;
}

function toUrl(input: string): URL | null {
  const trimmed = input.trim();
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    return new URL(withScheme);
  } catch {
    return null;
  }
}

function segments(url: URL): string[] {
  return url.pathname.split('/').filter((part) => part !== '');
}

function parseYouTube(url: URL, host: string): VideoLinkParse | null {
  const parts = segments(url);
  let id: string | null = null;
  let shorts = false;
  if (host === 'youtu.be') {
    id = parts[0] ?? null;
  } else if (YOUTUBE_HOSTS.has(host)) {
    const first = parts[0];
    if (first === 'watch') id = url.searchParams.get('v');
    else if (first === 'shorts' || first === 'embed' || first === 'live' || first === 'v') {
      id = parts[1] ?? null;
      shorts = first === 'shorts';
    }
  } else {
    return null;
  }
  if (!id || !YOUTUBE_ID.test(id)) return error('Ce lien YouTube ne mène pas à une vidéo. Ouvre la vidéo, touche « Partager » puis « Copier le lien ».');
  return ok({ provider: 'YOUTUBE', externalId: id, canonicalUrl: shorts ? `https://www.youtube.com/shorts/${id}` : `https://www.youtube.com/watch?v=${id}`, embeddable: true });
}

function parseTikTok(url: URL, host: string): VideoLinkParse | null {
  if (TIKTOK_SHORT_HOSTS.has(host)) {
    const code = segments(url)[0];
    if (!code || !TIKTOK_SHORT_CODE.test(code)) return error('Ce lien TikTok est incomplet. Ouvre la vidéo, touche « Partager » puis « Copier le lien ».');
    return { kind: 'short', url: `https://${host}/${code}` };
  }
  if (!TIKTOK_HOSTS.has(host)) return null;
  const parts = segments(url);
  if (parts[0] === 't' && parts[1] && TIKTOK_SHORT_CODE.test(parts[1])) return { kind: 'short', url: `https://www.tiktok.com/t/${parts[1]}` };
  // Lecteur intégré : /embed/v2/ID ou /embed/ID.
  if (parts[0] === 'embed') {
    const id = parts[1] === 'v2' ? parts[2] : parts[1];
    if (id && TIKTOK_ID.test(id)) return ok({ provider: 'TIKTOK', externalId: id, canonicalUrl: `https://www.tiktok.com/embed/v2/${id}`, embeddable: true });
  }
  // Ancienne forme m.tiktok.com/v/ID.html : renvoyée par certains liens courts.
  const legacy = parts[0] === 'v' ? parts[1]?.replace(/\.html$/, '') : undefined;
  if (legacy && TIKTOK_ID.test(legacy)) return ok({ provider: 'TIKTOK', externalId: legacy, canonicalUrl: `https://www.tiktok.com/embed/v2/${legacy}`, embeddable: true });
  const user = parts[0];
  if (user && TIKTOK_USER.test(user) && parts[1] === 'video' && parts[2] && TIKTOK_ID.test(parts[2])) {
    return ok({ provider: 'TIKTOK', externalId: parts[2], canonicalUrl: `https://www.tiktok.com/${user}/video/${parts[2]}`, embeddable: true });
  }
  return error('Colle le lien d’une vidéo TikTok (touche « Partager » sous la vidéo, puis « Copier le lien »), pas celui d’un profil.');
}

function parseInstagram(url: URL, host: string): VideoLinkParse | null {
  if (!INSTAGRAM_HOSTS.has(host)) return null;
  const parts = segments(url);
  // Formes : /reel/ID, /reels/ID, /p/ID, /tv/ID, et /nom/reel/ID, /nom/p/ID.
  const index = parts.findIndex((part) => part === 'reel' || part === 'reels' || part === 'p' || part === 'tv');
  const kindPart = index === -1 ? undefined : parts[index];
  const id = index === -1 ? undefined : parts[index + 1];
  if (!kindPart || !id) return error('Colle le lien d’un reel ou d’une publication Instagram (touche l’avion en papier, puis « Copier le lien »).');
  const kind = kindPart === 'reels' ? 'reel' : kindPart;
  const externalId = `${kind}/${id}`;
  if (!INSTAGRAM_EXTERNAL.test(externalId)) return error('Ce lien Instagram n’est pas reconnu. Copie-le depuis le bouton « Partager ».');
  return ok({ provider: 'INSTAGRAM', externalId, canonicalUrl: `https://www.instagram.com/${externalId}/`, embeddable: true });
}

function parseOther(url: URL): VideoLinkParse {
  if (url.protocol !== 'https:') return error('Le lien doit commencer par https:// (une adresse en http:// n’est pas acceptée).');
  const clean = new URL(url.toString());
  clean.hash = '';
  for (const key of [...clean.searchParams.keys()]) if (TRACKING_PARAMS.test(key)) clean.searchParams.delete(key);
  return ok({ provider: 'OTHER', externalId: null, canonicalUrl: clean.toString(), embeddable: false });
}

/**
 * Analyse un lien collé. Accepte l'adresse sans « https:// » (« www.tiktok.com/@nom/video/123 »). Ne fait AUCUN accès au réseau.
 */
export function parseVideoLink(input: string): VideoLinkParse {
  const raw = input.trim();
  if (raw === '') return error('Colle le lien de la vidéo.');
  if (raw.length > VIDEO_LINK_MAX_LENGTH) return error('Ce lien est trop long.');
  if (/\s/.test(raw)) return error('Le lien ne doit contenir ni espace ni retour à la ligne : colle uniquement l’adresse.');
  const url = toUrl(raw);
  if (!url) return error('Ce lien n’est pas valide. Copie-le en entier depuis l’application.');
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return error('Le lien doit commencer par https://.');
  if (url.username !== '' || url.password !== '') return error('Ce lien contient un identifiant ou un mot de passe : il est refusé.');
  if (url.port !== '') return error('Ce lien utilise un port particulier : il est refusé.');
  const host = url.hostname.toLowerCase().replace(/\.$/, '');
  if (isPrivateOrIpHost(host)) return error('Ce lien ne mène pas à un site public.');

  return parseYouTube(url, host) ?? parseTikTok(url, host) ?? parseInstagram(url, host) ?? parseOther(url);
}

/** Lecteur intégré d'une vidéo ; `null` si l'identifiant ne passe pas le motif (donnée altérée) ou si le lien n'est pas intégrable. */
export function embedUrlFor(provider: string, externalId: string | null): string | null {
  if (!externalId) return null;
  if (provider === 'YOUTUBE' && YOUTUBE_ID.test(externalId)) return `https://www.youtube-nocookie.com/embed/${externalId}?rel=0&playsinline=1&autoplay=1`;
  if (provider === 'TIKTOK' && TIKTOK_ID.test(externalId)) return `https://www.tiktok.com/embed/v2/${externalId}`;
  if (provider === 'INSTAGRAM' && INSTAGRAM_EXTERNAL.test(externalId)) return `https://www.instagram.com/${externalId}/embed`;
  return null;
}

/** Adresse sûre à mettre dans un lien « Voir la vidéo » : https, sans identifiant, hôte public. `null` sinon. */
export function safeExternalHref(value: string): string | null {
  const parsed = parseVideoLink(value);
  return parsed.kind === 'ok' ? parsed.link.canonicalUrl : null;
}

/** Nom du site pour l'affichage (« YouTube », « TikTok », « Instagram », ou le domaine d'un lien ordinaire). */
export function providerLabel(provider: string, url?: string): string {
  if (provider === 'YOUTUBE') return 'YouTube';
  if (provider === 'TIKTOK') return 'TikTok';
  if (provider === 'INSTAGRAM') return 'Instagram';
  if (provider === 'CLOUDINARY') return 'Fichier envoyé';
  if (url) {
    try {
      return new URL(url).hostname.replace(/^www\./, '');
    } catch {
      /* adresse illisible : libellé générique */
    }
  }
  return 'Lien';
}
