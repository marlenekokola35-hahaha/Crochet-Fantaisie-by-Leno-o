import { renderToString } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { MenuContact } from '@/lib/shop/socials';
import { MOBILE_MENU_MAX_WIDTH, isMobileMenuOpen, menuNumber, setMobileMenu, subscribeToMobileMenu, toggleMobileMenu } from '@/lib/shop/mobile-menu-state';

vi.mock('next/navigation', () => ({ usePathname: () => '/collection', useRouter: () => ({ push: vi.fn() }) }));
vi.mock('next/link', () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode } & Record<string, unknown>) => (
    <a href={href} {...(rest as object)}>
      {children}
    </a>
  ),
}));

// Le panier a besoin de son fournisseur de données : ici seule sa place dans l'en-tête compte.
vi.mock('@/components/shop/CartButton', () => ({ CartButton: () => <button type="button" className="cart-btn" /> }));

const { MobileMenu } = await import('@/components/shop/MobileMenu');
const { MobileMenuToggle } = await import('@/components/shop/MobileMenuToggle');
const { Header } = await import('@/components/shop/Header');

const items = [
  { href: '/', label: 'Accueil' },
  { href: '/collection', label: 'La collection' },
  { href: '/contact', label: 'Contact' },
];
// 13 déc. 2026 : le pied du menu ne porte plus les réseaux, seulement le WhatsApp et l'e-mail de l'entreprise.
const contacts: MenuContact[] = [
  { name: 'whatsapp', label: 'WhatsApp', href: 'https://wa.me/2250709062550' },
  { name: 'mail', label: 'E-mail', href: 'mailto:contact@exemple.test' },
];

beforeEach(() => setMobileMenu(false));

describe('état du menu mobile', () => {
  it('ouvre, ferme, bascule et prévient ses abonnés une seule fois par changement', () => {
    const listener = vi.fn();
    const unsubscribe = subscribeToMobileMenu(listener);
    setMobileMenu(true);
    setMobileMenu(true);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(isMobileMenuOpen()).toBe(true);
    toggleMobileMenu();
    expect(isMobileMenuOpen()).toBe(false);
    unsubscribe();
    setMobileMenu(true);
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it('numérote les liens 01/, 02/…', () => {
    expect([0, 1, 9].map(menuNumber)).toEqual(['01/', '02/', '10/']);
  });

  it('la limite du menu mobile est la même que celle du CSS (699 px)', () => {
    expect(MOBILE_MENU_MAX_WIDTH).toBe(699);
  });
});

describe('panneau du menu mobile', () => {
  const html = renderToString(<MobileMenu items={items} contacts={contacts} />);

  it('porte tous les liens du menu, numérotés, avec le lien de la page courante signalé', () => {
    for (const item of items) expect(html).toContain(`href="${item.href}"`);
    expect(html).toContain('01/');
    expect(html).toContain('03/');
    expect(html).toMatch(/aria-current="page"[^>]*>|href="\/collection"[^>]*aria-current="page"/);
  });

  it('porte le WhatsApp (nouvel onglet, sans fuite de référent) et l’e-mail de l’entreprise, et plus aucun réseau', () => {
    expect(html).toContain('href="https://wa.me/2250709062550"');
    expect(html).toContain('>WhatsApp</a>');
    expect(html).toContain('href="mailto:contact@exemple.test"');
    expect(html).toContain('>E-mail</a>');
    expect(html).toContain('rel="noopener noreferrer"');
    expect(html).toContain('data-track="social_link"');
    for (const network of ['Instagram', 'TikTok', 'Facebook']) expect(html).not.toContain(network);
    expect((html.match(/class="mm-social mm-item"/g) ?? []).length).toBe(2);
  });

  it('en pied : « © 2026 by Leno’o. Tous droits réservés. », sans « Crochet Fantaisie » ni « Bouaké »', () => {
    expect(html).toContain(`© ${new Date().getFullYear()} by Leno’o. Tous droits réservés.`);
    expect(html).not.toContain('Crochet Fantaisie');
    expect(html).not.toContain('Bouaké');
  });

  it('sans aucun contact, le pied ne garde que la mention de droits', () => {
    const bare = renderToString(<MobileMenu items={items} contacts={[]} />);
    expect(bare).not.toContain('mm-socials');
    expect(bare).toContain('Tous droits réservés.');
  });

  it('est fermé et caché des lecteurs d’écran tant qu’il n’est pas ouvert', () => {
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('id="menu-mobile"');
    expect(html).not.toContain('is-open');
  });

  it('chaque lien referme le menu et se mesure avec un identifiant listé', () => {
    expect((html.match(/data-mm-close/g) ?? []).length).toBe(items.length);
    expect((html.match(/data-track="menu_link"/g) ?? []).length).toBe(items.length);
  });
});

describe('bouton et logo de l’en-tête', () => {
  it('le bouton annonce son état et pilote le panneau', () => {
    const closed = renderToString(<MobileMenuToggle />);
    expect(closed).toContain('aria-expanded="false"');
    expect(closed).toContain('aria-controls="menu-mobile"');
    expect(closed).toContain('aria-label="Ouvrir le menu"');
    expect(closed).toContain('data-track="header_menu"');
  });

  it('le logo mène à l’accueil, referme le menu et se mesure ; l’ancien bouton reste pour le grand écran', () => {
    // L'en-tête de l'accueil porte aussi les liens de page de part et d'autre du logo (grand écran) : ils viennent de buildHeaderLinks.
    const html = renderToString(<Header reservationHref={null} storeName="Crochet Fantaisie" links={items} />);
    expect(html).toMatch(/<a[^>]*href="\/"[^>]*class="brand"|<a[^>]*class="brand"[^>]*href="\/"/);
    expect(html).toContain('data-mm-close');
    expect(html).toContain('data-track="header_logo"');
    expect(html).toContain('menu-toggle');
    expect(html).toContain('mm-toggle');
  });

  it('13 déc. 2026 : le logo vient avant les boutons ; le panier, le bouton du menu et « Réserver » sont réunis à droite, « Réserver » en dernier', () => {
    const html = renderToString(<Header reservationHref="/collection" storeName="Crochet Fantaisie" links={items} />);
    const end = html.indexOf('class="header-end"');
    expect(html.indexOf('class="brand"')).toBeLessThan(end);
    const inEnd = html.slice(end);
    expect(inEnd.indexOf('cart-btn')).toBeLessThan(inEnd.indexOf('header-cta'));
    expect(inEnd.indexOf('header-cta')).toBeLessThan(inEnd.indexOf('mm-toggle'));
    expect(html.indexOf('class="mm-toggle"')).toBeGreaterThan(end);
  });

  it('ordinateur : « Comment ça marche » en bas à gauche et « Contact » en bas à droite (fixes), « À propos » et « Collection » en haut à gauche', () => {
    const links = [
      { label: 'À propos', href: '/a-propos' },
      { label: 'Collection', href: '/collection' },
      { label: 'Comment ça marche', href: '/comment-ca-marche' },
      { label: 'Contact', href: '/#contact' },
    ];
    const html = renderToString(<Header reservationHref="/collection" storeName="Crochet Fantaisie" links={links} />);
    const top = html.slice(html.indexOf('header-links--start'), html.indexOf('class="brand"'));
    expect(top).toContain('>À propos<');
    expect(top).toContain('>Collection<');
    expect(top).not.toContain('Comment ça marche');
    const bottomStart = html.slice(html.indexOf('header-links--bottom-start'), html.indexOf('header-links--bottom-end'));
    expect(bottomStart).toContain('>Comment ça marche<');
    expect(html.slice(html.indexOf('header-links--bottom-end'))).toContain('>Contact<');
  });

  it('sans lien du bas (réservation fermée, pas de contact) : aucune liste vide dans l’en-tête', () => {
    const html = renderToString(<Header reservationHref={null} storeName="Crochet Fantaisie" links={[{ label: 'À propos', href: '/a-propos' }]} />);
    expect(html).not.toContain('header-links--bottom');
  });
});
