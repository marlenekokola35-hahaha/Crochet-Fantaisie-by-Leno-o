import { describe, expect, it } from 'vitest';
import {
  ENGAGEMENT_EVENTS,
  EVENT_LABELS,
  FUNNEL_EVENTS,
  NEVER_TRACKED_PREFIXES,
  STEP_EVENTS,
  STORED_EVENT_TYPES,
  TARGET_LABELS,
  TRACK_EVENT_TYPES,
  TRACK_TARGETS,
  isTrackEventType,
} from '@/lib/analytics/events';
import { sanitizeTrackPath } from '@/lib/analytics/classify';
import { sanitizeAnalyticsUrl } from '@/lib/shop/analytics-event';
import { trackBodySchema } from '@/lib/validation/track.schema';
import { FUNNEL_STEPS } from '@/server/services/analytics-stats.service';

// Lot G : l'analytique mesure le parcours de LOCATION (et plus celui d'une boutique en ligne).
const KEY = 'b'.repeat(32);

describe('parcours de location : liste fermée', () => {
  it('suit la robe vue, les dates, l’ouverture du formulaire, la demande et l’acompte, dans cet ordre', () => {
    expect([...FUNNEL_EVENTS]).toEqual(['dress_view', 'dates_selected', 'request_started', 'request_submitted', 'deposit_paid']);
    expect([...ENGAGEMENT_EVENTS]).toEqual(['video_play']);
    expect(FUNNEL_STEPS.map((step) => step.key)).toEqual([...FUNNEL_EVENTS]);
  });

  it('chaque événement stocké et chaque bouton suivi a un libellé lisible pour le tableau Analytics', () => {
    for (const type of STORED_EVENT_TYPES) expect(EVENT_LABELS[type]).toBeTruthy();
    for (const target of TRACK_TARGETS) expect(TARGET_LABELS[target]).toBeTruthy();
  });

  it('les anciens événements de boutique en ligne n’existent plus', () => {
    for (const old of ['product_view', 'add_to_cart', 'remove_from_cart', 'checkout_started', 'order_submitted']) {
      expect(isTrackEventType(old)).toBe(false);
      expect(trackBodySchema.safeParse({ visitorKey: KEY, type: old, path: '/' }).success).toBe(false);
    }
  });

  it('accepte chaque étape du parcours, avec ou sans page, et la lecture de vidéo', () => {
    for (const type of STEP_EVENTS) expect(TRACK_EVENT_TYPES).toContain(type);
    for (const type of STEP_EVENTS.filter((candidate) => candidate !== 'dress_view')) {
      expect(trackBodySchema.safeParse({ visitorKey: KEY, type }).success).toBe(true);
    }
  });

  it('une fiche robe vue doit dire quelle page', () => {
    expect(trackBodySchema.safeParse({ visitorKey: KEY, type: 'dress_view' }).success).toBe(false);
    expect(trackBodySchema.safeParse({ visitorKey: KEY, type: 'dress_view', path: '/robe/robe-demo' }).success).toBe(true);
  });

  it('aucun texte libre ni donnée de cliente ne peut accompagner une étape', () => {
    expect(trackBodySchema.safeParse({ visitorKey: KEY, type: 'request_submitted', phone: '0102030405' }).success).toBe(false);
    expect(trackBodySchema.safeParse({ visitorKey: KEY, type: 'deposit_paid', amount: 25000 }).success).toBe(false);
  });
});

describe('pages jamais mesurées : la confirmation de demande porte la référence LOC-…', () => {
  it('liste /reservation parmi les préfixes exclus, côté maison comme côté Vercel Analytics', () => {
    expect(NEVER_TRACKED_PREFIXES).toContain('/reservation');
    expect(sanitizeTrackPath('/reservation/confirmation')).toBeNull();
    expect(sanitizeAnalyticsUrl('https://exemple.test/reservation/confirmation?ref=LOC-000123')).toBeNull();
  });

  it('mesure toujours une fiche robe, sans paramètre', () => {
    expect(sanitizeTrackPath('/robe/robe-demo?utm_source=instagram')).toBe('/robe/robe-demo');
  });
});
