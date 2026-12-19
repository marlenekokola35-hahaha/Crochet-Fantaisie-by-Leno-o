import { logError, logInfo } from '@/server/logger';
import { recordAudit } from '@/server/services/audit.service';
import { runRetentionJob } from '@/server/services/customer-data.service';
import { expireStaleHolds } from '@/server/services/hold-expiry.service';
import { purgeContactMessageContacts } from '@/server/services/contact-messages.service';
import { purgeFeedbackContacts } from '@/server/services/feedback.service';
import { collectMonitoring, purgeOldMonitoring } from '@/server/services/monitoring.service';
import { runNewsletterDailyStep } from '@/server/services/newsletter-campaign.service';
import { processOutbox } from '@/server/services/notifications.service';
import { queueReservationReminders } from '@/server/services/reservation-emails.service';

// Tâche planifiée quotidienne (/api/cron/daily). Vercel Hobby n'autorise qu'un passage par jour : UN seul cron enchaîne toutes les
// étapes, et une étape qui échoue n'empêche jamais les suivantes (lot H, repris de Meëra et adapté).
//
// Ordre : (1) les demandes de réservation non payées dont le blocage est échu passent en « Expirée » (RM-70) ; (2) la collecte de
// surveillance vient AVANT l'envoi des e-mails, pour qu'une alerte de seuil créée ce matin parte dans le même passage ; (3) les rappels de
// la location (livraison avec le solde, retour : lot C) sont mis en file, eux aussi avant l'envoi ; (4) les e-mails ; (5) la rétention des
// données. (4 bis) La newsletter (lot F) vient juste après les e-mails : confirmations jamais parties, suite des campagnes en cours, purge des
// inscriptions jamais confirmées.

/** Temps accordé à l'envoi des e-mails : la collecte (≈ 21 s au pire) et la rétention doivent tenir avec lui dans les 60 s de la fonction. */
const OUTBOX_TIME_BUDGET_MS = 20_000;
/** Temps accordé à la newsletter : 21 s (collecte) + 20 s (e-mails) + 8 s laissent de la marge pour la rétention dans les 60 s de la fonction. */
const NEWSLETTER_TIME_BUDGET_MS = 8_000;

export type StepStatus = 'ok' | 'error';
export type StepName = 'reservations' | 'monitoring' | 'reminders' | 'emails' | 'newsletter' | 'retention';

export interface DailyJobSummary {
  steps: Record<StepName, { status: StepStatus; detail: string }>;
  ranAt: string;
}

interface DailyJobDeps {
  now?: Date;
  expire?: typeof expireStaleHolds;
  collect?: typeof collectMonitoring;
  reminders?: typeof queueReservationReminders;
  outbox?: typeof processOutbox;
  newsletter?: typeof runNewsletterDailyStep;
  retention?: typeof runRetentionJob;
  purgeMonitoring?: typeof purgeOldMonitoring;
  purgeMessages?: typeof purgeContactMessageContacts;
  purgeFeedback?: typeof purgeFeedbackContacts;
  audit?: typeof recordAudit;
  purgeCustomers?: boolean;
}

async function step(name: StepName, run: () => Promise<string>): Promise<{ status: StepStatus; detail: string }> {
  try {
    return { status: 'ok', detail: await run() };
  } catch (error) {
    logError('daily_job.step_failed', { step: name }, error);
    return { status: 'error', detail: 'Étape en échec : voir les journaux.' };
  }
}

export async function runDailyJob(deps: DailyJobDeps = {}): Promise<DailyJobSummary> {
  const now = deps.now ?? new Date();
  const expire = deps.expire ?? expireStaleHolds;
  const collect = deps.collect ?? collectMonitoring;
  const reminders = deps.reminders ?? queueReservationReminders;
  const outbox = deps.outbox ?? processOutbox;
  const newsletterRun = deps.newsletter ?? runNewsletterDailyStep;
  const retention = deps.retention ?? runRetentionJob;
  const purgeMonitoring = deps.purgeMonitoring ?? purgeOldMonitoring;
  const purgeMessages = deps.purgeMessages ?? purgeContactMessageContacts;
  const purgeFeedback = deps.purgeFeedback ?? purgeFeedbackContacts;
  const audit = deps.audit ?? recordAudit;

  const reservations = await step('reservations', async () => {
    const result = await expire(now);
    return `${result.released} demande(s) expirée(s) sur ${result.found} périmée(s)${result.remaining > 0 ? `, ${result.remaining} restée(s) périmée(s)` : ''}`;
  });
  const monitoring = await step('monitoring', async () => {
    const summary = await collect({ trigger: 'cron', now });
    const failing = summary.services.filter((entry) => entry.state === 'error').length;
    return `${summary.services.length} services lus, ${failing} en erreur, ${summary.alertsCreated} alerte(s) créée(s)`;
  });
  const reminderStep = await step('reminders', async () => {
    const queued = await reminders(now);
    return `${queued.deliveryEve} rappel(s) de livraison et ${queued.returnReminder} rappel(s) de retour mis en file`;
  });
  const emails = await step('emails', async () => {
    const summary = await outbox({ timeBudgetMs: OUTBOX_TIME_BUDGET_MS });
    return `${summary.sent} envoyé(s), ${summary.retrying} à réessayer, ${summary.failed} abandonné(s)`;
  });
  const newsletter = await step('newsletter', async () => {
    const summary = await newsletterRun({ timeBudgetMs: NEWSLETTER_TIME_BUDGET_MS, now });
    return `${summary.sent} e-mail(s) de campagne envoyé(s), ${summary.remaining} restant(s), ${summary.confirmationsSent} confirmation(s) renvoyée(s), ${summary.purged} inscription(s) non confirmée(s) effacée(s)`;
  });
  const retentionStep = await step('retention', async () => {
    await retention({ purgeCustomers: deps.purgeCustomers ?? process.env.RETENTION_PURGE_ENABLED === '1', now });
    const purged = await purgeMonitoring(now);
    const messages = await purgeMessages(now);
    const feedback = await purgeFeedback(now);
    return `${purged.snapshots} relevé(s) et ${purged.alerts} alerte(s) de surveillance purgé(s), ${messages} message(s) et ${feedback} avis de clientes anonymisé(s)`;
  });

  const steps = { reservations, monitoring, reminders: reminderStep, emails, newsletter, retention: retentionStep };
  const statuses = { reservations: reservations.status, monitoring: monitoring.status, reminders: reminderStep.status, emails: emails.status, newsletter: newsletter.status, retention: retentionStep.status };
  try {
    await audit({ action: 'DAILY_JOB_RUN', adminUserId: null, details: statuses });
  } catch (error) {
    logError('daily_job.audit_failed', {}, error);
  }
  logInfo('daily_job.done', statuses);
  return { steps, ranAt: now.toISOString() };
}
