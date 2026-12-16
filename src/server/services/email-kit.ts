// Kit d'e-mail de By Leno'o : charte et briques communes à TOUS les e-mails reçus par Leno'o (réservations, messages des clientes, alertes).
// Fonctions PURES. Mêmes principes que les gabarits de Meëra (bandeau, titre, texte d'aperçu caché, tableau libellé / valeur, boutons,
// pied de page), mais habillés aux couleurs de By Leno'o : bandeau vert #0C2014 avec filet or, fond ivoire, Georgia pour les titres, Arial pour le texte.
// - Tout ce qui vient d'un client est ÉCHAPPÉ avant d'entrer dans le HTML (escapeHtml).
// - L'or champagne n'est qu'un filet décoratif, JAMAIS du texte sur ivoire (2,2:1).
// - Les e-mails gardent un fond clair : lisibilité dans toutes les messageries, mode sombre compris (le site, lui, est vert).
// - Bodoni et Manrope ne se chargent pas dans les messageries : Georgia et Arial, comme les e-mails de réservation.
import { escapeHtml } from '@/server/services/email-templates';

export const EMERALD = '#0C2014';
export const GOLD = '#C5A15B';
export const IVORY = '#F8F5EF';
export const INK = '#2B3A33';
export const MUTED = '#55605A';
export const RULE = '#E4DDD0';
export const SERIF = "Georgia,'Times New Roman',serif";
export const SANS = 'Arial,Helvetica,sans-serif';

/** Seuls les liens http(s) passent dans un e-mail. */
export const safeUrl = (value: string | null): string | null => (value && /^https?:\/\//i.test(value) ? value : null);

export const paragraph = (html: string) => `<p style="margin:0 0 14px;font-size:15px;line-height:1.55;color:${INK};">${html}</p>`;
export const note = (html: string) => `<p style="margin:0 0 12px;font-size:13px;line-height:1.5;color:${MUTED};">${html}</p>`;
export const heading = (text: string) => `<h2 style="margin:22px 0 8px;font-family:${SERIF};font-size:17px;font-weight:normal;color:${EMERALD};">${escapeHtml(text)}</h2>`;

export const button = (href: string | null, label: string): string => {
  const url = safeUrl(href);
  if (!url) return '';
  return `<p style="margin:20px 0;"><a href="${escapeHtml(url)}" style="display:inline-block;background:${EMERALD};color:${IVORY};text-decoration:none;font-weight:bold;font-size:15px;padding:12px 22px;border-radius:6px;">${escapeHtml(label)}</a></p>`;
};

export const link = (href: string | null, label: string): string => {
  const url = safeUrl(href);
  return url ? `<a href="${escapeHtml(url)}" style="color:${EMERALD};text-decoration:underline;">${escapeHtml(label)}</a>` : escapeHtml(label);
};

/** Tableau « libellé / valeur » ; les valeurs sont échappées ici. */
export function rows(entries: Array<[string, string]>): string {
  const body = entries
    .map(
      ([label, value]) =>
        `<tr><td style="padding:6px 12px 6px 0;vertical-align:top;font-size:14px;color:${MUTED};white-space:nowrap;">${escapeHtml(label)}</td><td style="padding:6px 0;vertical-align:top;font-size:14px;color:${INK};">${escapeHtml(value).replace(/\n/g, '<br>')}</td></tr>`,
    )
    .join('');
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="border-collapse:collapse;width:100%;">${body}</table>`;
}

export function layout(input: { storeName: string; title: string; preheader: string; body: string; footer: string }): string {
  return `<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${escapeHtml(input.title)}</title></head>
<body style="margin:0;padding:0;background:${IVORY};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(input.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${IVORY};"><tr><td align="center" style="padding:24px 12px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#FFFFFF;border:1px solid ${RULE};border-radius:12px;overflow:hidden;">
<tr><td style="background:${EMERALD};border-bottom:3px solid ${GOLD};padding:18px 24px;"><p style="margin:0;font-family:${SERIF};font-size:20px;color:${IVORY};">${escapeHtml(input.storeName)}</p></td></tr>
<tr><td style="padding:24px;font-family:${SANS};color:${INK};">
<h1 style="margin:0 0 16px;font-family:${SERIF};font-size:23px;line-height:1.3;font-weight:normal;color:${EMERALD};">${escapeHtml(input.title)}</h1>
${input.body}
</td></tr>
<tr><td style="padding:14px 24px;border-top:1px solid ${RULE};font-family:${SANS};font-size:12px;line-height:1.5;color:${MUTED};">${input.footer}</td></tr>
</table></td></tr></table></body></html>`;
}


// ---------------------------------------------------------------------------
// Briques ajoutées pour les messages des clientes (reprises de la logique de Meëra, habillage By Leno'o)
// ---------------------------------------------------------------------------

/** Bouton secondaire : contour vert, fond transparent (le bouton plein reste celui du geste principal). */
export const outlineButton = (href: string | null, label: string): string => {
  const url = safeUrl(href);
  if (!url) return '';
  return `<p style="margin:0 0 12px;"><a href="${escapeHtml(url)}" style="display:inline-block;background:#FFFFFF;color:${EMERALD};border:1px solid ${EMERALD};text-decoration:none;font-weight:bold;font-size:15px;padding:11px 21px;border-radius:6px;">${escapeHtml(label)}</a></p>`;
};

/** Lien `mailto:` : adresse vérifiée simplement (une adresse déjà validée à l'enregistrement, ici seulement une ceinture de sécurité). */
export const mailtoLink = (address: string | null | undefined, label: string): string => {
  const value = (address ?? '').trim();
  if (!/^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+$/.test(value)) return escapeHtml(label);
  return `<a href="mailto:${escapeHtml(value)}" style="color:${EMERALD};text-decoration:underline;">${escapeHtml(label)}</a>`;
};

/** Bloc de texte saisi par un client : encadré par un filet or à gauche, retours à la ligne conservés. Le texte est ÉCHAPPÉ ici. */
export const quote = (text: string): string =>
  `<div style="margin:0 0 16px;padding:4px 0 4px 14px;border-left:3px solid ${GOLD};font-size:15px;line-height:1.6;color:${INK};white-space:pre-wrap;">${escapeHtml(text)}</div>`;
