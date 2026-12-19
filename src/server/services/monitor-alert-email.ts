import { LEVEL_ADVICE, LEVEL_LABELS, type UsageLevel } from '@/lib/monitoring/levels';
import { button, layout, note, paragraph, rows } from '@/server/services/email-kit';
import { escapeHtml, toSubject, type EmailContent } from '@/server/services/email-templates';

// Alerte de seuil de consommation d'un service (lot H, surveillance /admin/infrastructure) — MONITOR_ALERT.
// Construite sur le kit d'e-mail (bandeau vert, filet or, fond ivoire). Fonction PURE.
// Le niveau est écrit en toutes lettres (jamais signalé par la couleur seule) ; aucune clé ni donnée de cliente dans le message.

export interface MonitorAlertEmailInput {
  storeName: string;
  /** Nom court du service : « Resend ». */
  serviceLabel: string;
  /** Mesure concernée : « E-mails envoyés aujourd’hui ». */
  metricLabel: string;
  level: UsageLevel;
  /** Valeurs déjà mises en forme (« 82 », « 412 Mo »). */
  usedLabel: string;
  limitLabel: string;
  /** Pourcentage déjà arrondi vers le bas. */
  percent: number;
  /** Date du relevé, à l'heure d'Abidjan. */
  measuredAt: string;
  /** Adresse de la page Infrastructure ; null sans NEXT_PUBLIC_SITE_URL (pas de bouton). */
  adminUrl?: string | null;
}

export function buildMonitorAlertEmail(input: MonitorAlertEmailInput): EmailContent {
  const levelLabel = LEVEL_LABELS[input.level];
  const advice = LEVEL_ADVICE[input.level];
  const consumption = `${input.usedLabel} sur ${input.limitLabel} (${input.percent} %)`;
  const subject =
    input.level === 'LIMIT'
      ? `Limite atteinte : ${input.serviceLabel} — ${input.metricLabel}`
      : `${levelLabel} : ${input.serviceLabel} à ${input.percent} % de la limite — ${input.metricLabel}`;
  const title = `${levelLabel} : ${input.serviceLabel}`;

  const body = [
    paragraph(`<strong>${escapeHtml(input.serviceLabel)} approche de la limite de son offre gratuite.</strong>`),
    paragraph(`<strong>${escapeHtml(levelLabel)}.</strong> ${escapeHtml(advice)}`),
    rows([
      ['Mesure', input.metricLabel],
      ['Consommation', consumption],
      ['Relevé (Abidjan)', input.measuredAt],
    ]),
    button(input.adminUrl ?? null, 'Ouvrir l’infrastructure'),
    note('Cette alerte n’est envoyée qu’une fois par niveau, par mesure et par mois. Aucune clé ni donnée de cliente ne figure dans ce message.'),
  ].join('\n');

  const text = [
    title,
    '',
    advice,
    '',
    `Mesure : ${input.metricLabel}`,
    `Consommation : ${consumption}`,
    `Relevé (Abidjan) : ${input.measuredAt}`,
    ...(input.adminUrl ? ['', `Ouvrir l’infrastructure : ${input.adminUrl}`] : []),
    '',
    'Cette alerte n’est envoyée qu’une fois par niveau, par mesure et par mois.',
  ].join('\n');

  return {
    subject: toSubject(subject),
    html: layout({
      storeName: input.storeName,
      title,
      preheader: `${input.metricLabel} : ${consumption}`,
      body,
      footer: `${escapeHtml(input.storeName)} · ${escapeHtml(input.measuredAt)}`,
    }),
    text,
  };
}
