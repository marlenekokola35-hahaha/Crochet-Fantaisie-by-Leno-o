import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FeedbackVoices } from '@/components/landing/FeedbackVoices';
import { FeedbackInvite } from '@/components/shop/FeedbackInvite';
import { FeedbackSheet } from '@/components/shop/FeedbackSheet';
import { StarRating } from '@/components/shop/StarRating';
import { StarsSummary } from '@/components/shop/StarsSummary';
import { buildReservationThanksEmail, type ReservationEmailData } from '@/server/services/reservation-email-templates';
import { EMPTY_FEEDBACK_SUMMARY, type PublicFeedbackSummary } from '@/server/services/feedback.service';

vi.mock('next/navigation', () => ({ usePathname: () => '/admin' }));
vi.mock('next/link', () => ({ default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a> }));

const read = (file: string) => readFileSync(path.join(process.cwd(), file), 'utf8');
afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

const summary = (overrides: Partial<PublicFeedbackSummary> = {}): PublicFeedbackSummary => ({ count: 8, average: 4.6, showStars: true, comments: [], ...overrides });

describe('retours clientes — branchement', () => {
  it('fenêtre montée derrière son interrupteur, styles chargés partout', () => {
    const layout = read('src/app/(boutique)/layout.tsx');
    expect(layout).toContain('{FEEDBACK_ENABLED && <FeedbackSheet />}');
    expect(layout).toContain("import '@/styles/feedback.css'");
  });

  it('pas de bouton flottant : la fenêtre s’ouvre depuis le pied de page et l’invitation de la confirmation (décision D1)', () => {
    const footer = read('src/components/shop/Footer.tsx');
    expect(footer).toContain('FEEDBACK_ENABLED &&');
    expect(footer).toContain('FEEDBACK_TEXT.footerLink');
    expect(footer).toContain('FEEDBACK_OPEN_ATTRIBUTE');
    expect(read('src/components/shop/ReservationConfirmation.tsx')).toContain('<FeedbackInvite reference={reservation.reference} />');
    expect(read('src/components/shop/FeedbackSheet.tsx')).not.toMatch(/position:\s*fixed/);
  });

  it('la fenêtre est fermée et vide au premier affichage', () => {
    const html = renderToStaticMarkup(<FeedbackSheet />);
    expect(html).toMatch(/^<dialog[^>]*class="ws fb"/);
    expect(html).not.toContain('<form');
  });

  it('l’invitation porte la référence de réservation et l’attribut d’ouverture ; elle disparaît si les avis sont coupés', async () => {
    const html = renderToStaticMarkup(<FeedbackInvite reference="LOC-7K3M9QXP" />);
    expect(html).toContain('data-feedback-open');
    expect(html).toContain('data-feedback-reference="LOC-7K3M9QXP"');
    vi.resetModules();
    vi.stubEnv('NEXT_PUBLIC_FEEDBACK_ENABLED', '0');
    const off = await import('@/components/shop/FeedbackInvite');
    expect(renderToStaticMarkup(<off.FeedbackInvite reference="LOC-7K3M9QXP" />)).toBe('');
  });

  it('l’ouverture par l’adresse ne garde que le paramètre `avis`, le retire de l’adresse, et ne s’ouvre pas avec Ctrl ou Maj', () => {
    const code = read('src/components/shop/FeedbackSheet.tsx');
    expect(code).toContain('params.delete(FEEDBACK_REFERENCE_PARAM)');
    expect(code).toContain('window.history.replaceState');
    expect(code).toContain('event.metaKey || event.ctrlKey || event.shiftKey || event.altKey');
    expect(code).toContain('cleanReference(reference)');
  });

  it('le message et les coordonnées ne partent pas si la cliente ne les a pas demandés : le champ piège est présent et caché', () => {
    const code = read('src/components/shop/FeedbackSheet.tsx');
    expect(code).toContain('cx__trap');
    expect(code).toContain('aria-hidden="true"');
  });
});

describe('étoiles', () => {
  it('saisie : de vrais boutons radio, un nom accessible par étoile, la note retirable quand elle est facultative', () => {
    const html = renderToStaticMarkup(<StarRating legend="Votre note" value={3} onChange={() => undefined} clearable />);
    expect(html.match(/type="radio"/g)).toHaveLength(5);
    expect(html).toContain('aria-label="3 étoiles sur 5"');
    expect(html).toContain('aria-label="1 étoile sur 5"');
    expect(html.match(/is-on/g)).toHaveLength(3); // les étoiles d'avant la note cochée s'allument aussi
    expect(html).toContain('Retirer ma note');
    expect(html).toContain('Correct'); // le nom de la note (3 = Correct) est écrit : l'état n'est pas donné par la couleur seule
  });

  it('résumé : la moyenne remplit les étoiles au prorata et se lit « Note moyenne : 4,6 sur 5 »', () => {
    const html = renderToStaticMarkup(<StarsSummary average={4.6} count={8} />);
    expect(html).toContain('aria-label="Note moyenne : 4,6 sur 5"');
    expect(html).toContain('width:92%');
    expect(html).toContain('8 avis');
  });
});

describe('accueil — « Ce que disent nos clientes »', () => {
  it('rien à montrer, rien d’affiché (aucun bloc vide)', () => {
    expect(renderToStaticMarkup(<FeedbackVoices summary={EMPTY_FEEDBACK_SUMMARY} />)).toBe('');
    expect(renderToStaticMarkup(<FeedbackVoices summary={summary({ showStars: false, average: null, count: 3 })} />)).toBe('');
  });

  it('étoiles seules à partir du seuil ; citations avec prénom et mention « Cliente vérifiée »', () => {
    const stars = renderToStaticMarkup(<FeedbackVoices summary={summary()} />);
    expect(stars).toContain('Ce que disent nos clientes');
    expect(stars).toContain('Note moyenne : 4,6 sur 5');
    expect(stars).not.toContain('<blockquote');
    const withQuote = renderToStaticMarkup(<FeedbackVoices summary={summary({ comments: [{ id: 'a', firstName: 'Awa', message: 'Magnifique, merci <3', rating: 5, verified: true, date: '2026-12-10' }] })} />);
    expect(withQuote).toContain('Magnifique, merci &lt;3');
    expect(withQuote).toContain('— Awa');
    expect(withQuote).toContain('Cliente vérifiée');
  });

  it('une citation seule suffit à montrer la section, sans étoiles', () => {
    const html = renderToStaticMarkup(<FeedbackVoices summary={summary({ showStars: false, average: null, count: 2, comments: [{ id: 'a', firstName: 'Awa', message: 'Superbe', rating: 5, verified: false, date: '2026-12-10' }] })} />);
    expect(html).toContain('<blockquote');
    expect(html).not.toContain('Note moyenne');
    expect(html).not.toContain('Cliente vérifiée');
  });

  it('la page d’accueil montre la section sous les témoignages, et rien si les avis sont coupés', () => {
    const page = read('src/app/(boutique)/page.tsx');
    expect(page).toContain('<FeedbackVoices summary={feedback} />');
    expect(page).toContain('FEEDBACK_ENABLED ? await getPublicFeedbackSummary() : EMPTY_FEEDBACK_SUMMARY');
  });
});

describe('e-mail de remerciement', () => {
  const data = (links: Record<string, unknown>): ReservationEmailData =>
    ({
      storeName: 'By Leno’o', reference: 'LOC-AB12', status: 'CLOSED', customerName: 'Awa', customerPhone: '+2250700000000', customerEmail: 'awa@example.com', occasion: null, lines: [],
      pickupAt: new Date('2027-03-11T15:00:00Z'), returnAt: new Date('2027-03-12T15:00:00Z'), commune: 'Cocody', neighborhood: null, address: null, hasPosition: false,
      rentalNet: 0, discountAmount: 0, deliveryFee: null, downPayment: 0, depositTotal: 0, rentalOutstanding: 0, holdUntil: null, customerNote: null, latePercent: 10, latePerDay: 4000, canReply: true,
      links: { request: null, conditions: null, collection: 'https://leno.example/collection', sellerAdmin: null, customerWhatsapp: null, ...links },
    }) as unknown as ReservationEmailData;

  it('propose « Donner mon avis » avec le lien qui ouvre la fenêtre sur la référence', () => {
    const mail = buildReservationThanksEmail(data({ feedback: 'https://leno.example/?avis=LOC-AB12' }));
    expect(mail.html).toContain('Donner mon avis');
    expect(mail.html).toContain('https://leno.example/?avis=LOC-AB12');
    expect(mail.text).toContain('https://leno.example/?avis=LOC-AB12');
  });

  it('sans lien (avis coupés ou adresse du site inconnue) : le mail reste complet, sans bouton cassé', () => {
    for (const links of [{}, { feedback: null }, { feedback: 'javascript:alert(1)' }]) {
      const mail = buildReservationThanksEmail(data(links));
      expect(mail.html).not.toContain('Donner mon avis');
      expect(mail.html).not.toContain('javascript:');
      expect(mail.html).toContain('Voir la collection');
    }
  });
});
