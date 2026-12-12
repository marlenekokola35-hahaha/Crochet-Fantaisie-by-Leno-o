/** Résumé pour une méta-description : espaces réduits, coupé proprement entre deux mots (≈ 155 caractères). */
export function summarize(text: string, max = 155): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).replace(/[\s,;:.!?-]+$/, '')}…`;
}

/** Accepte un domaine nu ou une URL complète, et renvoie l'origine avec protocole. */
export function normalizeSiteUrl(siteUrl: string): string {
  const value = siteUrl.trim();
  const withProtocol = /^[a-z][a-z\d+.-]*:\/\//i.test(value) ? value : `https://${value}`;
  const parsed = new URL(withProtocol);
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('NEXT_PUBLIC_SITE_URL doit utiliser http ou https');
  }
  return parsed.origin;
}

/**
 * Version tolérante de `normalizeSiteUrl` : null si l'adresse est absente, vide ou inutilisable. Ne lève jamais.
 * À utiliser partout où l'on LIT `NEXT_PUBLIC_SITE_URL` : une valeur saisie sans protocole (« exemple.com ») ou mal formée
 * ne doit jamais faire échouer le build (un `new URL('exemple.com')` brut fait planter le prérendu de toutes les pages).
 */
export function tryNormalizeSiteUrl(siteUrl: string | null | undefined): string | null {
  if (!siteUrl || !siteUrl.trim()) return null;
  try {
    return normalizeSiteUrl(siteUrl);
  } catch {
    return null;
  }
}

/** Adresse absolue, ou null si l'adresse du site n'est pas configurée (on n'invente pas de domaine). */
export function absoluteUrl(path: string, siteUrl: string | undefined = process.env.NEXT_PUBLIC_SITE_URL): string | null {
  const base = tryNormalizeSiteUrl(siteUrl);
  if (!base) return null;
  return new URL(path, `${base}/`).toString();
}

/** Origine du site (sans « / » final). Adresse absente ou inutilisable : null en production, repli local ailleurs. */
export function siteBaseUrl(siteUrl: string | undefined = process.env.NEXT_PUBLIC_SITE_URL, nodeEnv: string | undefined = process.env.NODE_ENV): string | null {
  const configured = tryNormalizeSiteUrl(siteUrl);
  if (configured) return configured;
  return nodeEnv === 'production' ? null : 'http://localhost:3000';
}
export function googleVerificationToken(value: string | undefined): string | null { return value && /^[A-Za-z0-9_-]{10,100}$/.test(value) ? value : null; }
