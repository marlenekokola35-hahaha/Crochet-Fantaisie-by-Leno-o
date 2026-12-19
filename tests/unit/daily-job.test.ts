import { describe, expect, it, vi } from 'vitest';
import { runDailyJob } from '@/server/services/daily-job.service';

// Tâche quotidienne unique (Vercel Hobby : un passage par jour). Toutes les étapes sont simulées ; on vérifie l'ordre, le bilan,
// l'isolation des pannes et la trace laissée au journal.
const NOW = new Date('2026-12-01T06:00:00Z');

function makeDeps(overrides: Record<string, unknown> = {}) {
  const order: string[] = [];
  const expire = vi.fn(async () => { order.push('reservations'); return { found: 3, remaining: 0, released: 3, ranAt: NOW.toISOString() }; });
  const collect = vi.fn(async () => { order.push('monitoring'); return { collectedAt: NOW, services: [{ service: 'NEON', state: 'ok', message: null }, { service: 'CLOUDINARY', state: 'error', message: 'x' }, { service: 'RESEND', state: 'ok', message: null }], alertsCreated: 1 }; });
  const reminders = vi.fn(async () => { order.push('reminders'); return { deliveryEve: 2, returnReminder: 1 }; });
  const outbox = vi.fn(async () => { order.push('emails'); return { configured: true, claimed: 3, sent: 2, retrying: 1, failed: 0, skipped: 0 }; });
  const newsletter = vi.fn(async () => { order.push('newsletter'); return { purged: 2, confirmationsSent: 1, sent: 12, failed: 0, remaining: 3 }; });
  const retention = vi.fn(async () => { order.push('retention'); return {}; });
  const purgeMonitoring = vi.fn(async () => ({ snapshots: 4, alerts: 1 }));
  const purgeMessages = vi.fn(async () => 2);
  const purgeFeedback = vi.fn(async () => 3);
  const audit = vi.fn(async () => undefined);
  return {
    order, expire, collect, reminders, outbox, newsletter, retention, purgeMonitoring, purgeMessages, purgeFeedback, audit,
    deps: { now: NOW, expire, collect, reminders, outbox, newsletter, retention, purgeMonitoring, purgeMessages, purgeFeedback, audit, purgeCustomers: false, ...overrides } as never,
  };
}

describe('runDailyJob', () => {
  it('enchaîne expiration des demandes, collecte, rappels, e-mails, newsletter puis rétention, et résume chaque étape', async () => {
    const { deps, order } = makeDeps();
    const summary = await runDailyJob(deps);
    expect(order).toEqual(['reservations', 'monitoring', 'reminders', 'emails', 'newsletter', 'retention']);
    expect(summary.ranAt).toBe(NOW.toISOString());
    expect(summary.steps.reservations).toEqual({ status: 'ok', detail: '3 demande(s) expirée(s) sur 3 périmée(s)' });
    expect(summary.steps.monitoring).toEqual({ status: 'ok', detail: '3 services lus, 1 en erreur, 1 alerte(s) créée(s)' });
    expect(summary.steps.emails).toEqual({ status: 'ok', detail: '2 envoyé(s), 1 à réessayer, 0 abandonné(s)' });
    expect(summary.steps.newsletter).toEqual({ status: 'ok', detail: '12 e-mail(s) de campagne envoyé(s), 3 restant(s), 1 confirmation(s) renvoyée(s), 2 inscription(s) non confirmée(s) effacée(s)' });
    expect(summary.steps.retention).toEqual({ status: 'ok', detail: '4 relevé(s) et 1 alerte(s) de surveillance purgé(s), 2 message(s) et 3 avis de clientes anonymisé(s)' });
  });

  it('signale les demandes restées périmées après l’expiration', async () => {
    const { deps } = makeDeps({ expire: vi.fn(async () => ({ found: 5, remaining: 2, released: 3, ranAt: NOW.toISOString() })) });
    expect((await runDailyJob(deps)).steps.reservations.detail).toBe('3 demande(s) expirée(s) sur 5 périmée(s), 2 restée(s) périmée(s)');
  });

  it('la collecte passe AVANT les e-mails : une alerte créée ce matin part dans le même passage', async () => {
    const { deps, order } = makeDeps();
    await runDailyJob(deps);
    expect(order.indexOf('monitoring')).toBeLessThan(order.indexOf('emails'));
    // Lot C : les rappels de la location sont mis en file AVANT l'envoi, pour partir dans le même passage.
    expect(order.indexOf('reminders')).toBeLessThan(order.indexOf('emails'));
  });

  it('les e-mails ont un budget de 20 s (la fonction dure 60 s en tout)', async () => {
    const { deps, outbox } = makeDeps();
    await runDailyJob(deps);
    expect(outbox).toHaveBeenCalledWith({ timeBudgetMs: 20_000 });
  });

  it('la newsletter passe APRÈS les e-mails de la location et dispose de 8 s (la fonction dure 60 s en tout)', async () => {
    const { deps, order, newsletter } = makeDeps();
    await runDailyJob(deps);
    expect(order.indexOf('emails')).toBeLessThan(order.indexOf('newsletter'));
    expect(newsletter).toHaveBeenCalledWith({ timeBudgetMs: 8_000, now: NOW });
  });

  it('une panne d’une étape n’empêche jamais les autres et n’expose pas son erreur', async () => {
    for (const failing of ['expire', 'collect', 'reminders', 'outbox', 'newsletter', 'retention'] as const) {
      const { deps, order } = makeDeps({ [failing]: vi.fn(async () => { throw new Error('clé-secrète-resend'); }) });
      const summary = await runDailyJob(deps);
      const names = { expire: 'reservations', collect: 'monitoring', reminders: 'reminders', outbox: 'emails', newsletter: 'newsletter', retention: 'retention' } as const;
      expect(summary.steps[names[failing]].status).toBe('error');
      expect(JSON.stringify(summary)).not.toContain('clé-secrète-resend');
      const others = Object.entries(summary.steps).filter(([name]) => name !== names[failing]);
      expect(others.every(([, step]) => step.status === 'ok')).toBe(true);
      expect(order.length).toBe(5); // les cinq autres étapes ont bien tourné
    }
  });

  it('une panne de la purge de surveillance se voit dans l’étape « retention » sans toucher aux autres', async () => {
    const { deps } = makeDeps({ purgeMonitoring: vi.fn(async () => { throw new Error('base'); }) });
    const summary = await runDailyJob(deps);
    expect(summary.steps.retention.status).toBe('error');
    expect(summary.steps.emails.status).toBe('ok');
  });

  it('journalise le passage (tâche planifiée : pas de compte) avec l’état de chaque étape', async () => {
    const { deps, audit } = makeDeps({ retention: vi.fn(async () => { throw new Error('x'); }) });
    await runDailyJob(deps);
    expect(audit).toHaveBeenCalledWith({ action: 'DAILY_JOB_RUN', adminUserId: null, details: { reservations: 'ok', monitoring: 'ok', reminders: 'ok', emails: 'ok', newsletter: 'ok', retention: 'error' } });
  });

  it('un échec du journal ne fait pas échouer la tâche', async () => {
    const { deps } = makeDeps({ audit: vi.fn(async () => { throw new Error('base'); }) });
    expect((await runDailyJob(deps)).steps.monitoring.status).toBe('ok');
  });

  it('la purge des clients reste fermée par défaut et ne s’ouvre que sur demande ; la rétention reçoit la date du passage', async () => {
    const closed = makeDeps();
    await runDailyJob(closed.deps);
    expect(closed.retention).toHaveBeenCalledWith({ purgeCustomers: false, now: NOW });
    const open = makeDeps({ purgeCustomers: true });
    await runDailyJob(open.deps);
    expect(open.retention).toHaveBeenCalledWith({ purgeCustomers: true, now: NOW });
  });
});
