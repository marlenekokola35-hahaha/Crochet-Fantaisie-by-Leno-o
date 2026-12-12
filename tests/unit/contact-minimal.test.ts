import { describe, expect, it } from 'vitest';
import { HOME_CONTACT } from '@/content/home';
import { buildMinimalContactPayload, readContactTarget, toMinimalErrors, validateMinimalContact, type MinimalContactValues } from '@/lib/contact-minimal';
import { contactInputSchema } from '@/lib/validation/contact.schema';

const KEY = '0b9d6f1e-6a43-4d6a-9d0e-3f6a5c2b7e11';
const values = (overrides: Partial<MinimalContactValues> = {}): MinimalContactValues => ({
  name: 'Awa Koné',
  contact: '07 00 00 00 00',
  message: 'Bonjour, la robe verte est-elle libre le 14 mars ?',
  consent: true,
  companyFax: '',
  ...overrides,
});
const errorsOf = (overrides: Partial<MinimalContactValues> = {}) => validateMinimalContact(values(overrides), KEY);

describe('formulaire de contact minimal : un seul champ « WhatsApp ou e-mail »', () => {
  it('un « @ » dit une adresse e-mail, le reste est un numéro, vide ne dit rien', () => {
    expect(readContactTarget('  awa@exemple.com ')).toEqual({ channel: 'EMAIL', email: 'awa@exemple.com' });
    expect(readContactTarget('07 00 00 00 00')).toEqual({ channel: 'WHATSAPP', phone: '07 00 00 00 00' });
    expect(readContactTarget('+33 6 12 34 56 78')).toEqual({ channel: 'WHATSAPP', phone: '+33 6 12 34 56 78' });
    expect(readContactTarget('   ')).toEqual({ channel: null });
  });

  it('un numéro ivoirien part en WhatsApp avec l’indicatif 225, sans sujet à choisir', () => {
    const payload = buildMinimalContactPayload(values(), KEY);
    expect(payload).toMatchObject({ topic: 'OTHER', replyChannel: 'WHATSAPP', dialCode: '225', phone: '07 00 00 00 00', email: '', orderReference: '' });
    const parsed = contactInputSchema.parse(payload);
    expect(parsed.phoneE164).toBe('+2250700000000');
    expect(parsed.email).toBeUndefined();
  });

  it('un numéro étranger collé avec « + » garde son indicatif', () => {
    expect(contactInputSchema.parse(buildMinimalContactPayload(values({ contact: '+33 6 12 34 56 78' }), KEY)).phoneE164).toBe('+33612345678');
  });

  it('une adresse e-mail part en réponse par e-mail, sans numéro', () => {
    const parsed = contactInputSchema.parse(buildMinimalContactPayload(values({ contact: 'Awa@Exemple.com' }), KEY));
    expect(parsed.replyChannel).toBe('EMAIL');
    expect(parsed.email).toBe('awa@exemple.com');
    expect(parsed.phoneE164).toBeUndefined();
  });

  it('le corps envoyé passe le MÊME schéma que le serveur : aucune règle dupliquée', () => {
    expect(errorsOf()).toBeNull();
    expect(errorsOf({ contact: 'awa@exemple.com' })).toBeNull();
  });

  it('champ vide : message clair sur ce qu’on voit à l’écran, pas sur un canal interne', () => {
    expect(errorsOf({ contact: '' })?.contact).toBe(HOME_CONTACT.contactEmpty);
    expect(errorsOf({ contact: '   ' })?.contact).toBe(HOME_CONTACT.contactEmpty);
  });

  it('du texte sans « @ » n’est ni un numéro ni une adresse', () => {
    expect(errorsOf({ contact: 'awa.kone' })?.contact).toBe(HOME_CONTACT.contactInvalid);
  });

  it('numéro ou e-mail mal formés : le message du schéma est repris', () => {
    expect(errorsOf({ contact: '12' })?.contact).toBeDefined();
    expect(errorsOf({ contact: '0700000' })?.contact).toContain('10 chiffres');
    expect(errorsOf({ contact: 'awa@' })?.contact).toBe('Adresse e-mail invalide.');
    expect(errorsOf({ contact: 'awa@' }) && Object.keys(errorsOf({ contact: 'awa@' })!)).toEqual(['contact']);
  });

  it('nom, message et case sont signalés champ par champ', () => {
    const errors = errorsOf({ name: '', message: '', consent: false });
    expect(errors).toMatchObject({ name: 'Indiquez votre nom.', message: 'Écrivez votre message.' });
    expect(errors?.consent).toContain('Cochez la case');
    expect(errors).not.toHaveProperty('contact');
  });

  it('formulaire entièrement vide : les QUATRE erreurs d’un coup, pas une par clic', () => {
    const errors = errorsOf({ name: '', contact: '', message: '', consent: false });
    expect(Object.keys(errors ?? {}).sort()).toEqual(['consent', 'contact', 'message', 'name']);
    expect(errors?.contact).toBe(HOME_CONTACT.contactEmpty);
  });

  it('nom oublié ET numéro faux : les deux sont signalés ensemble', () => {
    const errors = errorsOf({ name: '', contact: '0700' });
    expect(errors?.name).toBe('Indiquez votre nom.');
    expect(errors?.contact).toContain('10 chiffres');
  });

  it('nom oublié, contact correct : seul le nom est signalé (la seconde passe n’invente rien)', () => {
    expect(Object.keys(errorsOf({ name: '' }) ?? {})).toEqual(['name']);
    expect(Object.keys(errorsOf({ name: '', contact: 'awa@exemple.com' }) ?? {})).toEqual(['name']);
  });

  it('les erreurs du serveur (VALIDATION_ERROR) sont ramenées sur les mêmes quatre champs', () => {
    const errors = toMinimalErrors({ phone: ['Ce numéro de téléphone n’est pas valide.'], idempotencyKey: ['Clé invalide.'], topic: ['Choisissez votre sujet.'] }, '12');
    expect(errors).toEqual({ contact: 'Ce numéro de téléphone n’est pas valide.' });
  });
});
