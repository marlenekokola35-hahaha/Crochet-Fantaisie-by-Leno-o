import { describe, expect, it } from 'vitest';
import { checkCronAuth } from '@/server/services/rental-cron-auth';

describe('authentification de la tâche planifiée', () => {
  it('sans secret configuré, la tâche refuse de s’exécuter (jamais ouverte par défaut)', () => {
    expect(checkCronAuth('Bearer x', undefined)).toBe('unconfigured');
    expect(checkCronAuth(null, '')).toBe('unconfigured');
  });

  it('accepte exactement « Bearer <secret> »', () => {
    expect(checkCronAuth('Bearer s3cret-value', 's3cret-value')).toBe('ok');
  });

  it('refuse un en-tête absent, un mauvais secret, un secret de longueur différente et un schéma différent', () => {
    expect(checkCronAuth(null, 's3cret-value')).toBe('denied');
    expect(checkCronAuth('Bearer s3cret-valuf', 's3cret-value')).toBe('denied');
    expect(checkCronAuth('Bearer s3cret', 's3cret-value')).toBe('denied');
    expect(checkCronAuth('s3cret-value', 's3cret-value')).toBe('denied');
    expect(checkCronAuth('Basic s3cret-value', 's3cret-value')).toBe('denied');
  });
});
