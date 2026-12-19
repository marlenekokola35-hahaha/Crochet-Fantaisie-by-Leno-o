import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { SUSPECT_MESSAGE_NOTE, isSuspectNote } from '@/lib/constants/messages';
import { TRAP_DOM_NAME, trapDomId, trapDomProps } from '@/lib/shop/honeypot';

const root = process.cwd();
const read = (file: string) => readFileSync(path.join(root, file), 'utf8');

/** Formulaires qui portent un champ piège, avec le fichier qui le dessine. */
const FORMS = [
  'src/components/landing/LandingContactForm.tsx',
  'src/components/shop/ContactForm.tsx',
  'src/components/shop/WriteSheet.tsx',
  'src/components/shop/FeedbackSheet.tsx',
  'src/components/shop/ReservationForm.tsx',
  'src/components/shop/CheckoutForm.tsx',
  'src/components/shop/NewsletterForm.tsx',
  'src/components/shop/WaitlistForm.tsx',
];

describe('champ piège anti-robots — pas de nom que le remplissage automatique reconnaît', () => {
  it('le nom et l’identifiant dans le navigateur ne contiennent aucun mot d’identité (entreprise, fax, téléphone, adresse, site…)', () => {
    const forbidden = /company|fax|phone|tel\b|address|adresse|email|mail|name|nom|site|url|web|org|societe|société/i;
    expect(TRAP_DOM_NAME).not.toMatch(forbidden);
    expect(trapDomId('contact-1')).not.toMatch(forbidden);
    expect(trapDomProps.name).toBe(TRAP_DOM_NAME);
  });

  it('hors du parcours clavier, sans remplissage automatique, ignoré des gestionnaires de mots de passe', () => {
    expect(trapDomProps).toMatchObject({ tabIndex: -1, autoComplete: 'off', inputMode: 'none', 'data-lpignore': 'true', 'data-1p-ignore': 'true', 'data-bwignore': 'true', 'data-form-type': 'other' });
  });

  it.each(FORMS)('%s : utilise le champ piège durci, plus de name/id « companyFax » dans le navigateur', (file) => {
    const code = read(file);
    expect(code).toContain('{...trapDomProps}');
    expect(code).toContain('trapDomId(');
    expect(code).not.toMatch(/name="companyFax"/);
    expect(code).not.toMatch(/id\(\s*'companyFax'\s*\)/);
    expect(code).not.toMatch(/\{\.\.\.text\('companyFax'\)\}/);
  });

  it('aucun autre composant ne redessine un champ nommé « companyFax » ou « fax » dans le navigateur', () => {
    const offenders: string[] = [];
    const walk = (dir: string) => {
      for (const entry of readdirSync(path.join(root, dir), { withFileTypes: true })) {
        const rel = `${dir}/${entry.name}`;
        if (entry.isDirectory()) walk(rel);
        else if (/\.tsx$/.test(entry.name) && /name="companyFax"|id=\{[^}]*fax[^}]*\}/i.test(read(rel))) offenders.push(rel);
      }
    };
    walk('src/components');
    expect(offenders).toEqual([]);
  });

  it('le serveur lit toujours la clé `companyFax` du corps de la requête (seul le DOM a changé)', () => {
    expect(read('src/server/contact-guards.ts')).toContain('companyFax');
  });
});

describe('message suspect', () => {
  it('la note est reconnue telle quelle, et seulement elle', () => {
    expect(isSuspectNote(SUSPECT_MESSAGE_NOTE)).toBe(true);
    expect(isSuspectNote('À rappeler jeudi')).toBe(false);
    expect(isSuspectNote(null)).toBe(false);
    expect(isSuspectNote(undefined)).toBe(false);
  });
});
