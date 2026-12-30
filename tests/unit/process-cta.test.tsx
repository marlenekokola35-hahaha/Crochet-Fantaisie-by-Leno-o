import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { LenooCta } from '@/components/landing/LenooCta';
import { ProcessusBlock } from '@/components/landing/ProcessusBlock';
import { HOME_CTA, HOME_PROCESS } from '@/content/home';
import { TRACK_TARGETS } from '@/lib/analytics/events';

vi.mock('next/link', () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode } & Record<string, unknown>) => (
    <a href={href} {...(rest as object)}>
      {children}
    </a>
  ),
}));

const text = (html: string) => html.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ');
const css = readFileSync(path.join(process.cwd(), 'src/styles/process-cta.css'), 'utf8');

describe('accueil v0.33 : processus, appel à l’action, fondu du héros', () => {
  it('Processus : titre, vidéo, texte puis bouton secondaire vers /comment-ca-marche (ordre du téléphone dans le HTML)', () => {
    const html = renderToStaticMarkup(<ProcessusBlock />);
    expect(html).toContain('<section id="processus" class="ed proc" aria-labelledby="processus-title">');
    expect(html).toContain('<h2 id="processus-title" class="ed__title">');
    expect(text(html)).toContain('Processus');
    expect(text(html)).not.toContain('Comment ça marche');
    expect(html).toContain('<video');
    expect(html).toContain('/video/processus.webm');
    const order = ['proc__pin', 'proc__head', 'proc__media', 'proc__body'].map((name) => html.indexOf(name));
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    // Ordinateur : le titre et la vidéo sont dans la même colonne épinglée ; le texte, à droite, est en deux temps.
    const pin = html.slice(html.indexOf('proc__pin'), html.indexOf('proc__body'));
    expect(pin).toContain('proc__head');
    expect(pin).toContain('<video');
    expect(html.slice(html.indexOf('proc__body')).match(/class="proc__beat"/g)?.length).toBe(2);
    expect(html).toContain(HOME_PROCESS.lead);
    expect(html).toContain('href="/comment-ca-marche"');
    expect(html).toContain('data-track="process_link"');
    expect(text(html)).toContain('Découvrir notre processus');
    expect(html).not.toContain('<em'); // aucune italique : le bouton suit les autres boutons secondaires
    expect(html).not.toContain('→'); // bouton secondaire sans flèche
    expect(html).not.toContain('btn-process__arrow');
  });

  it('Processus : le texte est conçu pour convertir sans rien inventer (pas de chiffre, pas de délai)', () => {
    expect(HOME_PROCESS.text).toContain('WhatsApp');
    expect(`${HOME_PROCESS.lead} ${HOME_PROCESS.text}`).not.toMatch(/\d/);
  });

  it('CTA : photo, titre, texte de Leno’o, « Réserver maintenant » vers la collection et « Découvrir notre processus »', () => {
    const html = renderToStaticMarkup(<LenooCta whatsappHref="https://wa.me/2250700000000" reservationOpen />);
    expect(html).toContain('/brand/cta-lenoo-large.webp');
    expect(html).toContain('/brand/cta-lenoo-portrait.webp');
    expect(text(html)).toContain('Une occasion particulière en vue ?');
    expect(html).toContain(HOME_CTA.text);
    expect(html).toMatch(/<a href="\/collection" class="hero-collection" data-track="cta_reserve">Réserver maintenant<\/a>/);
    expect(html).toContain('href="/comment-ca-marche"');
    expect(html).toContain('data-track="cta_process"');
    expect(text(html)).toContain('Découvrir notre processus');
    expect(html).not.toContain('→');
    expect(html.indexOf('cta-lenoo__photo')).toBeLessThan(html.indexOf('cta-lenoo__body'));
  });

  it('CTA : réservation fermée → WhatsApp (ou la page Contact sans numéro)', () => {
    expect(renderToStaticMarkup(<LenooCta whatsappHref="https://wa.me/2250700000000" reservationOpen={false} />)).toContain('href="https://wa.me/2250700000000"');
    expect(renderToStaticMarkup(<LenooCta whatsappHref={null} reservationOpen={false} />)).toContain('href="/contact"');
  });

  it('suivi : les trois nouveaux boutons sont dans la liste fermée', () => {
    for (const target of ['process_link', 'cta_reserve', 'cta_process']) expect(TRACK_TARGETS as readonly string[]).toContain(target);
  });

  it('styles : même dégradé que Meëra (50 % → 70 % → 97 %) sous le héros et sur la photo du CTA', () => {
    expect(css).toMatch(/\.teaser::after[^}]*transparent 50%, rgb\(12 32 20 \/ 0\.5\) 70%, #0C2014 97%/);
    expect(css).toMatch(/\.cta-lenoo__photo::after[^}]*transparent 50%, var\(--cta-bg-half\) 70%, var\(--cta-bg\) 97%/);
  });

  it('styles : sur ordinateur la colonne de gauche (titre + vidéo) est épinglée et le texte de droite défile ; plus de flèche sur le bouton', () => {
    const desktop = css.slice(css.indexOf('@media (min-width: 48rem) {\n  .proc .proc__grid'));
    expect(desktop).toMatch(/\.proc \.proc__pin \{[^}]*position: sticky;[^}]*top: calc\(var\(--header-h, 72px\) \+ 2rem\)/);
    expect(desktop).toMatch(/\.proc \.proc__beat \{[^}]*min-height: max\(26rem, 62svh\)/);
    expect(css).not.toContain('btn-process__arrow');
    expect(css).not.toContain('grid-template-areas');
  });
});
