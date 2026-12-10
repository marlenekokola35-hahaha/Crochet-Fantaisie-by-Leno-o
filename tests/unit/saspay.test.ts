import { createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { SASPAY_SIGNATURE_TOLERANCE_SECONDS } from '@/lib/constants/saspay';
import { createCheckoutSession, getSaspayConfig, SaspayError, verifyPayment, verifyWebhookSignature, type SaspayConfig } from '@/server/integrations/saspay';

const CONFIG: SaspayConfig = { apiKey: 'sk_test_x', webhookSecret: 'whsec_x', apiBase: 'https://api.saspay.me/api/v1', feeMode: 'DEDUCTED' };

/** Remplace fetch le temps d'un test ; renvoie les appels reçus. */
async function withFetch<T>(handler: (url: string, init: RequestInit) => Response | Promise<Response>, run: (calls: { url: string; init: RequestInit }[]) => Promise<T>): Promise<T> {
  const original = globalThis.fetch;
  const calls: { url: string; init: RequestInit }[] = [];
  globalThis.fetch = (async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    return handler(url, init);
  }) as typeof fetch;
  try {
    return await run(calls);
  } finally {
    globalThis.fetch = original;
  }
}

const json = (body: unknown, status = 200): Response => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

async function rejection(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
  } catch (error) {
    return error;
  }
  return null;
}

describe('configuration SasPay', () => {
  it('reste inactive sans clé ou sans secret de webhook', () => {
    expect(getSaspayConfig({})).toBeNull();
    expect(getSaspayConfig({ SASPAY_API_KEY: 'k' })).toBeNull();
    expect(getSaspayConfig({ SASPAY_WEBHOOK_SECRET: 's' })).toBeNull();
  });

  it('s’active avec la clé ET le secret, frais déduits et adresse officielle par défaut', () => {
    expect(getSaspayConfig({ SASPAY_API_KEY: 'k', SASPAY_WEBHOOK_SECRET: 's' })).toEqual({ apiKey: 'k', webhookSecret: 's', apiBase: 'https://api.saspay.me/api/v1', feeMode: 'DEDUCTED' });
  });

  it('se coupe avec SASPAY_ENABLED=0 sans retirer les clés', () => {
    expect(getSaspayConfig({ SASPAY_API_KEY: 'k', SASPAY_WEBHOOK_SECRET: 's', SASPAY_ENABLED: '0' })).toBeNull();
  });

  it('accepte ADD_ON, et retombe sur DEDUCTED pour une valeur inconnue', () => {
    expect(getSaspayConfig({ SASPAY_API_KEY: 'k', SASPAY_WEBHOOK_SECRET: 's', SASPAY_FEE_MODE: 'add_on' })?.feeMode).toBe('ADD_ON');
    expect(getSaspayConfig({ SASPAY_API_KEY: 'k', SASPAY_WEBHOOK_SECRET: 's', SASPAY_FEE_MODE: 'bizarre' })?.feeMode).toBe('DEDUCTED');
  });

  it('retire le « / » final de l’adresse et refuse une adresse non https (hors machine locale)', () => {
    expect(getSaspayConfig({ SASPAY_API_KEY: 'k', SASPAY_WEBHOOK_SECRET: 's', SASPAY_API_BASE: 'https://exemple.test/v1/' })?.apiBase).toBe('https://exemple.test/v1');
    expect(getSaspayConfig({ SASPAY_API_KEY: 'k', SASPAY_WEBHOOK_SECRET: 's', SASPAY_API_BASE: 'http://exemple.test/v1' })).toBeNull();
    expect(getSaspayConfig({ SASPAY_API_KEY: 'k', SASPAY_WEBHOOK_SECRET: 's', SASPAY_API_BASE: 'http://localhost:8000/v1' })?.apiBase).toBe('http://localhost:8000/v1');
    expect(getSaspayConfig({ SASPAY_API_KEY: 'k', SASPAY_WEBHOOK_SECRET: 's', SASPAY_API_BASE: 'pas une adresse' })).toBeNull();
  });
});

describe('signature des webhooks', () => {
  const secret = 'whsec_test';
  const rawBody = Buffer.from('{"event":"transaction.success","data":{"id":"pay_1"}}');
  const nowMs = 1_800_000_000_000;
  const timestamp = String(nowMs / 1000);
  const sign = (body: Buffer, ts: string): string => createHmac('sha256', secret).update(Buffer.concat([Buffer.from(`${ts}.`), body])).digest('hex');

  it('accepte une signature valide', () => {
    expect(verifyWebhookSignature({ rawBody, signature: sign(rawBody, timestamp), timestamp, secret, nowMs })).toEqual({ ok: true });
  });

  it('accepte la signature en majuscules', () => {
    expect(verifyWebhookSignature({ rawBody, signature: sign(rawBody, timestamp).toUpperCase(), timestamp, secret, nowMs }).ok).toBe(true);
  });

  it('refuse un corps modifié', () => {
    expect(verifyWebhookSignature({ rawBody: Buffer.from('{"event":"x"}'), signature: sign(rawBody, timestamp), timestamp, secret, nowMs })).toEqual({ ok: false, reason: 'bad_signature' });
  });

  it('refuse un mauvais secret', () => {
    expect(verifyWebhookSignature({ rawBody, signature: sign(rawBody, timestamp), timestamp, secret: 'autre', nowMs })).toEqual({ ok: false, reason: 'bad_signature' });
  });

  it('refuse un événement trop ancien ou trop dans le futur (anti-rejeu)', () => {
    const old = String(nowMs / 1000 - SASPAY_SIGNATURE_TOLERANCE_SECONDS - 1);
    const future = String(nowMs / 1000 + SASPAY_SIGNATURE_TOLERANCE_SECONDS + 1);
    expect(verifyWebhookSignature({ rawBody, signature: sign(rawBody, old), timestamp: old, secret, nowMs })).toEqual({ ok: false, reason: 'stale' });
    expect(verifyWebhookSignature({ rawBody, signature: sign(rawBody, future), timestamp: future, secret, nowMs })).toEqual({ ok: false, reason: 'stale' });
  });

  it('refuse des en-têtes absents ou mal formés', () => {
    expect(verifyWebhookSignature({ rawBody, signature: null, timestamp, secret, nowMs })).toEqual({ ok: false, reason: 'missing' });
    expect(verifyWebhookSignature({ rawBody, signature: sign(rawBody, timestamp), timestamp: null, secret, nowMs })).toEqual({ ok: false, reason: 'missing' });
    expect(verifyWebhookSignature({ rawBody, signature: 'abc', timestamp: 'pas-un-nombre', secret, nowMs })).toEqual({ ok: false, reason: 'missing' });
  });

  it('refuse une signature de mauvaise longueur sans planter', () => {
    expect(verifyWebhookSignature({ rawBody, signature: 'abcd', timestamp, secret, nowMs })).toEqual({ ok: false, reason: 'bad_signature' });
  });
});

describe('ouverture d’une session de paiement', () => {
  const input = { amount: '12500.00', description: 'Acompte LOC-7K3M9QXP', customerEmail: 'boutique@exemple.test', customerName: 'Awa Koné', customerPhone: '+2250700000000', metadata: { reservation_reference: 'LOC-7K3M9QXP', attempt_id: 'att_1' } };

  it('envoie la clé en en-tête, le montant en FCFA, les frais déduits et nos identifiants', async () => {
    await withFetch(
      () => json({ data: { id: 'cs_1', checkout_url: 'https://pay.saspay.me/c/cs_1' } }),
      async (calls) => {
        const session = await createCheckoutSession(CONFIG, input);
        expect(session).toEqual({ id: 'cs_1', checkoutUrl: 'https://pay.saspay.me/c/cs_1' });
        expect(calls).toHaveLength(1);
        expect(calls[0]?.url).toBe('https://api.saspay.me/api/v1/checkout-sessions/');
        expect(calls[0]?.init.method).toBe('POST');
        expect((calls[0]?.init.headers as Record<string, string>)['Authorization']).toBe('Bearer sk_test_x');
        const body = JSON.parse(String(calls[0]?.init.body)) as Record<string, unknown>;
        expect(body).toMatchObject({ amount: '12500.00', currency: 'XOF', fee_charge_mode: 'DEDUCTED', customer_email: 'boutique@exemple.test', metadata: { attempt_id: 'att_1' } });
      },
    );
  });

  it('refuse un lien de paiement qui n’est pas en https', async () => {
    await withFetch(
      () => json({ data: { id: 'cs_1', checkout_url: 'javascript:alert(1)' } }),
      async () => {
        const error = await rejection(createCheckoutSession(CONFIG, input));
        expect(error instanceof SaspayError).toBe(true);
      },
    );
  });

  it('signale une panne passagère comme « à réessayer », un refus comme définitif, sans jamais citer la clé', async () => {
    await withFetch(
      () => json({ error: { code: 'internal' } }, 503),
      async () => {
        const error = (await rejection(createCheckoutSession(CONFIG, input))) as SaspayError;
        expect(error.retryable).toBe(true);
        expect(error.status).toBe(503);
        expect(error.message.includes('sk_test_x')).toBe(false);
      },
    );
    await withFetch(
      () => json({ error: { code: 'invalid_amount' } }, 400),
      async () => {
        const error = (await rejection(createCheckoutSession(CONFIG, input))) as SaspayError;
        expect(error.retryable).toBe(false);
        expect(error.code).toBe('invalid_amount');
      },
    );
  });

  it('traite une panne réseau comme « à réessayer »', async () => {
    await withFetch(
      () => {
        throw new TypeError('fetch failed');
      },
      async () => {
        const error = (await rejection(createCheckoutSession(CONFIG, input))) as SaspayError;
        expect(error.retryable).toBe(true);
        expect(error.code).toBe('network');
      },
    );
  });

  it('refuse une réponse illisible ou sans lien', async () => {
    await withFetch(
      () => new Response('pas du json', { status: 200 }),
      async () => {
        const error = (await rejection(createCheckoutSession(CONFIG, input))) as SaspayError;
        expect(error.code).toBe('bad_response');
      },
    );
    await withFetch(
      () => json({ data: { id: 'cs_1' } }),
      async () => {
        const error = (await rejection(createCheckoutSession(CONFIG, input))) as SaspayError;
        expect(error.code).toBe('bad_response');
      },
    );
  });
});

describe('vérification d’un paiement', () => {
  it('lit le statut réel, le montant et la devise', async () => {
    await withFetch(
      () => json({ data: { id: 'pay_1', status: 'success', amount: '12500.00', net_amount: '12000.00', currency: 'xof', metadata: { attempt_id: 'att_1' } } }),
      async (calls) => {
        const payment = await verifyPayment(CONFIG, 'pay 1/../x');
        expect(calls[0]?.url).toBe('https://api.saspay.me/api/v1/payments/pay%201%2F..%2Fx/verify/');
        expect(calls[0]?.init.method).toBe('GET');
        expect(payment).toMatchObject({ id: 'pay_1', status: 'SUCCESS', amount: '12500.00', netAmount: '12000.00', currency: 'XOF' });
      },
    );
  });

  it('range un statut inconnu en UNKNOWN : jamais crédité', async () => {
    await withFetch(
      () => json({ data: { id: 'pay_1', status: 'authorized' } }),
      async () => {
        expect((await verifyPayment(CONFIG, 'pay_1')).status).toBe('UNKNOWN');
      },
    );
  });
});
