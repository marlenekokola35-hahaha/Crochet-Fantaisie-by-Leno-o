import type { ReservationStatusValue } from '@/lib/constants/reservation';
import { formatFcfa } from '@/lib/money';
import { RESERVATION_STATUS_LABELS } from '@/lib/rental/desk/labels';
import { formatDay, formatHour } from '@/lib/rental/format';
import type { ReservationEmailType } from '@/lib/rental/reservation-emails';
import { escapeHtml, toSubject, type EmailContent } from '@/server/services/email-templates';

// Gabarits des e-mails de la location (lot C). Fonctions PURES.
// - Tout ce que la cliente a saisi (nom, adresse, occasion, note) est ÉCHAPPÉ.
// - Rien n'est inventé (RM-42) : pas d'adresse de retour, pas d'heure promise, pas de délai ; ce qui n'est pas connu est dit « à confirmer ».
// - Couleurs CF (tokens.css) : vert du logo (#0C2014) pour les titres, le bandeau et les boutons ; ivoire en fond ; l'or champagne
//   (#C5A15B) n'est qu'un filet décoratif, JAMAIS du texte sur ivoire (2,2:1). Textes courants ≥ 6:1 sur blanc et sur ivoire.
//   Les e-mails gardent un fond clair (lisibilité dans toutes les messageries, mode sombre compris) : le site, lui, est vert.
// - La position GPS n'apparaît jamais dans un e-mail (donnée personnelle) : on dit seulement si elle a été donnée.
// - La caution se remet en main propre à la livraison et se rend au retour (décision du 7 déc. 2026) : aucune échéance de caution ici.

const EMERALD = '#0C2014';
const GOLD = '#C5A15B';
const IVORY = '#F8F5EF';
const INK = '#2B3A33';
const MUTED = '#55605A';
const RULE = '#E4DDD0';
const SERIF = "Georgia,'Times New Roman',serif";
const SANS = 'Arial,Helvetica,sans-serif';

export interface ReservationEmailLine {
  name: string;
  reference: string | null;
  size: string | null;
  rentalAmount: number;
  depositAmount: number;
}

export interface ReservationEmailLinks {
  /** Page de la demande (récapitulatif et, s'il est proposé, paiement de l'acompte en ligne). */
  request: string | null;
  conditions: string | null;
  collection: string | null;
  /** Fiche du back-office (e-mails à Leno'o seulement). */
  admin: string | null;
  /** WhatsApp de Leno'o, pour la cliente. */
  sellerWhatsapp: string | null;
  /** WhatsApp de la cliente, pour Leno'o. */
  customerWhatsapp: string | null;
}

export interface ReservationEmailData {
  storeName: string;
  reference: string;
  status: ReservationStatusValue;
  customerName: string;
  customerPhone: string;
  customerEmail: string | null;
  occasion: string | null;
  lines: ReservationEmailLine[];
  pickupAt: Date;
  returnAt: Date;
  commune: string | null;
  neighborhood: string;
  address: string;
  hasPosition: boolean;
  /** Location après remise. */
  rentalNet: number;
  discountAmount: number;
  deliveryFee: number | null;
  downPayment: number;
  depositTotal: number;
  /** Ce qui reste à régler sur la location (frais de livraison compris s'ils sont connus). */
  rentalOutstanding: number;
  holdUntil: Date | null;
  customerNote: string | null;
  latePercent: number;
  latePerDay: number;
  links: ReservationEmailLinks;
  /** Une réponse à l'e-mail arrive bien chez Leno'o (adresse de contact renseignée). */
  canReply: boolean;
}

export interface OnlinePaymentInfo {
  amount: number;
  /** Note de la ligne (« SasPay · net reçu … ») ou motif de la vérification. */
  detail: string | null;
  transactionId: string | null;
}

// ---------------------------------------------------------------------------
// Briques
// ---------------------------------------------------------------------------

const when = (date: Date) => `${formatDay(date)} à ${formatHour(date)}`;
const firstName = (fullName: string) => fullName.trim().split(/\s+/)[0] ?? fullName;

/** Seuls les liens http(s) passent dans un e-mail. */
const safeUrl = (value: string | null): string | null => (value && /^https?:\/\//i.test(value) ? value : null);

const paragraph = (html: string) => `<p style="margin:0 0 14px;font-size:15px;line-height:1.55;color:${INK};">${html}</p>`;
const note = (html: string) => `<p style="margin:0 0 12px;font-size:13px;line-height:1.5;color:${MUTED};">${html}</p>`;
const heading = (text: string) => `<h2 style="margin:22px 0 8px;font-family:${SERIF};font-size:17px;font-weight:normal;color:${EMERALD};">${escapeHtml(text)}</h2>`;

const button = (href: string | null, label: string): string => {
  const url = safeUrl(href);
  if (!url) return '';
  return `<p style="margin:20px 0;"><a href="${escapeHtml(url)}" style="display:inline-block;background:${EMERALD};color:${IVORY};text-decoration:none;font-weight:bold;font-size:15px;padding:12px 22px;border-radius:6px;">${escapeHtml(label)}</a></p>`;
};

const link = (href: string | null, label: string): string => {
  const url = safeUrl(href);
  return url ? `<a href="${escapeHtml(url)}" style="color:${EMERALD};text-decoration:underline;">${escapeHtml(label)}</a>` : escapeHtml(label);
};

/** Tableau « libellé / valeur » ; les valeurs sont échappées ici. */
function rows(entries: Array<[string, string]>): string {
  const body = entries
    .map(
      ([label, value]) =>
        `<tr><td style="padding:6px 12px 6px 0;vertical-align:top;font-size:14px;color:${MUTED};white-space:nowrap;">${escapeHtml(label)}</td><td style="padding:6px 0;vertical-align:top;font-size:14px;color:${INK};">${escapeHtml(value).replace(/\n/g, '<br>')}</td></tr>`,
    )
    .join('');
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="border-collapse:collapse;width:100%;">${body}</table>`;
}

const textRows = (entries: Array<[string, string]>) => entries.map(([label, value]) => `${label} : ${value.replace(/\n/g, ', ')}`).join('\n');

const dressLabel = (line: ReservationEmailLine) => [line.name, line.size ? `taille ${line.size}` : null, line.reference ? `réf. ${line.reference}` : null].filter(Boolean).join(' · ');

function dressEntries(data: ReservationEmailData): Array<[string, string]> {
  return data.lines.map((line, index) => [data.lines.length > 1 ? `Robe ${index + 1}` : 'Robe', dressLabel(line)]);
}

function placeLabel(data: ReservationEmailData): string {
  return [data.commune, data.neighborhood, data.address].map((part) => part?.trim()).filter(Boolean).join('\n') || 'à confirmer';
}

function scheduleEntries(data: ReservationEmailData): Array<[string, string]> {
  return [
    ['Livraison', when(data.pickupAt)],
    ['Retour', when(data.returnAt)],
    ['Adresse', placeLabel(data)],
  ];
}

const deliveryFeeLabel = (data: ReservationEmailData) => (data.deliveryFee === null ? 'à confirmer' : formatFcfa(data.deliveryFee));

/** Phrase unique de la caution (décision du 7 déc. 2026 : en main propre, jamais en ligne, aucune échéance avant la remise). */
export const depositSentence = (amount: number) => `${formatFcfa(amount)}, remise en main propre à la livraison et rendue après le contrôle de la robe, à son retour.`;

function contactLine(data: ReservationEmailData): { html: string; text: string } {
  const whatsapp = safeUrl(data.links.sellerWhatsapp);
  const parts = [whatsapp ? `écrivez-nous sur ${link(whatsapp, 'WhatsApp')}` : 'écrivez-nous sur WhatsApp', data.canReply ? 'ou répondez simplement à cet e-mail' : null].filter(Boolean);
  const textParts = [whatsapp ? `écrivez-nous sur WhatsApp (${whatsapp})` : 'écrivez-nous sur WhatsApp', data.canReply ? 'ou répondez simplement à cet e-mail' : null].filter(Boolean);
  return { html: note(`Une question ? ${parts.join(' ')}, en rappelant la référence ${escapeHtml(data.reference)}.`), text: `Une question ? ${textParts.join(' ')}, en rappelant la référence ${data.reference}.` };
}

function layout(input: { storeName: string; title: string; preheader: string; body: string; footer: string }): string {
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

function compose(data: ReservationEmailData, parts: { subject: string; title: string; preheader: string; html: string; text: string[]; footer?: string }): EmailContent {
  const footer = parts.footer ?? `Référence ${escapeHtml(data.reference)} · ${escapeHtml(data.storeName)}`;
  return {
    subject: toSubject(parts.subject),
    html: layout({ storeName: data.storeName, title: parts.title, preheader: parts.preheader, body: parts.html, footer }),
    text: [parts.title, '', ...parts.text, '', `Référence ${data.reference} · ${data.storeName}`].join('\n'),
  };
}

// ---------------------------------------------------------------------------
// À Leno'o
// ---------------------------------------------------------------------------

export function buildReservationNewSellerEmail(data: ReservationEmailData): EmailContent {
  const customer: Array<[string, string]> = [
    ['Nom', data.customerName],
    ['Téléphone', data.customerPhone],
    ...(data.customerEmail ? ([['E-mail', data.customerEmail]] as Array<[string, string]>) : []),
    ...(data.occasion ? ([['Occasion', data.occasion]] as Array<[string, string]>) : []),
  ];
  const place: Array<[string, string]> = [...scheduleEntries(data), ['Position GPS', data.hasPosition ? 'donnée (voir la fiche)' : 'non donnée']];
  const amounts: Array<[string, string]> = [
    ['Location', formatFcfa(data.rentalNet)],
    ['Acompte demandé', formatFcfa(data.downPayment)],
    ['Frais de livraison', deliveryFeeLabel(data)],
    ['Caution', formatFcfa(data.depositTotal)],
  ];
  const hold = data.holdUntil ? `Les dates sont bloquées jusqu’au ${when(data.holdUntil)}, en attendant l’acompte.` : 'Les dates sont bloquées en attendant l’acompte.';
  const noteText = data.customerNote?.trim() ? data.customerNote.trim() : null;
  const html = [
    paragraph(`Une demande vient d’arriver par le site. ${escapeHtml(hold)}`),
    heading('Cliente'),
    rows(customer),
    button(data.links.customerWhatsapp, 'Écrire à la cliente sur WhatsApp'),
    heading('Robes'),
    rows(dressEntries(data)),
    heading('Livraison et retour'),
    rows(place),
    heading('Montants'),
    rows(amounts),
    noteText ? heading('Note de la cliente') + paragraph(escapeHtml(noteText).replace(/\n/g, '<br>')) : '',
    button(data.links.admin, 'Ouvrir la fiche'),
  ].join('\n');
  const text = [
    `Une demande vient d’arriver par le site. ${hold}`,
    '',
    textRows(customer),
    data.links.customerWhatsapp ? `WhatsApp de la cliente : ${data.links.customerWhatsapp}` : '',
    '',
    textRows(dressEntries(data)),
    textRows(place),
    '',
    textRows(amounts),
    noteText ? `\nNote de la cliente : ${noteText}` : '',
    data.links.admin ? `\nFiche : ${data.links.admin}` : '',
  ].filter((line, index, all) => line !== '' || all[index - 1] !== '');
  return compose(data, {
    subject: `Nouvelle demande ${data.reference} — ${data.customerName}, ${formatDay(data.pickupAt)}`,
    title: 'Nouvelle demande de réservation',
    preheader: `${data.customerName} · livraison le ${when(data.pickupAt)}`,
    html,
    text,
  });
}

export function buildReservationDownPaymentSellerEmail(data: ReservationEmailData, payment: OnlinePaymentInfo): EmailContent {
  const entries: Array<[string, string]> = [
    ['Cliente', data.customerName],
    ['Montant payé', formatFcfa(payment.amount)],
    ...(payment.detail ? ([['Détail', payment.detail]] as Array<[string, string]>) : []),
    ...(payment.transactionId ? ([['Transaction', payment.transactionId]] as Array<[string, string]>) : []),
    ['Étape de la réservation', RESERVATION_STATUS_LABELS[data.status]],
    ['Livraison', when(data.pickupAt)],
  ];
  return compose(data, {
    subject: `Acompte reçu en ligne — ${data.reference} (${formatFcfa(payment.amount)})`,
    title: 'Acompte reçu en ligne',
    preheader: `${data.customerName} a payé l’acompte de ${formatFcfa(payment.amount)}.`,
    html: [paragraph(`${escapeHtml(data.customerName)} a payé l’acompte en ligne. Le paiement est déjà enregistré sur la fiche : rien à saisir.`), rows(entries), button(data.links.admin, 'Ouvrir la fiche')].join('\n'),
    text: [`${data.customerName} a payé l’acompte en ligne. Le paiement est déjà enregistré sur la fiche : rien à saisir.`, '', textRows(entries), data.links.admin ? `\nFiche : ${data.links.admin}` : ''],
  });
}

export function buildReservationPaymentReviewSellerEmail(data: ReservationEmailData, payment: OnlinePaymentInfo): EmailContent {
  const entries: Array<[string, string]> = [
    ['Cliente', data.customerName],
    ['Acompte attendu', formatFcfa(payment.amount)],
    ['Motif', payment.detail ?? 'à vérifier'],
    ...(payment.transactionId ? ([['Transaction', payment.transactionId]] as Array<[string, string]>) : []),
    ['Étape de la réservation', RESERVATION_STATUS_LABELS[data.status]],
  ];
  const advice = 'Rien n’a été enregistré automatiquement. Vérifiez le paiement dans le tableau de bord SasPay, puis enregistrez-le à la main sur la fiche ou remboursez la cliente.';
  return compose(data, {
    subject: `À vérifier : paiement en ligne — ${data.reference}`,
    title: 'Paiement en ligne à vérifier',
    preheader: `Paiement reçu pour ${data.reference}, non enregistré : à vérifier.`,
    html: [paragraph(escapeHtml(advice)), rows(entries), button(data.links.admin, 'Ouvrir la fiche')].join('\n'),
    text: [advice, '', textRows(entries), data.links.admin ? `\nFiche : ${data.links.admin}` : ''],
  });
}

// ---------------------------------------------------------------------------
// À la cliente
// ---------------------------------------------------------------------------

export function buildReservationReceivedEmail(data: ReservationEmailData): EmailContent {
  const hold = data.holdUntil ? ` jusqu’au ${when(data.holdUntil)}` : '';
  const intro = `Merci ${firstName(data.customerName)}, votre demande est bien enregistrée. Les dates sont réservées pour vous${hold}. Pour confirmer la réservation, il reste à régler l’acompte de ${formatFcfa(data.downPayment)}.`;
  const amounts: Array<[string, string]> = [
    ['Location', formatFcfa(data.rentalNet)],
    ['Acompte, pour confirmer', formatFcfa(data.downPayment)],
    ['Solde, avant l’essayage', formatFcfa(Math.max(0, data.rentalNet - data.downPayment))],
    ['Frais de livraison', deliveryFeeLabel(data)],
    ['Caution', depositSentence(data.depositTotal)],
  ];
  const contact = contactLine(data);
  const conditions = safeUrl(data.links.conditions);
  return compose(data, {
    subject: `Votre demande ${data.reference} est bien reçue`,
    title: 'Votre demande est bien reçue',
    preheader: `Référence ${data.reference} · acompte de ${formatFcfa(data.downPayment)} pour confirmer.`,
    html: [
      paragraph(escapeHtml(intro)),
      button(data.links.request, 'Voir ma demande'),
      note('Sur cette page : votre récapitulatif et, s’il est proposé, le paiement de l’acompte en ligne. Sinon, nous vous indiquons sur WhatsApp comment le régler.'),
      heading('Récapitulatif'),
      rows([...dressEntries(data), ...scheduleEntries(data)]),
      heading('Montants'),
      rows(amounts),
      conditions ? note(`Les règles de la location (retard, pressing, annulation) : ${link(conditions, 'conditions de location')}.`) : '',
      contact.html,
    ].join('\n'),
    text: [
      intro,
      data.links.request ? `Voir ma demande : ${data.links.request}` : '',
      '',
      textRows([...dressEntries(data), ...scheduleEntries(data)]),
      '',
      textRows(amounts),
      conditions ? `\nConditions de location : ${conditions}` : '',
      '',
      contact.text,
    ],
  });
}

export function buildReservationConfirmedEmail(data: ReservationEmailData): EmailContent {
  const intro = `Bonne nouvelle, ${firstName(data.customerName)} : votre acompte est bien reçu, la réservation est confirmée. Les dates sont à vous.`;
  const remaining: Array<[string, string]> = [
    ['Reste à régler avant l’essayage', data.deliveryFee === null ? `${formatFcfa(data.rentalOutstanding)} (+ frais de livraison à confirmer)` : formatFcfa(data.rentalOutstanding)],
    ['Caution', depositSentence(data.depositTotal)],
  ];
  const contact = contactLine(data);
  return compose(data, {
    subject: `Réservation ${data.reference} confirmée`,
    title: 'Votre réservation est confirmée',
    preheader: `Livraison le ${when(data.pickupAt)}.`,
    html: [
      paragraph(escapeHtml(intro)),
      heading('Votre réservation'),
      rows([...dressEntries(data), ...scheduleEntries(data)]),
      heading('À la livraison'),
      rows(remaining),
      note('Prévoyez votre pièce d’identité : le contrat se signe à la livraison, avant l’essayage.'),
      button(data.links.request, 'Voir ma réservation'),
      contact.html,
    ].join('\n'),
    text: [intro, '', textRows([...dressEntries(data), ...scheduleEntries(data)]), '', textRows(remaining), 'Prévoyez votre pièce d’identité : le contrat se signe à la livraison, avant l’essayage.', '', contact.text],
  });
}

/** Veille de livraison ; porte aussi le « solde à régler » (le solde se règle avant l'essayage, à la livraison : P-01). */
export function buildReservationDeliveryEveEmail(data: ReservationEmailData): EmailContent {
  const due = data.rentalOutstanding > 0;
  const intro = `Votre robe arrive le ${when(data.pickupAt)}, à l’adresse ci-dessous.`;
  const checklist: Array<[string, string]> = [
    ['Reste à régler avant l’essayage', due ? (data.deliveryFee === null ? `${formatFcfa(data.rentalOutstanding)} (+ frais de livraison à confirmer)` : formatFcfa(data.rentalOutstanding)) : 'rien, tout est réglé'],
    ['Caution', depositSentence(data.depositTotal)],
    ['Pièce d’identité', 'à présenter : le contrat se signe à la livraison'],
  ];
  const contact = contactLine(data);
  return compose(data, {
    subject: due ? `Livraison le ${formatDay(data.pickupAt)} — reste à régler ${formatFcfa(data.rentalOutstanding)}` : `Rappel : livraison de votre robe le ${formatDay(data.pickupAt)}`,
    title: 'Votre livraison approche',
    preheader: intro,
    html: [paragraph(escapeHtml(intro)), rows([...dressEntries(data), ...scheduleEntries(data)]), heading('À prévoir'), rows(checklist), contact.html].join('\n'),
    text: [intro, '', textRows([...dressEntries(data), ...scheduleEntries(data)]), '', textRows(checklist), '', contact.text],
  });
}

export function buildReservationReturnReminderEmail(data: ReservationEmailData): EmailContent {
  const intro = `Merci de rapporter la robe le ${when(data.returnAt)}.`;
  const rules: Array<[string, string]> = [
    ['État', 'nettoyée au pressing, comme vous l’avez reçue'],
    ['Retard', `${data.latePercent} % de la caution par jour de retard (${formatFcfa(data.latePerDay)})`],
    ['Caution', 'rendue en main propre après le contrôle de la robe'],
  ];
  const contact = contactLine(data);
  const place = 'Le lieu et l’heure exacte du retour se confirment sur WhatsApp.';
  return compose(data, {
    subject: `Rappel : retour de la robe le ${formatDay(data.returnAt)} à ${formatHour(data.returnAt)}`,
    title: 'Le retour de votre robe',
    preheader: intro,
    html: [paragraph(escapeHtml(`${intro} ${place}`)), rows(dressEntries(data)), heading('À savoir'), rows(rules), contact.html].join('\n'),
    text: [`${intro} ${place}`, '', textRows(dressEntries(data)), '', textRows(rules), '', contact.text],
  });
}

export function buildReservationThanksEmail(data: ReservationEmailData): EmailContent {
  const intro = `Merci ${firstName(data.customerName)} d’avoir choisi ${data.storeName}. Votre réservation ${data.reference} est clôturée.`;
  const collection = safeUrl(data.links.collection);
  return compose(data, {
    subject: `Merci, ${firstName(data.customerName)}`,
    title: 'Merci pour votre confiance',
    preheader: intro,
    html: [
      paragraph(escapeHtml(intro)),
      paragraph('Ce fut un plaisir de vous habiller. Pour une prochaine occasion, la collection vous attend.'),
      button(collection, 'Voir la collection'),
      contactLine(data).html,
    ].join('\n'),
    text: [intro, 'Ce fut un plaisir de vous habiller. Pour une prochaine occasion, la collection vous attend.', collection ? `Collection : ${collection}` : '', '', contactLine(data).text],
  });
}

/** Aiguillage par type ; `payment` sert aux deux e-mails de paiement en ligne. */
export function buildReservationEmail(type: ReservationEmailType, data: ReservationEmailData, payment: OnlinePaymentInfo | null): EmailContent {
  switch (type) {
    case 'RESERVATION_NEW_SELLER':
      return buildReservationNewSellerEmail(data);
    case 'RESERVATION_DOWN_PAYMENT_SELLER':
      return buildReservationDownPaymentSellerEmail(data, payment ?? { amount: data.downPayment, detail: null, transactionId: null });
    case 'RESERVATION_PAYMENT_REVIEW_SELLER':
      return buildReservationPaymentReviewSellerEmail(data, payment ?? { amount: 0, detail: null, transactionId: null });
    case 'RESERVATION_RECEIVED_CUSTOMER':
      return buildReservationReceivedEmail(data);
    case 'RESERVATION_CONFIRMED_CUSTOMER':
      return buildReservationConfirmedEmail(data);
    case 'RESERVATION_DELIVERY_EVE_CUSTOMER':
      return buildReservationDeliveryEveEmail(data);
    case 'RESERVATION_RETURN_REMINDER_CUSTOMER':
      return buildReservationReturnReminderEmail(data);
    case 'RESERVATION_THANKS_CUSTOMER':
      return buildReservationThanksEmail(data);
  }
}
