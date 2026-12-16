import { formatAbidjanDateTime } from '@/lib/analytics/classify';
import type { MessageSource } from '@/lib/constants/messages';
import { LANDING } from '@/content/landing';
import type { ContactInput } from '@/lib/validation/contact.schema';
import { formatPhoneDisplay } from '@/lib/shop/phone';
import { whatsappLink } from '@/lib/shop/whatsapp';
import { button, heading, layout, mailtoLink, note, outlineButton, paragraph, quote, rows } from '@/server/services/email-kit';
import { escapeHtml, toSubject, type EmailContent } from '@/server/services/email-templates';

// E-mail envoyé à Leno'o quand une cliente lui écrit (formulaire de contact aujourd'hui ; bouton « Écrire à Leno'o » et panier ensuite).
// Fonction PURE, construite sur le kit d'e-mail (bandeau vert, filet or, fond ivoire).
// Tout ce que la cliente a saisi est ÉCHAPPÉ (un e-mail HTML qui reprendrait du texte brut permettrait d'injecter du contenu dans la
// boîte de la vendeuse). L'objet tient sur une ligne : retours à la ligne retirés.

export interface ContactEmailOptions {
  /** D'où vient le message. Par défaut : le formulaire de contact. */
  source?: MessageSource;
  /** Page d'où la cliente a écrit (chemin seulement). */
  pagePath?: string | null;
  /** Fiche du message dans l'admin ; absente sans NEXT_PUBLIC_SITE_URL (pas de bouton). */
  adminUrl?: string | null;
  receivedAt?: Date | null;
}

const SUBJECT_PREFIX: Record<MessageSource, string> = {
  CONTACT_FORM: 'Nouveau message',
  WHATSAPP_BUTTON: 'Nouveau message WhatsApp',
  CART: 'Nouveau message (panier)',
};

const INTRO: Record<MessageSource, string> = {
  CONTACT_FORM: 'Un message vient d’arriver par le formulaire de contact du site.',
  WHATSAPP_BUTTON: 'Une cliente vient de vous écrire depuis un bouton WhatsApp du site. Elle est aussi redirigée vers votre WhatsApp avec ce message.',
  CART: 'Une cliente vient de vous écrire depuis son panier. Elle est aussi redirigée vers votre WhatsApp avec ce message.',
};

const SOURCE_LABEL: Record<MessageSource, string> = {
  CONTACT_FORM: 'Formulaire de contact',
  WHATSAPP_BUTTON: 'Bouton WhatsApp',
  CART: 'Panier',
};

export function buildContactEmail(input: ContactInput, storeName: string, options: ContactEmailOptions = {}): EmailContent {
  const source = options.source ?? 'CONTACT_FORM';
  const topic = LANDING.contact.form.topics[input.topic];
  const subject = toSubject(`${SUBJECT_PREFIX[source]} : ${topic} — ${input.name}`);
  const waLink = input.phoneE164 ? whatsappLink(input.phoneE164) : null;
  const phoneDisplay = input.phoneE164 ? formatPhoneDisplay(input.phoneE164) : null;
  const via = input.replyChannel === 'WHATSAPP' ? 'WhatsApp' : 'E-mail';
  const when = options.receivedAt ? formatAbidjanDateTime(options.receivedAt) : null;

  const entries: Array<[string, string]> = [
    ['Sujet', topic],
    ['Nom', input.name],
    ['Répondre par', via],
    ...(phoneDisplay ? ([['WhatsApp', phoneDisplay]] as Array<[string, string]>) : []),
    ...(input.email ? ([['E-mail', input.email]] as Array<[string, string]>) : []),
    ...(input.orderReference ? ([['Commande', input.orderReference]] as Array<[string, string]>) : []),
    ['Reçu via', SOURCE_LABEL[source]],
    ...(options.pagePath ? ([['Page', options.pagePath]] as Array<[string, string]>) : []),
    ...(when ? ([['Reçu le', when]] as Array<[string, string]>) : []),
  ];

  const mailLine = input.email ? note(`Répondre par e-mail : ${mailtoLink(input.email, input.email)}`) : '';
  const body = [
    paragraph(escapeHtml(INTRO[source])),
    rows(entries),
    heading('Son message'),
    quote(input.message),
    button(options.adminUrl ?? null, 'Ouvrir dans l’admin'),
    outlineButton(waLink, 'Écrire sur WhatsApp'),
    mailLine,
    note(
      input.replyChannel === 'EMAIL' && input.email
        ? 'Vous pouvez aussi répondre directement à cet e-mail : votre réponse lui parviendra.'
        : 'Elle a demandé une réponse sur WhatsApp.',
    ),
  ].join('\n');

  const preview = `${input.name} — ${topic} : ${input.message.replace(/\s+/g, ' ').slice(0, 90)}`;
  const html = layout({
    storeName,
    title: 'Nouveau message d’une cliente',
    preheader: preview,
    body,
    footer: `${escapeHtml(storeName)} · ${escapeHtml(SOURCE_LABEL[source])}${when ? ` · ${escapeHtml(when)}` : ''}`,
  });

  const text = [
    `${storeName} — nouveau message d’une cliente`,
    '',
    `Sujet : ${topic}`,
    `Nom : ${input.name}`,
    `Réponse souhaitée : ${input.replyChannel === 'WHATSAPP' && phoneDisplay ? `WhatsApp : ${phoneDisplay}` : `E-mail : ${input.email ?? ''}`}`,
    input.email && input.replyChannel === 'WHATSAPP' ? `E-mail : ${input.email}` : '',
    input.orderReference ? `Commande : ${input.orderReference}` : '',
    `Reçu via : ${SOURCE_LABEL[source]}${options.pagePath ? ` (${options.pagePath})` : ''}`,
    '',
    input.message,
    '',
    waLink ? `WhatsApp : ${waLink}` : '',
    options.adminUrl ? `Admin : ${options.adminUrl}` : '',
  ]
    .filter((line, index, all) => line !== '' || (index > 0 && all[index - 1] !== ''))
    .join('\n')
    .trim();

  return { subject, html, text };
}
