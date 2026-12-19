import { layout, note, paragraph, rows } from '@/server/services/email-kit';
import { escapeHtml, toSubject, type EmailContent } from '@/server/services/email-templates';

// Alerte « Nouvelle visite » (P-45) : construite sur le kit d'e-mail (bandeau vert, filet or, fond ivoire). Fonction PURE.
// Aucune donnée personnelle, aucune adresse IP : seulement la zone approximative, la provenance, la page d'arrivée et l'appareil.
// Tout ce qui vient du navigateur du visiteur (page d'arrivée, appareil) est ÉCHAPPÉ dans le HTML (rows() s'en charge).

export interface NewVisitorEmailInput {
  storeName: string;
  /** Provenance lisible (« Instagram », « Accès direct »…). */
  sourceLabel: string;
  landingPath: string | null;
  country: string | null;
  region: string | null;
  city: string | null;
  device: string | null;
  browser: string | null;
  /** Heure d'arrivée, déjà au format d'Abidjan. */
  arrivedAt: string;
}

const PRIVACY_NOTE = 'Aucune adresse IP, aucune identité et aucune donnée de commande ne figurent dans cette alerte.';

export function buildNewVisitorEmail(input: NewVisitorEmailInput): EmailContent {
  const place = [input.region ?? input.city, input.country].filter(Boolean).join(', ') || 'zone inconnue';
  const details = [input.city && input.city !== input.region ? input.city : null, input.region, input.country].filter(Boolean).join(', ') || 'non précisée';
  const device = [input.device, input.browser].filter(Boolean).join(' · ') || 'non précisé';
  const landing = input.landingPath || '/';

  const body = [
    paragraph('<strong>Un nouveau visiteur a accepté les statistiques anonymes et vient d’arriver sur le site.</strong>'),
    rows([
      ['Zone approximative', details],
      ['Provenance', input.sourceLabel],
      ['Page d’arrivée', landing],
      ['Appareil', device],
      ['Heure (Abidjan)', input.arrivedAt],
    ]),
    `<div style="padding-top:14px;">${note(`${escapeHtml(PRIVACY_NOTE)} Le détail est dans l’onglet Analytics du back-office.`)}</div>`,
  ].join('\n');

  const text = [
    'Nouvelle visite',
    '',
    `Zone approximative : ${details}`,
    `Provenance : ${input.sourceLabel}`,
    `Page d’arrivée : ${landing}`,
    `Appareil : ${device}`,
    `Heure (Abidjan) : ${input.arrivedAt}`,
    '',
    PRIVACY_NOTE,
  ].join('\n');

  return {
    subject: toSubject(`Nouvelle visite depuis ${place}`),
    html: layout({
      storeName: input.storeName,
      title: 'Nouvelle visite',
      preheader: `${place} · ${input.sourceLabel}`,
      body,
      footer: `${escapeHtml(input.storeName)} · ${escapeHtml(input.arrivedAt)}`,
    }),
    text,
  };
}
