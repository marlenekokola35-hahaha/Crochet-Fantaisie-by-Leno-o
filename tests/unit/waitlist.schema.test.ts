import { describe, expect, it } from 'vitest';
import { waitlistInputSchema } from '@/lib/validation/waitlist.schema';

const valid = { firstName: 'Awa', dialCode: '225', phone: '07 07 07 07 07', consent: true };

describe('liste d’attente : validation', () => {
  it('numéro ivoirien normalisé en E.164, prénom nettoyé', () => {
    const result = waitlistInputSchema.safeParse({ ...valid, firstName: '  Awa  ' });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.firstName).toBe('Awa');
      expect(result.data.phoneE164.startsWith('+225')).toBe(true);
    }
  });

  it('le consentement est obligatoire', () => {
    expect(waitlistInputSchema.safeParse({ ...valid, consent: false }).success).toBe(false);
  });

  it('prénom trop court, numéro vide ou invalide : refusés', () => {
    expect(waitlistInputSchema.safeParse({ ...valid, firstName: 'A' }).success).toBe(false);
    expect(waitlistInputSchema.safeParse({ ...valid, phone: '' }).success).toBe(false);
    expect(waitlistInputSchema.safeParse({ ...valid, phone: 'abc' }).success).toBe(false);
  });
});
