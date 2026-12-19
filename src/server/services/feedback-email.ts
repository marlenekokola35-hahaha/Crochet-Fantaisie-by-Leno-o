import { button, layout, note, paragraph, rows } from '@/server/services/email-kit';
import { quote } from '@/server/services/email-kit';
import { escapeHtml, toSubject, type EmailContent } from '@/server/services/email-templates';

// Retour d'une cliente : alerte à Leno'o, construite sur le kit d'e-mail (bandeau vert, filet or, fond ivoire). Fonction PURE.
// Contient les notes et le message ; JAMAIS les coordonnées de la cliente (elles restent dans l'administration, d'où l'on répond) :
// la boîte mail ne devient pas un second carnet d'adresses.

export interface FeedbackAlertEmailInput {
  storeName: string;
  siteRating: number;
  serviceRating: number | null;
  topicLabels: string[];
  message: string | null;
  verified: boolean;
  wantsReply: boolean;
  /** Une des deux notes est basse (≤ 2) : l'objet porte « ⚠️ ». */
  low: boolean;
  receivedAt: string;
  adminUrl: string | null;
}

const starsText = (value: number): string => '★'.repeat(value) + '☆'.repeat(5 - value);

export function buildFeedbackAlertEmail(input: FeedbackAlertEmailInput): EmailContent {
  const lines: Array<[string, string]> = [['Site', `${starsText(input.siteRating)} (${input.siteRating}/5)`]];
  if (input.serviceRating !== null) lines.push(['Service', `${starsText(input.serviceRating)} (${input.serviceRating}/5)`]);
  if (input.topicLabels.length > 0) lines.push(['À améliorer', input.topicLabels.join(', ')]);
  lines.push(['Cliente', input.verified ? 'vérifiée (a réservé)' : 'non vérifiée']);
  if (input.wantsReply) lines.push(['Réponse', 'souhaitée : coordonnées dans l’administration']);

  const heading = input.low ? 'Un avis à lire rapidement' : 'Nouvel avis de cliente';
  const body = [
    paragraph(escapeHtml(`Reçu le ${input.receivedAt}.`)),
    rows(lines),
    input.message ? quote(input.message) : note('Pas de message écrit.'),
    button(input.adminUrl, 'Ouvrir les retours'),
  ].join('\n');

  const text = [
    heading,
    `Reçu le ${input.receivedAt}.`,
    '',
    ...lines.map(([label, value]) => `${label} : ${value}`),
    '',
    input.message ?? 'Pas de message écrit.',
    ...(input.adminUrl ? ['', `Ouvrir les retours : ${input.adminUrl}`] : []),
  ].join('\n');

  return {
    subject: toSubject(`${input.low ? '⚠️ ' : ''}${heading} — ${input.storeName}`),
    html: layout({
      storeName: input.storeName,
      title: heading,
      preheader: `Site ${input.siteRating}/5${input.serviceRating !== null ? ` · service ${input.serviceRating}/5` : ''}`,
      body,
      footer: escapeHtml(input.storeName),
    }),
    text,
  };
}
