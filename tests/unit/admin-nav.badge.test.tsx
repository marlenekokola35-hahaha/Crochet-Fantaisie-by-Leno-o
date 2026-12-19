import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({ usePathname: () => '/admin' }));
vi.mock('next/link', () => ({ default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a> }));

const { AdminNav } = await import('@/components/admin/AdminNav');

describe('menu admin — pastille « Messages »', () => {
  it('l’entrée Messages est dans un groupe « Échanges »', () => {
    const side = renderToStaticMarkup(<AdminNav variant="side" isOwner />);
    expect(side).toContain('href="/admin/messages"');
    expect(side).toContain('Échanges');
  });

  it('barre latérale : la pastille écrit le nombre et le nom accessible l’annonce', () => {
    const side = renderToStaticMarkup(<AdminNav variant="side" isOwner badges={{ '/admin/messages': 3 }} />);
    expect(side).toContain('class="admin-nav-badge"');
    expect(side).toContain('>3<');
    expect(side).toContain('aria-label="Messages (3 à lire)"');
  });

  it('téléphone : le bouton du groupe additionne les pastilles, la feuille donne celle de l’entrée', () => {
    const tabs = renderToStaticMarkup(<AdminNav variant="tabs" isOwner badges={{ '/admin/messages': 5 }} />);
    expect(tabs.match(/admin-nav-badge/g)?.length).toBe(2); // une sur l'entrée, une sur le bouton du groupe
    expect(tabs).toContain('(5 à lire)');
  });

  it('au-delà de 99 : « 99+ » ; à zéro ou sans compteur : aucune pastille', () => {
    expect(renderToStaticMarkup(<AdminNav variant="side" isOwner badges={{ '/admin/messages': 120 }} />)).toContain('99+');
    expect(renderToStaticMarkup(<AdminNav variant="side" isOwner badges={{ '/admin/messages': 0 }} />)).not.toContain('admin-nav-badge');
    expect(renderToStaticMarkup(<AdminNav variant="tabs" isOwner />)).not.toContain('admin-nav-badge');
  });

  it('« Témoignages » ne se présente plus sous le nom « Avis » (réservé aux retours des clientes)', () => {
    expect(renderToStaticMarkup(<AdminNav variant="tabs" isOwner />)).not.toMatch(/<span>Avis<\/span>/);
  });

  it('« Retours » rejoint « Messages » dans le groupe « Échanges » ; la pastille du groupe additionne les deux', () => {
    const tabs = renderToStaticMarkup(<AdminNav variant="tabs" isOwner badges={{ '/admin/messages': 2, '/admin/retours': 3 }} />);
    expect(tabs).toContain('href="/admin/retours"');
    expect(tabs.match(/admin-nav-badge/g)?.length).toBe(3); // une par entrée + celle du bouton du groupe
    expect(tabs).toContain('>5<'); // 2 + 3 sur le bouton du groupe
    const side = renderToStaticMarkup(<AdminNav variant="side" isOwner badges={{ '/admin/retours': 4 }} />);
    expect(side).toContain('aria-label="Retours (4 à lire)"');
  });
});

