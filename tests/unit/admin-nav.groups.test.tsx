import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({ usePathname: () => '/admin' }));
vi.mock('next/link', () => ({ default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a> }));

// La vente en ligne est coupée (cas de la mise en ligne actuelle) : les groupes « Ventes » et « Catalogue » n'apparaissent pas.
vi.stubEnv('NEXT_PUBLIC_SALES_ENABLED', '');

const { AdminNav } = await import('@/components/admin/AdminNav');

/** Groupes de la barre du bas (téléphone), dans l'ordre affiché : nom du groupe → adresses de ses écrans. */
function groupsOf(isOwner: boolean): Array<[string, string[]]> {
  const html = renderToStaticMarkup(<AdminNav variant="tabs" isOwner={isOwner} />);
  const sheets = new Map<string, string[]>();
  for (const match of html.matchAll(/<ul id="onglet-(\d+)" class="admin-nav-sheet"[^>]*>(.*?)<\/ul>/gs)) {
    sheets.set(match[1]!, [...match[2]!.matchAll(/href="([^"]+)"/g)].map((link) => link[1]!));
  }
  return [...html.matchAll(/aria-controls="onglet-(\d+)"[^>]*>(?:<svg.*?<\/svg>)([^<]+)/gs)].map((button) => [button[2]!.trim(), sheets.get(button[1]!) ?? []]);
}

describe('menu admin — groupes (20 déc. 2026)', () => {
  it('la propriétaire a quatre onglets : Location, Échanges, Boutique, Surveillance', () => {
    expect(groupsOf(true).map(([name]) => name)).toEqual(['Location', 'Échanges', 'Boutique', 'Surveillance']);
  });

  it('« Clients » est dans le groupe Location, après Robes, et n’a plus de groupe « Ventes » à lui', () => {
    const location = Object.fromEntries(groupsOf(true))['Location']!;
    expect(location).toContain('/admin/clients');
    expect(location.indexOf('/admin/clients')).toBeGreaterThan(location.indexOf('/admin/robes'));
    expect(groupsOf(true).map(([name]) => name)).not.toContain('Ventes');
  });

  it('« Surveillance » contient Analytics et Infrastructure, et eux seuls', () => {
    expect(Object.fromEntries(groupsOf(true))['Surveillance']).toEqual(['/admin/analytics', '/admin/infrastructure']);
    const boutique = Object.fromEntries(groupsOf(true))['Boutique']!;
    expect(boutique).not.toContain('/admin/analytics');
    expect(boutique).not.toContain('/admin/infrastructure');
  });

  it('« Paramètres » n’est plus dans le menu de navigation (il est dans le tiroir du compte), sur téléphone comme sur ordinateur', () => {
    for (const variant of ['tabs', 'side'] as const) {
      expect(renderToStaticMarkup(<AdminNav variant={variant} isOwner />)).not.toContain('href="/admin/parametres"');
    }
  });

  it('barre latérale : le titre « Surveillance » précède Analytics', () => {
    const side = renderToStaticMarkup(<AdminNav variant="side" isOwner />);
    expect(side.indexOf('Surveillance')).toBeGreaterThan(-1);
    expect(side.indexOf('Surveillance')).toBeLessThan(side.indexOf('href="/admin/analytics"'));
  });

  it('le compte « Équipe » ne voit pas « Surveillance » (écrans réservés à la propriétaire) mais garde « Clients »', () => {
    const team = groupsOf(false);
    expect(team.map(([name]) => name)).not.toContain('Surveillance');
    expect(Object.fromEntries(team)['Location']).toContain('/admin/clients');
  });
});
