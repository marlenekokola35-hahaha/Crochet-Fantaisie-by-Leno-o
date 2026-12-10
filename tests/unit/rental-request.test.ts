import { describe, expect, it } from 'vitest';
import { latestPickupInstant, occupationFor } from '@/lib/rental/availability';
import { isSelectionValid, type CalendarContext } from '@/lib/rental/calendar';
import { buildQuote, priceLine } from '@/lib/rental/quote';
import { bookingWindow, constrainedPickupFrom, formatTimeInput, isDueImmediately, isoDay, parseDay, parsePickupAt, suggestedPickupTime } from '@/lib/rental/request';
import { DEFAULT_RENTAL_SETTINGS } from '@/lib/rental/rules';

const at = (iso: string) => new Date(`2026-${iso}:00Z`);
const day = (md: string) => at(`${md}T00:00`);

describe('jour et heure de la demande (RM-48)', () => {
  it('lit un jour « AAAA-MM-JJ » et le rend à l’identique', () => {
    expect(parseDay('2026-12-03')).toEqual(day('12-03'));
    expect(isoDay(day('12-03'))).toBe('2026-12-03');
  });

  it('refuse les dates qui n’existent pas ou mal écrites', () => {
    for (const bad of ['', '2026-02-30', '2026-13-01', '2026-1-5', '03/12/2026', '2026-12-03T10:00', 'demain']) expect(parseDay(bad)).toBeNull();
  });

  it('jour + heure → instant (Bouaké est à UTC+0)', () => {
    expect(parsePickupAt('2026-12-03', '10:30')).toEqual(at('12-03T10:30'));
    expect(parsePickupAt('2026-12-03', '24:00')).toBeNull();
    expect(parsePickupAt('2026-12-03', '9:00')).toBeNull();
    expect(parsePickupAt('2026-02-30', '10:00')).toBeNull();
  });

  it('le retour tombe à la MÊME heure, après autant de tranches de 24 h (RM-06)', () => {
    expect(bookingWindow('2026-12-03', '10:00', 1)).toEqual({ pickupAt: at('12-03T10:00'), returnAt: at('12-04T10:00') });
    expect(bookingWindow('2026-12-03', '10:00', 3)?.returnAt).toEqual(at('12-06T10:00'));
    expect(bookingWindow('2026-12-03', '10:00', 0)).toBeNull();
    expect(bookingWindow('2026-12-03', '10:00', 1.5)).toBeNull();
  });
});

describe('heure de livraison proposée (RM-49)', () => {
  it('un jour entièrement libre ne contraint rien : pas de « à partir de minuit »', () => {
    expect(constrainedPickupFrom(day('12-03'), day('12-03'))).toBeNull();
    expect(constrainedPickupFrom(day('12-03'), null)).toBeNull();
    expect(suggestedPickupTime(day('12-03'), day('12-03'))).toBe('10:00');
  });

  it('une remise en disponibilité l’après-midi repousse l’heure proposée', () => {
    expect(constrainedPickupFrom(day('12-03'), at('12-03T14:30'))).toEqual(at('12-03T14:30'));
    expect(suggestedPickupTime(day('12-03'), at('12-03T14:30'))).toBe('14:30');
  });

  it('une remise en disponibilité tôt le matin ne fait pas descendre sous 10 h', () => {
    expect(suggestedPickupTime(day('12-03'), at('12-03T08:00'))).toBe('10:00');
  });

  it('une location qui suit de près ramène l’heure proposée sous sa limite', () => {
    expect(suggestedPickupTime(day('12-03'), day('12-03'), at('12-03T08:15'))).toBe('08:15');
  });

  it('formate une heure pour un champ « time »', () => {
    expect(formatTimeInput(at('12-03T07:05'))).toBe('07:05');
  });

  it('la caution est due « tout de suite » si l’échéance tombe à moins d’un jour', () => {
    expect(isDueImmediately(at('12-01T09:00'), at('12-01T09:00'))).toBe(true);
    expect(isDueImmediately(at('12-02T08:00'), at('12-01T09:00'))).toBe(true);
    expect(isDueImmediately(at('12-05T09:00'), at('12-01T09:00'))).toBe(false);
  });
});

describe('heure limite de remise avant la location suivante', () => {
  const buffer = 24;
  // Une autre location commence le 16 décembre à 10 h.
  const next = occupationFor(at('12-16T10:00'), at('12-17T10:00'), buffer);

  it('3 jours à partir du 12 : la remise doit avoir lieu au plus tard le 12 à 10 h', () => {
    // 12 décembre + 3 × 24 h de location + 24 h de battement = 16 décembre : même heure que le début de la location suivante.
    expect(latestPickupInstant(day('12-12'), 3, [next], buffer)).toEqual(at('12-12T10:00'));
  });

  it('rien ne suit : aucune borne', () => {
    expect(latestPickupInstant(day('12-12'), 3, [], buffer)).toBeNull();
  });

  it('la borne tombe un autre jour : aucune borne ce jour-là', () => {
    expect(latestPickupInstant(day('12-08'), 3, [next], buffer)).toBeNull();
  });

  it('jour impossible : null', () => {
    expect(latestPickupInstant(day('12-16'), 1, [next], buffer)).toBeNull();
  });
});

describe('sélection encore valide après un rechargement des disponibilités', () => {
  const context = (occupations: CalendarContext['occupations']): CalendarContext => ({ occupations, bufferHours: 24, earliestDay: day('12-01'), now: at('11-30T09:00') });

  it('sans sélection : valide', () => {
    expect(isSelectionValid({ startDay: null, slots: 0 }, context([]))).toBe(true);
  });

  it('jour toujours libre et durée qui tient : valide', () => {
    expect(isSelectionValid({ startDay: day('12-10'), slots: 2 }, context([]))).toBe(true);
  });

  it('notre propre demande vient d’occuper ces dates : la sélection n’est plus valide', () => {
    const mine = occupationFor(at('12-10T10:00'), at('12-12T10:00'), 24);
    expect(isSelectionValid({ startDay: day('12-10'), slots: 2 }, context([mine]))).toBe(false);
  });

  it('une autre réservation raccourcit ce qui tient : la durée choisie ne tient plus', () => {
    const other = occupationFor(at('12-13T10:00'), at('12-14T10:00'), 24);
    expect(isSelectionValid({ startDay: day('12-10'), slots: 2 }, context([other]))).toBe(true);
    expect(isSelectionValid({ startDay: day('12-10'), slots: 3 }, context([other]))).toBe(false);
  });
});

describe('devis d’une demande (RM-02, RM-05, RM-18, RM-27)', () => {
  const rates = { price24h: 25000, pricePerExtraDay: 15000, depositAmount: 40000 };
  const now = at('11-30T09:00');

  it('24 h : prix de base ; deux jours : base + une tranche supplémentaire (RM-06)', () => {
    expect(priceLine(rates, 1)).toEqual({ ok: true, rental: 25000, deposit: 40000 });
    expect(priceLine(rates, 2)).toEqual({ ok: true, rental: 40000, deposit: 40000 });
  });

  it('un tarif absent n’est jamais deviné ni compté comme 0 (RM-03)', () => {
    expect(priceLine({ ...rates, price24h: null }, 1)).toEqual({ ok: false, reason: 'PRICE_MISSING' });
    expect(priceLine({ ...rates, pricePerExtraDay: null }, 2)).toEqual({ ok: false, reason: 'EXTRA_DAY_PRICE_MISSING' });
    expect(priceLine({ ...rates, pricePerExtraDay: null }, 1).ok).toBe(true);
  });

  it('une caution absente refuse la ligne ; une caution de 0 est acceptée (D-32)', () => {
    expect(priceLine({ ...rates, depositAmount: null }, 1)).toEqual({ ok: false, reason: 'DEPOSIT_MISSING' });
    expect(priceLine({ ...rates, depositAmount: 0 }, 1)).toEqual({ ok: true, rental: 25000, deposit: 0 });
  });

  it('une robe, 24 h : acompte 50 %, solde, caution, blocage de 48 h', () => {
    const quote = buildQuote({ dresses: [rates], slots: 1, pickupAt: at('12-20T10:00'), now, settings: DEFAULT_RENTAL_SETTINGS });
    expect(quote.ok).toBe(true);
    if (!quote.ok) return;
    expect(quote.amounts).toMatchObject({ total: 25000, downPayment: 12500, balance: 12500, deposit: 40000 });
    expect(quote.holdUntil).toEqual(at('12-02T09:00'));
    // Caution due 14 jours avant la livraison (RM-27).
    expect(quote.depositDueAt).toEqual(at('12-06T10:00'));
  });

  it('plusieurs robes, mêmes dates : les montants s’additionnent (RM-18, P-08)', () => {
    const quote = buildQuote({ dresses: [rates, { price24h: 18000, pricePerExtraDay: 10000, depositAmount: 30000 }], slots: 1, pickupAt: at('12-20T10:00'), now, settings: DEFAULT_RENTAL_SETTINGS });
    expect(quote.ok).toBe(true);
    if (!quote.ok) return;
    expect(quote.lines).toEqual([
      { rentalAmount: 25000, depositAmount: 40000 },
      { rentalAmount: 18000, depositAmount: 30000 },
    ]);
    expect(quote.amounts).toMatchObject({ total: 43000, downPayment: 21500, balance: 21500, deposit: 70000 });
  });

  it('demande faite moins de 14 jours avant : l’échéance de la caution est ramenée à maintenant, jamais dans le passé', () => {
    const quote = buildQuote({ dresses: [rates], slots: 1, pickupAt: at('12-08T10:00'), now, settings: DEFAULT_RENTAL_SETTINGS });
    expect(quote.ok && quote.depositDueAt).toEqual(now);
  });

  it('signale la ligne en cause', () => {
    const quote = buildQuote({ dresses: [rates, { ...rates, price24h: null }], slots: 1, pickupAt: at('12-20T10:00'), now, settings: DEFAULT_RENTAL_SETTINGS });
    expect(quote).toEqual({ ok: false, reason: 'PRICE_MISSING', lineIndex: 1 });
  });
});
