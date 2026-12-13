import { parseVideoLink, type VideoLinkParse } from '@/lib/video-link';

// Résolution des liens COURTS de TikTok (lot D). Le bouton « Partager » de l'application donne presque toujours un lien court
// (vm.tiktok.com/ZM…), dont l'identifiant de la vidéo n'est connu qu'après une redirection que seul un serveur peut suivre.
//
// Garde-fous (c'est le seul endroit où le serveur ouvre une adresse donnée par une utilisatrice) :
//  - on ne contacte QUE les hôtes de TikTok listés ci-dessous, en https, sans port ni identifiant ;
//  - les redirections sont suivies À LA MAIN, une par une, et l'hôte de CHAQUE étape est revérifié (jamais de redirection vers un autre site) ;
//  - au plus trois étapes, six secondes en tout, et le corps de la réponse n'est jamais lu ;
//  - le résultat passe par le même analyseur que tout lien collé : seul un identifiant à chiffres sort d'ici.

const ALLOWED_HOSTS = new Set(['vm.tiktok.com', 'vt.tiktok.com', 'www.tiktok.com', 'tiktok.com', 'm.tiktok.com']);
const MAX_HOPS = 3;
const TOTAL_TIMEOUT_MS = 6000;
const USER_AGENT = 'Mozilla/5.0 (compatible; CrochetFantaisie/1.0; +https://crochetfantaisie.com)';

export const SHORT_LINK_FAILURE = 'Impossible de lire ce lien court TikTok pour le moment. Ouvre la vidéo dans TikTok, touche « Partager », puis « Copier le lien » ; ou colle l’adresse complète de la vidéo.';

function isAllowedTarget(url: URL): boolean {
  return url.protocol === 'https:' && url.username === '' && url.password === '' && url.port === '' && ALLOWED_HOSTS.has(url.hostname.toLowerCase());
}

/** Suit un lien court TikTok et renvoie le résultat de l'analyse du lien complet. Ne lève jamais : un échec devient `{ kind: 'error' }`. */
export async function resolveShortTikTokLink(shortUrl: string, fetchImpl: typeof fetch = fetch): Promise<VideoLinkParse> {
  let current: URL;
  try {
    current = new URL(shortUrl);
  } catch {
    return { kind: 'error', message: SHORT_LINK_FAILURE };
  }
  const deadline = Date.now() + TOTAL_TIMEOUT_MS;

  for (let hop = 0; hop <= MAX_HOPS; hop += 1) {
    if (!isAllowedTarget(current)) return { kind: 'error', message: SHORT_LINK_FAILURE };
    const remaining = deadline - Date.now();
    if (remaining <= 0) return { kind: 'error', message: SHORT_LINK_FAILURE };

    // Cette étape est-elle déjà un lien complet ? Alors on s'arrête là, sans réseau.
    const direct = parseVideoLink(current.toString());
    if (direct.kind === 'ok') return direct;

    let response: Response;
    try {
      response = await fetchImpl(current.toString(), {
        method: 'GET',
        redirect: 'manual',
        headers: { 'User-Agent': USER_AGENT, Accept: 'text/html' },
        signal: AbortSignal.timeout(Math.min(remaining, TOTAL_TIMEOUT_MS)),
      });
    } catch {
      return { kind: 'error', message: SHORT_LINK_FAILURE };
    }
    // Le corps n'est jamais lu : on libère la connexion.
    void response.body?.cancel().catch(() => undefined);

    const location = response.headers.get('location');
    if (response.status < 300 || response.status >= 400 || !location) return { kind: 'error', message: SHORT_LINK_FAILURE };
    try {
      current = new URL(location, current);
    } catch {
      return { kind: 'error', message: SHORT_LINK_FAILURE };
    }
  }
  return { kind: 'error', message: SHORT_LINK_FAILURE };
}

/**
 * Analyse un lien collé, en résolvant au besoin un lien court TikTok. `kind: 'short'` ne sort jamais d'ici : c'est soit `ok`, soit `error`.
 */
export async function resolveVideoLink(input: string, fetchImpl: typeof fetch = fetch): Promise<Exclude<VideoLinkParse, { kind: 'short' }>> {
  const parsed = parseVideoLink(input);
  if (parsed.kind !== 'short') return parsed;
  const resolved = await resolveShortTikTokLink(parsed.url, fetchImpl);
  if (resolved.kind === 'ok' && resolved.link.provider !== 'TIKTOK') return { kind: 'error', message: SHORT_LINK_FAILURE };
  return resolved.kind === 'short' ? { kind: 'error', message: SHORT_LINK_FAILURE } : resolved;
}
