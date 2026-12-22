import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { CollectionsBlock } from '@/components/landing/CollectionsBlock';
import { DressScene } from '@/components/landing/DressScene';
import { HomeIntro } from '@/components/landing/HomeIntro';
import { Footer } from '@/components/shop/Footer';
import { MomentsList } from '@/components/landing/MomentsList';
import { ProcessBlock } from '@/components/landing/ProcessBlock';
import { CollectionView } from '@/components/shop/CollectionView';
import { DressTile } from '@/components/shop/DressTile';
import { HOME_OCCASIONS } from '@/content/home';
import { BRAND_SLOGAN } from '@/content/teaser';
import { PROCESS, PROCESS_SLIDE_MS } from '@/content/process';
import type { PublicSettings } from '@/server/services/catalog.queries';
import type { CollectionCardData, DressCardData } from '@/server/services/rental-catalog.queries';

vi.mock('next/link', () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode } & Record<string, unknown>) => (
    <a href={href} {...(rest as object)}>
      {children}
    </a>
  ),
}));

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: () => undefined }), usePathname: () => '/collection' }));

const dress = (over: Partial<DressCardData> = {}): DressCardData => ({
  id: 'd1', slug: 'aya', name: 'Robe Aya', reference: null, price24h: 25000, purchasePrice: 150000, colorHex: '#2E7D32', category: { slug: 'soiree', name: 'Soirée' },
  image: { url: 'https://res.cloudinary.com/demo/image/upload/v1/aya.jpg', alt: 'Robe Aya' }, availability: { reserved: false, availableAtIso: null }, ...over,
});
const collection = (over: Partial<CollectionCardData> = {}): CollectionCardData => ({ id: 'c1', slug: 'soiree', name: 'Soirée', description: null, imageUrl: null, count: 3, ...over });

describe('cartes de la collection', () => {
  it('prix d’achat et de location, pastille de couleur, lien vers la fiche', () => {
    const html = renderToStaticMarkup(<ul><DressTile dress={dress()} /></ul>);
    expect(html).toContain('href="/robe/aya"');
    expect(html).toContain('Robe Aya');
    expect(html).toMatch(/Acheter\s+150[\s\u202f\u00a0]000/);
    expect(html).toContain('dès');
    expect(html).toContain('background-color:#2E7D32');
    expect(html).not.toContain('is-reserved');
  });

  it('robe réservée : photo en noir et blanc (is-reserved) et bandeau « Réservé » écrit ; robe sans prix d’achat : « sur demande »', () => {
    const html = renderToStaticMarkup(<ul><DressTile dress={dress({ availability: { reserved: true, availableAtIso: '2026-12-20T10:00:00.000Z' }, purchasePrice: null, colorHex: null })} /></ul>);
    expect(html).toContain('dc__media is-reserved');
    expect(html).toContain('>Réservé<');
    expect(html).toContain('prix sur demande');
    expect(html).not.toContain('class="dc__dot"');
  });

  it('la page collection propose recherche, choix de la collection (celle affichée est sélectionnée), pastilles de type et cartes', () => {
    const html = renderToStaticMarkup(<CollectionView title="Soirée" current="soiree" collections={[collection(), collection({ id: 'c2', slug: 'au-crochet', name: 'Au crochet', count: 1 })]} dresses={[dress()]} />);
    expect(html).toContain('type="search"');
    expect(html).toMatch(/<a(?=[^>]*aria-current="page")(?=[^>]*href="\/collection\/soiree")/);
    expect(html).toContain('Au crochet (1)');
    expect(html).toContain('Chemise');
    expect(html).toContain('href="/robe/aya"');
    expect(renderToStaticMarkup(<CollectionView title="La collection" collections={[]} dresses={[]} />)).toContain('arrivent bientôt');
  });
});

describe('accueil : collections, moments, process', () => {
  it('section Collections : une grande carte par collection, vers SA page ; sans collection, cartes par défaut vers /collection', () => {
    const html = renderToStaticMarkup(<CollectionsBlock collections={[collection(), collection({ id: 'c2', slug: 'au-crochet', name: 'Au crochet', imageUrl: 'https://res.cloudinary.com/demo/image/upload/v1/c.jpg' })]} />);
    expect(html).toContain('id="collections"');
    expect(html).toContain('href="/collection/soiree"');
    expect(html).toContain('href="/collection/au-crochet"');
    expect(html).toContain('/loader/modele-1.webp'); // pas d'image choisie : image du loader en attendant
    expect(html).toContain('c_fill,ar_3:4');
    const empty = renderToStaticMarkup(<CollectionsBlock collections={[]} />);
    expect(empty).toContain('Soirée');
    expect(empty).toContain('Au crochet');
    expect(empty).not.toContain('href="/collection/');
  });

  it('moments : chaque moment a sa vignette (images du loader reprises en boucle) et son image au survol', () => {
    const html = renderToStaticMarkup(<MomentsList items={HOME_OCCASIONS.items} images={HOME_OCCASIONS.images} />);
    for (const item of HOME_OCCASIONS.items) expect(html).toContain(`>${item}</span>`);
    expect(html.match(/class="mo__thumb"/g)?.length).toBe(HOME_OCCASIONS.items.length);
    expect(html.match(/mo__preview-img/g)?.length).toBe(HOME_OCCASIONS.items.length);
    expect(HOME_OCCASIONS.images.every((src) => src.startsWith('/loader/'))).toBe(true);
  });

  it('process : deux parcours de six étapes en diaporama (une étape toutes les 4 secondes) et le texte de Leno’o, sans lien cassé', () => {
    expect(PROCESS_SLIDE_MS).toBe(4000);
    expect(PROCESS.tracks.map((track) => track.steps.length)).toEqual([6, 6]);
    const html = renderToStaticMarkup(<ProcessBlock customHref="https://wa.me/2250700000000" />);
    expect(html.replace(/<[^>]+>/g, '')).toContain('Comment ça marche\u00A0?'); // « ? » collé au mot (espace insécable)
    expect(html.match(/class="pr-step"/g)?.length).toBe(12);
    expect(html).toContain('Choix du modèle');
    expect(html).toContain('Restitution et contrôle');
    expect(html).toContain('avec une avance de 50 % du montant convenu');
    expect(html.replace(/<[^>]+>/g, '')).not.toContain('Deux parcours. Une même passion du crochet.'); // lettres calligraphiées en <span>
    expect(html).toContain('href="https://wa.me/2250700000000"');
    expect(renderToStaticMarkup(<ProcessBlock />)).toContain('href="/sur-mesure"');
  });

  it('process : même mise en page et même titre que les autres sections (deux colonnes sur ordinateur, une sur téléphone)', () => {
    const html = renderToStaticMarkup(<ProcessBlock />);
    expect(html).toContain('<section id="etapes" class="ed " aria-labelledby="etapes-title">'); // EditorialSection : celle d’Occasions, Sur mesure, FAQ…
    expect(html).toContain('<h2 id="etapes-title" class="ed__title">'); // le titre commun (capitales, lettres calligraphiées, --section-title)
    expect(html).toContain('class="swash"');
    expect(html.indexOf('class="ed__head"')).toBeLessThan(html.indexOf('class="ed__body"')); // titre à gauche, parcours à droite
    expect(html).not.toMatch(/pr-title|pr-head|pr-lead/); // plus de titre à part
    const embedded = renderToStaticMarkup(<ProcessBlock embedded />);
    expect(embedded).not.toMatch(/ed__title|etapes-title|<h2/); // la page /comment-ca-marche porte déjà son titre
  });

  it('process : chaque parcours est un diaporama réglé sur 4 secondes, avec pause, flèches et une barre par étape', () => {
    const html = renderToStaticMarkup(<ProcessBlock />);
    expect(html.match(/class="pr-card"/g)?.length).toBe(2);
    expect(html.match(/class="pr-bar"/g)?.length).toBe(12);
    expect(html).toContain('--pr-slide-ms:4000ms');
    expect(html).toContain('aria-roledescription="carousel"');
    expect(html).toContain(`aria-label="${PROCESS.controls.pause}"`);
    expect(html).toContain(`aria-label="${PROCESS.controls.prev}"`);
    expect(html).toContain(`aria-label="${PROCESS.controls.next}"`);
    // Au rendu serveur : étape 1 affichée, décompte à l'arrêt (il ne démarre qu'à l'écran), aucune étape masquée aux lecteurs d'écran.
    expect(html).toContain('data-playing="false"');
    expect(html.match(/data-active="true"/g)?.length).toBe(2);
    expect(html).not.toContain('aria-hidden="true" class="pr-step"');
    expect(html).toContain('<noscript><style>'); // sans JavaScript : toutes les étapes, l'une sous l'autre
  });

  it('process : la feuille de style règle les 4 secondes sur la variable, garde des commandes de 44 px, et affiche toutes les étapes quand on réduit les animations', () => {
    const css = readFileSync(path.resolve(__dirname, '../../src/styles/v21.css'), 'utf-8');
    const block = css.slice(css.indexOf('deux parcours en diaporama'), css.indexOf('Page collection'));
    expect(block).toContain('animation: pr-fill var(--pr-slide-ms, 4000ms) linear forwards');
    expect(block).toContain('@keyframes pr-fill');
    expect(block).toMatch(/@media \(prefers-reduced-motion: reduce\) \{[^}]*\.pr-reveal[\s\S]*\.pr-steps \{ display: grid;[^}]*transform: none/);
    expect(block).toMatch(/\.pr-ctl \{[^}]*width: 2\.75rem; height: 2\.75rem/); // zones tactiles de 44 px
    expect(block).not.toMatch(/\.pr-title|\.pr-head|\.pr-lead|\.pr-replay/);
  });
});

describe('13 déc. 2026 : robe 3D, bloc d’introduction, slogan, boutons', () => {
  it('titre de la robe 3D : deux lettres en calligraphie, le titre reste lisible d’un seul tenant', () => {
    const html = renderToStaticMarkup(<DressScene />);
    expect(html.match(/class="swash"/g)?.length).toBe(2);
    expect(html.replace(/<[^>]+>/g, '')).toContain('L’élégance prend forme, maille après maille');
  });

  it('bloc d’introduction : un seul bloc (texte, numéro et e-mail ensemble), sans « Bouaké » ni « assistance »', () => {
    for (const reservationOpen of [true, false]) {
      const html = renderToStaticMarkup(<HomeIntro contactEmail="marque@exemple.com" reservationOpen={reservationOpen} />);
      expect(html.match(/class="home-intro__block"/g)?.length).toBe(1);
      const block = html.slice(html.indexOf('home-intro__block'), html.indexOf('home-intro__cta'));
      expect(block).toContain('hero-contact');
      expect(block).toContain('marque@exemple.com');
      expect(html).not.toMatch(/Bouaké|assistance/i);
      expect(html).toContain('Contact :');
    }
  });

  it('pied de page : le nouveau slogan remplace « Robe événementielle à Bouaké » et l’ancienne accroche', () => {
    const settings = { storeName: 'Crochet Fantaisie', whatsappNumber: null, whatsappLink: null, contactEmail: null, contactPhone: null, instagramUrl: null, tiktokUrl: null, facebookUrl: null, focusProductId: null, depositAmount: 2000 } as PublicSettings;
    const html = renderToStaticMarkup(<Footer settings={settings} reservationEnabled />);
    expect(BRAND_SLOGAN).toBe('L’élégance prend forme, maille après maille.');
    expect(html).toContain('class="fz-band"');
    expect(html).not.toMatch(/Robe événementielle|Tissées avec passion/);
  });

  it('boutons principaux : une seule règle (blanc, texte vert ; or au survol, texte toujours vert) pour tous les boutons pleins du site', () => {
    const css = readFileSync(path.resolve(__dirname, '../../src/styles/v21.css'), 'utf-8');
    const block = css.slice(css.indexOf('Boutons principaux : UN seul style'));
    for (const selector of ['.btn:not(.btn-ghost, .btn-outline, .btn-quiet)', '.btn-gold', '.cf-btn:not(.cf-btn--ghost)', '.home-intro__cta', '.hero-collection', '.pr-link', '.pd-btn']) expect(block).toContain(selector);
    expect(block).toMatch(/background: #F8F5EF; color: #0C2014/);
    expect(block).toMatch(/:hover, :focus-visible, :active\)[^{]*\{\s*border-color: #C5A15B; background: #C5A15B; color: #0C2014;/);
  });
});
