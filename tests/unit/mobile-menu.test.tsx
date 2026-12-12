import { renderToString } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SocialLink } from '@/lib/shop/socials';
import { MOBILE_MENU_MAX_WIDTH, isMobileMenuOpen, menuNumber, setMobileMenu, subscribeToMobileMenu, toggleMobileMenu } from '@/lib/shop/mobile-menu-state';

vi.mock('next/navigation', () => ({ usePathname: () => '/collection', useRouter: () => ({ push: vi.fn() }) }));
vi.mock('next/link', () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode } & Record<string, unknown>) => (
    <a href={href} {...(rest as object)}>
      {children}
    </a>
  ),
}));

const { MobileMenu } = await import('@/components/shop/MobileMenu');
const { MobileMenuToggle } = await import('@/components/shop/MobileMenuToggle');
const { Header } = await import('@/components/shop/Header');

const items = [
  { href: '/', label: 'Accueil' },
  { href: '/collection', label: 'La collection' },
  { href: '/contact', label: 'Contact' },
];
const socials = [
  { name: 'instagram', label: 'Instagram', href: 'https://instagram.com/crochet' },
  { name: 'tiktok', label: 'TikTok', href: 'https://tiktok.com/@crochet' },
] as unknown as SocialLink[];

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
  const html = renderToString(<MobileMenu storeName="Crochet Fantaisie" items={items} socials={socials} />);

  it('porte tous les liens du menu, numérotés, avec le lien de la page courante signalé', () => {
    for (const item of items) expect(html).toContain(`href="${item.href}"`);
    expect(html).toContain('01/');
    expect(html).toContain('03/');
    expect(html).toMatch(/aria-current="page"[^>]*>|href="\/collection"[^>]*aria-current="page"/);
  });

  it('porte les réseaux sociaux, ouverts dans un nouvel onglet sans fuite de référent', () => {
    expect(html).toContain('href="https://instagram.com/crochet"');
    expect(html).toContain('rel="noopener noreferrer"');
    expect(html).toContain('data-track="social_link"');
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
});
