import { escapeHtml, toSubject, type EmailContent } from '@/server/services/email-templates';

// Gabarits des e-mails de la newsletter (lot F). Fonctions PURES. Tout ce que Leno'o écrit (objet, message, bouton) est ÉCHAPPÉ : le message est
// du texte simple (une ligne vide sépare deux paragraphes), jamais du HTML. Le lien du bouton est vérifié à l'enregistrement (https, site
// public) et échappé encore ici.

const INK = '#231f1c';
const MUTED = '#6b625b';
const RULE = '#e6dfd6';
const BG = '#faf7f2';
const GREEN = '#17402B';
const GOLD = '#C5A15B';

/** Paragraphes d'un texte simple : une ligne vide sépare deux paragraphes ; un simple retour à la ligne reste dans le paragraphe. */
export function bodyToParagraphs(body: string): string[] {
  return body
    .replace(/\r\n?/g, '\n')
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.trim())
    .filter((paragraph) => paragraph !== '');
}

const htmlParagraph = (text: string) => `<p style="margin:0 0 14px;font-size:15px;line-height:1.55;color:${INK}">${escapeHtml(text).replace(/\n/g, '<br>')}</p>`;

const button = (label: string, url: string) =>
  `<p style="margin:20px 0 8px"><a href="${escapeHtml(url)}" style="display:inline-block;padding:12px 22px;background:${GREEN};color:#ffffff;text-decoration:none;border-radius:999px;font-size:15px;font-weight:700;border:2px solid ${GOLD}">${escapeHtml(label)}</a></p>`;

function layout(input: { title: string; storeName: string; preheader?: string | null; body: string; footer: string }): string {
  const hidden = input.preheader
    ? `<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent">${escapeHtml(input.preheader)}</div>`
    : '';
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escapeHtml(input.title)}</title></head><body style="margin:0;padding:0;background:${BG}">${hidden}<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:${BG}"><tr><td align="center" style="padding:24px 12px"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#ffffff;border:1px solid ${RULE};border-radius:12px"><tr><td style="padding:24px;font-family:Arial,Helvetica,sans-serif;color:${INK}"><p style="margin:0 0 18px;font-size:18px;font-weight:700;color:${GREEN}">${escapeHtml(input.storeName)}</p>${input.body}<p style="margin:22px 0 0;padding-top:14px;border-top:1px solid ${RULE};font-size:12px;line-height:1.5;color:${MUTED}">${input.footer}</p></td></tr></table></td></tr></table></body></html>`;
}

// ---------------------------------------------------------------------------
// Message de confirmation (double adhésion)
// ---------------------------------------------------------------------------

export function buildNewsletterConfirmationEmail(input: { storeName: string; confirmUrl: string }): EmailContent {
  const subject = toSubject(`Confirmez votre inscription à la newsletter de ${input.storeName}`);
  const body = [
    htmlParagraph('Bonjour,'),
    htmlParagraph(`Vous avez demandé à recevoir la newsletter de ${input.storeName} : nos nouvelles créations et nos promotions.`),
    htmlParagraph('Pour finir, confirmez que cette adresse est bien la vôtre :'),
    button('Confirmer mon inscription', input.confirmUrl),
    htmlParagraph('Sans ce clic, vous ne recevrez rien.'),
  ].join('');
  const footer = `Vous n’êtes pas à l’origine de cette demande ? Ignorez simplement cet e-mail : aucune inscription ne sera faite et votre adresse sera effacée.`;
  const text = [
    'Bonjour,',
    '',
    `Vous avez demandé à recevoir la newsletter de ${input.storeName} : nos nouvelles créations et nos promotions.`,
    'Pour finir, confirmez que cette adresse est bien la vôtre :',
    input.confirmUrl,
    '',
    'Sans ce clic, vous ne recevrez rien.',
    '',
    'Vous n’êtes pas à l’origine de cette demande ? Ignorez simplement cet e-mail : aucune inscription ne sera faite et votre adresse sera effacée.',
  ].join('\n');
  return { subject, html: layout({ title: subject, storeName: input.storeName, body, footer }), text };
}

// ---------------------------------------------------------------------------
// Campagne
// ---------------------------------------------------------------------------

export interface CampaignEmailInput {
  storeName: string;
  subject: string;
  preheader: string | null;
  body: string;
  ctaLabel: string | null;
  ctaUrl: string | null;
  /** Lien de désabonnement propre à l'abonnée. Toujours présent : une campagne sans lien de désabonnement n'est jamais envoyée. */
  unsubscribeUrl: string;
  /** `true` pour l'essai envoyé à Leno'o elle-même. */
  isTest?: boolean;
}

export function buildNewsletterCampaignEmail(input: CampaignEmailInput): EmailContent {
  const subject = toSubject(`${input.isTest ? '[Essai] ' : ''}${input.subject}`);
  const paragraphs = bodyToParagraphs(input.body);
  const body = [...paragraphs.map(htmlParagraph), ...(input.ctaLabel && input.ctaUrl ? [button(input.ctaLabel, input.ctaUrl)] : [])].join('');
  const footer = `Vous recevez cet e-mail parce que vous avez demandé à recevoir la newsletter de ${escapeHtml(input.storeName)}.<br><a href="${escapeHtml(input.unsubscribeUrl)}" style="color:${MUTED}">Se désabonner</a>`;
  const text = [
    ...paragraphs.flatMap((paragraph) => [paragraph, '']),
    ...(input.ctaLabel && input.ctaUrl ? [`${input.ctaLabel} : ${input.ctaUrl}`, ''] : []),
    '--',
    `Vous recevez cet e-mail parce que vous avez demandé à recevoir la newsletter de ${input.storeName}.`,
    `Se désabonner : ${input.unsubscribeUrl}`,
  ].join('\n');
  return { subject, html: layout({ title: subject, storeName: input.storeName, preheader: input.preheader, body, footer }), text };
}

/** En-têtes qui font apparaître « Se désabonner » dans Gmail, Apple Mail… (RFC 8058 : un seul clic, sans ouvrir de page). */
export function listUnsubscribeHeaders(unsubscribeUrl: string): Record<string, string> {
  return { 'List-Unsubscribe': `<${unsubscribeUrl}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' };
}
