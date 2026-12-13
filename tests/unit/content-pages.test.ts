import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { contractClauses } from '@/content/rental-terms';
import { rentalFaqItems } from '@/content/rental-faq';
import { howItWorksGlance, howItWorksSteps, rulesToKnow } from '@/content/how-it-works';
import { rentalConditions } from '@/content/rental-conditions';
import { DEPOSIT_RANGE, DELIVERY_FEE_RANGE, LATE_EXAMPLE_DEPOSIT, creationBalancePercent, fcfa, hours, lateFeePerDay, percent, siteRulesFrom, type SiteRules } from '@/content/site-rules';
import { CONTACT, PHOTOGRAPHERS, customParcours } from '@/content/studio-pages';
import { MAX_RESERVATION_LINES } from '@/lib/constants/reservation';
import { buildContractData, type ContractSource } from '@/lib/rental/desk/contract';
import { RENTAL_SETTINGS_DEFAULTS } from '@/lib/rental/desk/settings';
import { breadcrumbJsonLd, faqPageJsonLd, jsonLdScript, localBusinessJsonLd } from '@/lib/seo/content-json-ld';
import { contentMetadata } from '@/lib/seo/content-metadata';
import { CONTENT_PAGES, contentLinks, contentPage, contentSiteUrl, contentSitemapEntries } from '@/lib/seo/content-pages';

const RULES: SiteRules = siteRulesFrom(RENTAL_SETTINGS_DEFAULTS);
const flat = (text: string): string => text.replace(/[\u00a0\u202f]/g, ' ');

/** Tous les textes publics d'une série de règles, à plat : sert aux contrôles « rien d'inventé ». */
function allPublicText(rules: SiteRules): string {
  return flat(
    [
      ...howItWorksSteps(rules).flatMap((step) => [step.title, step.text]),
      ...howItWorksGlance(rules).flatMap((step) => [step.title, step.text]),
      ...rulesToKnow(rules).flatMap((item) => [item.title, item.text]),
      ...rentalFaqItems(rules).flatMap((item) => [item.question, item.answer]),
      ...rentalConditions(rules).flatMap((section) => [section.title, ...section.paragraphs]),
      PHOTOGRAPHERS.intro,
      PHOTOGRAPHERS.lead,
      ...PHOTOGRAPHERS.blocks.flatMap((block) => [block.title, block.text]),
      ...customParcours(rules).flatMap((parcours) => [parcours.title, ...parcours.lead, ...parcours.points]),
      CONTACT.intro,
      CONTACT.zone,
      CONTACT.privacy,
    ].join('\n'),
  );
}

describe('règles publiques', () => {
  it('formatent les montants et pourcentages avec des espaces insécables', () => {
    expect(fcfa(30_000)).toBe('30\u00a0000\u00a0FCFA');
    expect(fcfa(500)).toBe('500\u00a0FCFA');
    expect(percent(50)).toBe('50\u00a0%');
  });

  it('le solde d’une commande de création complète l’avance à 100 % (D-40)', () => {
    expect(creationBalancePercent({ creationAdvancePercent: 50 })).toBe(50);
    expect(creationBalancePercent({ creationAdvancePercent: 30 })).toBe(70);
  });

  it('un jour de retard se chiffre comme dans le décompte du retour', () => {
    expect(lateFeePerDay({ latePenaltyPercent: 10 })).toBe(4_000);
    expect(lateFeePerDay({ latePenaltyPercent: 15 }, 33_333)).toBe(5_000);
  });
});

describe('Comment ça marche', () => {
  it('huit étapes, dans l’ordre du cahier des charges (§17.5)', () => {
    expect(howItWorksSteps(RULES).map((step) => step.title)).toEqual(['Choisir', 'Demander', 'Confirmer', 'Payer', 'Recevoir et essayer', 'Profiter', 'Retourner', 'Clôturer']);
  });

  it('le résumé de l’accueil garde les mêmes huit titres, dans le même ordre, et suit les mêmes réglages', () => {
    expect(howItWorksGlance(RULES).map((step) => step.title)).toEqual(howItWorksSteps(RULES).map((step) => step.title));
    const changed = siteRulesFrom({ ...RENTAL_SETTINGS_DEFAULTS, downPaymentPercent: 30, holdHours: 72, depositRefundHours: 36 });
    const text = howItWorksGlance(changed).map((step) => step.text).join(' ');
    // Les nombres du site s'écrivent avec une espace insécable : on compare avec les mêmes fonctions de mise en forme.
    expect(text).toContain(`acompte de ${percent(30)}`);
    expect(text).toContain(`pendant ${hours(72)}`);
    expect(text).toContain(`au plus tard ${hours(36)}`);
  });

  it('les nombres suivent les réglages : acompte, blocage, pénalité, restitution, annulation', () => {
    const changed = siteRulesFrom({ ...RENTAL_SETTINGS_DEFAULTS, downPaymentPercent: 30, holdHours: 72, latePenaltyPercent: 15, depositRefundHours: 36, cancelRefundPercent: 40 });
    const text = allPublicText(changed);
    expect(text).toContain('acompte de 30 %');
    expect(text).toContain('pendant 72 h');
    expect(text).toContain('15 % de la caution par jour');
    expect(text).toContain('au plus tard 36 h');
    expect(text).toContain('40 % de l’acompte');
    expect(text).not.toContain('acompte de 50 %');
    expect(text).not.toContain('pendant 48 h');
  });

  it('couvre les six règles que la page doit expliquer : caution, retard, nettoyage, dégâts, perte, annulation', () => {
    expect(rulesToKnow(RULES).map((item) => item.title)).toEqual(['La caution', 'Le retard', 'Le nettoyage', 'Les dégâts', 'La perte', 'L’annulation']);
  });
});

describe('FAQ', () => {
  const items = rentalFaqItems(RULES);

  it('les treize questions du cahier des charges (§17.10), dans l’ordre', () => {
    expect(items.map((item) => flat(item.question))).toEqual([
      'Comment réserver une robe ?',
      'La réservation est-elle confirmée automatiquement ?',
      'Quel est le montant de l’acompte ?',
      'Quand la caution doit-elle être payée ?',
      'Quand la caution est-elle restituée ?',
      'Peut-on louer plusieurs robes ?',
      'Peut-on faire confectionner une robe à sa taille ?',
      'Peut-on louer une robe en dehors de Bouaké ?',
      'Comment se passe l’essayage ?',
      'Qui prend en charge le pressing ?',
      'Que se passe-t-il en cas de retard ?',
      'Que se passe-t-il si la robe est endommagée ou perdue ?',
      'Comment annuler une réservation ?',
    ]);
  });

  it('identifiants uniques (ancres de page), réponses en texte brut et non vides', () => {
    expect(new Set(items.map((item) => item.id)).size).toBe(items.length);
    for (const item of items) {
      expect(item.id).toMatch(/^[a-z]+(-[a-z]+)*$/);
      expect(item.answer.length).toBeGreaterThan(40);
      expect(item.answer).not.toMatch(/[<>{}]/);
      expect(item.answer).not.toMatch(/undefined|NaN|null/);
    }
  });

  it('le nombre de robes par demande vient de la limite du formulaire', () => {
    expect(flat(items.find((item) => item.id === 'plusieurs-robes')?.answer ?? '')).toContain(`jusqu’à ${MAX_RESERVATION_LINES} robes`);
  });
});

describe('rien d’inventé (CDC §20.1)', () => {
  const text = allPublicText(RULES);

  it('seuls des montants décidés apparaissent : fourchette de caution, frais de livraison, exemple de retard', () => {
    const allowed = new Set([DEPOSIT_RANGE.min, DEPOSIT_RANGE.max, DELIVERY_FEE_RANGE.min, DELIVERY_FEE_RANGE.max, LATE_EXAMPLE_DEPOSIT, lateFeePerDay(RULES)]);
    const found = [...text.matchAll(/(\d[\d ]*\d|\d) FCFA/g)].map((match) => Number((match[1] as string).replace(/ /g, '')));
    expect(found.length).toBeGreaterThan(0);
    for (const amount of found) expect(allowed.has(amount)).toBe(true);
  });

  it('seuls les pourcentages des réglages apparaissent', () => {
    // 80 % remboursés / 20 % retenus après paiement intégral (délai d'annulation de 72 h) : règle décidée le 12 déc. 2026 (v0.24), écrite dans les conditions.
    const allowed = new Set([RULES.downPaymentPercent, RULES.cancelRefundPercent, RULES.latePenaltyPercent, RULES.creationAdvancePercent, creationBalancePercent(RULES), 80, 20]);
    for (const match of text.matchAll(/(\d+) %/g)) expect(allowed.has(Number(match[1]))).toBe(true);
  });

  it('aucun tarif photographe ni prix de création : ils ne sont pas fournis', () => {
    const photographers = flat([PHOTOGRAPHERS.intro, PHOTOGRAPHERS.lead, ...PHOTOGRAPHERS.blocks.map((block) => block.text)].join(' '));
    expect(photographers).not.toMatch(/FCFA|\d/);
    const custom = flat(customParcours(RULES).flatMap((parcours) => parcours.points).join(' '));
    expect(custom).not.toMatch(/FCFA/);
  });

  it('les points en attente ne sont pas affirmés : tolérance de retard, date limite d’annulation, lieu du retour', () => {
    expect(text).not.toMatch(/tolérance|délai de grâce|date limite|jusqu’à \d+ jours avant|point de retour|nous récupérons/i);
  });

  it('pas de boutique : jamais de retrait ni d’adresse (D-38, §17.9)', () => {
    expect(text).toMatch(/ni boutique|ni retrait/i);
    expect(text).not.toMatch(/rue |avenue|quartier commerce/i);
  });

  it('les messages WhatsApp préremplis invitent à compléter, sans prix ni date inventés', () => {
    for (const message of [PHOTOGRAPHERS.whatsappMessage, CONTACT.whatsappMessage, ...customParcours(RULES).map((parcours) => parcours.whatsappMessage)]) {
      expect(message).toMatch(/^Bonjour Leno’o/);
      expect(message).not.toMatch(/FCFA/);
    }
  });
});

describe('cohérence avec le contrat', () => {
  const source: ContractSource = {
    issuedAt: new Date('2027-02-01T08:00:00Z'),
    reference: 'LOC-7K3M9QXP',
    storeName: 'Crochet Fantaisie by Leno’o',
    legalName: null,
    storePhone: '+2250153505327',
    customerName: 'Awa Koné',
    customerPhone: '+2250700000000',
    address: 'Commerce rue 12',
    pickupAt: new Date('2027-03-12T10:00:00Z'),
    returnAt: new Date('2027-03-13T10:00:00Z'),
    slots: 1,
    lines: [{ nameSnapshot: 'Robe Émeraude', referenceSnapshot: 'R001', sizeSnapshot: '38', rentalAmount: 25_000, depositAmount: LATE_EXAMPLE_DEPOSIT, replacementValueSnapshot: 90_000 }],
    rentalTotal: 25_000,
    discountAmount: 0,
    discountReason: null,
    deliveryFee: 500,
    downPayment: 12_500,
    depositTotal: LATE_EXAMPLE_DEPOSIT,
    depositDueAt: null,
    cancelRefundPercent: 40,
    latePenaltyPercent: 15,
    depositRefundHours: 36,
    idType: 'CNI',
  };

  it('pénalité, restitution et annulation disent la même chose sur le site et dans le contrat', () => {
    const rules = siteRulesFrom({ ...RENTAL_SETTINGS_DEFAULTS, cancelRefundPercent: 40, latePenaltyPercent: 15, depositRefundHours: 36 });
    const contract = flat(contractClauses(buildContractData(source)).join(' '));
    const site = flat([...rentalConditions(rules).flatMap((section) => section.paragraphs), ...rentalFaqItems(rules).map((item) => item.answer)].join(' '));
    for (const fact of ['15 % de la caution', '6 000 FCFA par jour', 'au plus tard 36 h', '40 % de l’acompte']) {
      expect(contract).toContain(fact);
      expect(site).toContain(fact);
    }
  });
});

describe('studio : photographes, sur mesure, contact', () => {
  it('deux parcours sur mesure distincts, chacun avec son message (RM-53)', () => {
    const [location, achat] = customParcours(RULES);
    expect(location?.id).toBe('location');
    expect(achat?.id).toBe('achat');
    expect(location?.whatsappMessage).toContain('LOCATION');
    expect(achat?.whatsappMessage).toContain('COMMANDER');
    expect(flat((achat?.points ?? []).join(' '))).toContain('avance de 50 %');
    // Texte de Leno'o du 13 déc. 2026 : le solde se règle avant la livraison ou l'expédition, chaque création a son propre tarif.
    expect(flat((achat?.points ?? []).join(' '))).toContain('Réglez le solde avant la livraison ou l’expédition');
    expect(flat((achat?.points ?? []).join(' '))).toContain('Chaque création possède son propre tarif');
    expect(flat((achat?.lead ?? []).join(' '))).toContain('Une pièce unique');
    expect(flat((location?.lead ?? []).join(' '))).toContain('confectionnée à vos mesures');
    expect(flat((location?.points ?? []).join(' '))).toContain('environ un mois');
  });

  it('l’avance d’une commande de création suit le réglage', () => {
    const [, achat] = customParcours(siteRulesFrom({ ...RENTAL_SETTINGS_DEFAULTS, creationAdvancePercent: 30 }));
    expect(flat((achat?.points ?? []).join(' '))).toContain('avance de 30 %');
  });
});

describe('référencement des pages de contenu', () => {
  it('chaque page a une adresse, un titre et une description uniques, dans les limites des moteurs de recherche', () => {
    expect(new Set(CONTENT_PAGES.map((page) => page.path)).size).toBe(CONTENT_PAGES.length);
    expect(new Set(CONTENT_PAGES.map((page) => page.title)).size).toBe(CONTENT_PAGES.length);
    expect(new Set(CONTENT_PAGES.map((page) => page.description)).size).toBe(CONTENT_PAGES.length);
    for (const page of CONTENT_PAGES) {
      expect(page.path).toMatch(/^\/[a-z]+(-[a-z]+)*$/);
      expect(page.title.length).toBeLessThanOrEqual(60);
      expect(page.description.length).toBeGreaterThanOrEqual(80);
      expect(page.description.length).toBeLessThanOrEqual(160);
      expect(page.priority).toBeGreaterThan(0);
      expect(page.priority).toBeLessThanOrEqual(1);
    }
  });

  it('chaque page de la liste a bien son fichier de page (pas de lien vers une 404)', () => {
    for (const page of CONTENT_PAGES) expect(existsSync(path.join(process.cwd(), 'src/app/(boutique)', page.path, 'page.tsx'))).toBe(true);
  });

  it('chaque page cite sa recherche locale : Bouaké ou la marque dans le titre ou la description', () => {
    for (const page of CONTENT_PAGES) expect(`${page.title} ${page.description}`).toMatch(/Bouaké|Crochet Fantaisie/);
  });

  it('plan du site : adresses absolues sans double barre, une entrée par page', () => {
    const entries = contentSitemapEntries('https://crochetfantaisie.com/', new Date('2027-01-01T00:00:00Z'));
    expect(entries).toHaveLength(CONTENT_PAGES.length);
    expect(entries[0]?.url).toBe('https://crochetfantaisie.com/comment-ca-marche');
    expect(entries.every((entry) => !entry.url.slice(8).includes('//'))).toBe(true);
  });

  it('menu et pied de page : un lien par page, intitulés courts', () => {
    const links = contentLinks();
    expect(links).toHaveLength(CONTENT_PAGES.length);
    expect(links.map((link) => link.href)).toContain('/faq');
    for (const link of links) expect(link.label.length).toBeLessThanOrEqual(28);
  });

  it('métadonnées : titre exact (sans modèle de titre), adresse canonique, aperçu de partage', () => {
    const page = contentPage('/faq');
    const metadata = contentMetadata(page);
    expect(metadata.title).toEqual({ absolute: page.title });
    expect(metadata.alternates?.canonical).toBe('/faq');
    expect(metadata.openGraph).toMatchObject({ url: '/faq', type: 'website', locale: 'fr_FR' });
  });

  it('l’adresse du site vient de NEXT_PUBLIC_SITE_URL, sans barre finale', () => {
    const previous = process.env.NEXT_PUBLIC_SITE_URL;
    process.env.NEXT_PUBLIC_SITE_URL = 'https://exemple.test///';
    expect(contentSiteUrl()).toBe('https://exemple.test');
    delete process.env.NEXT_PUBLIC_SITE_URL;
    expect(contentSiteUrl()).toBe('https://crochetfantaisie.com');
    if (previous !== undefined) process.env.NEXT_PUBLIC_SITE_URL = previous;
  });

  it('adresse saisie sans protocole : https:// ajouté ; variable vide ou inutilisable : domaine prévu', () => {
    const previous = process.env.NEXT_PUBLIC_SITE_URL;
    process.env.NEXT_PUBLIC_SITE_URL = 'by-leno-o.vercel.app';
    expect(contentSiteUrl()).toBe('https://by-leno-o.vercel.app');
    process.env.NEXT_PUBLIC_SITE_URL = '';
    expect(contentSiteUrl()).toBe('https://crochetfantaisie.com');
    process.env.NEXT_PUBLIC_SITE_URL = 'ftp://exemple.test';
    expect(contentSiteUrl()).toBe('https://crochetfantaisie.com');
    if (previous === undefined) delete process.env.NEXT_PUBLIC_SITE_URL;
    else process.env.NEXT_PUBLIC_SITE_URL = previous;
  });
});

describe('données structurées', () => {
  it('fil d’ariane : positions à partir de 1 et adresses absolues', () => {
    const data = breadcrumbJsonLd('https://crochetfantaisie.com/', [{ name: 'Accueil', path: '/' }, { name: 'FAQ', path: '/faq' }]) as { itemListElement: Array<{ position: number; item: string }> };
    expect(data.itemListElement.map((entry) => entry.position)).toEqual([1, 2]);
    expect(data.itemListElement[1]?.item).toBe('https://crochetfantaisie.com/faq');
  });

  it('FAQPage : une question et une réponse par entrée de la FAQ', () => {
    const items = rentalFaqItems(RULES);
    const data = faqPageJsonLd(items) as { '@type': string; mainEntity: Array<{ name: string; acceptedAnswer: { text: string } }> };
    expect(data['@type']).toBe('FAQPage');
    expect(data.mainEntity).toHaveLength(items.length);
    expect(data.mainEntity[0]?.name).toBe(items[0]?.question);
    expect(data.mainEntity[0]?.acceptedAnswer.text).toBe(items[0]?.answer);
  });

  it('activité locale : zone desservie à Bouaké, aucune adresse, seuls les liens valides en « sameAs »', () => {
    const data = localBusinessJsonLd({ siteUrl: 'https://crochetfantaisie.com', name: 'Crochet Fantaisie', city: 'Bouaké', sameAs: ['https://instagram.com/x', null, undefined, 'javascript:alert(1)', 'tiktok'] });
    expect(data).toMatchObject({ '@type': 'ClothingStore', areaServed: { '@type': 'City', name: 'Bouaké' }, sameAs: ['https://instagram.com/x'] });
    expect('address' in data).toBe(false);
    expect('telephone' in data).toBe(false);
    expect('sameAs' in localBusinessJsonLd({ siteUrl: 'https://x.test', name: 'N', city: 'Bouaké', sameAs: [] })).toBe(false);
  });

  it('la sérialisation ne peut pas fermer la balise script', () => {
    const script = jsonLdScript({ name: '</script><script>alert(1)</script>' });
    expect(script).not.toContain('<');
    expect(JSON.parse(script)).toEqual({ name: '</script><script>alert(1)</script>' });
  });
});

describe('schéma Prisma', () => {
  it('le groupe de routes (boutique) est celui du dépôt : les pages de contenu y sont rangées', () => {
    const schemaExists = existsSync(path.join(process.cwd(), 'prisma/schema.prisma'));
    expect(schemaExists).toBe(true);
    expect(readFileSync(path.join(process.cwd(), 'src/app/(boutique)/faq/page.tsx'), 'utf8')).toContain('contentPage(\'/faq\')');
  });
});
