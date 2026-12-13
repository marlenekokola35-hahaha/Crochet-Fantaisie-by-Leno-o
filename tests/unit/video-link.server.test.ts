import { describe, expect, it } from 'vitest';
import { SHORT_LINK_FAILURE, resolveShortTikTokLink, resolveVideoLink } from '@/server/integrations/video-link';

// Faux `fetch` : on ne touche jamais le réseau. Chaque réponse est une redirection (ou autre statut) décrite à la main.
type Hop = { status: number; location?: string };
function fakeFetch(hops: Hop[]) {
  const calls: string[] = [];
  const impl = (async (input: RequestInfo | URL, init?: RequestInit) => {
    calls.push(String(input));
    expect(init?.redirect).toBe('manual');
    const hop = hops.shift();
    if (!hop) throw new Error('trop d’appels');
    const headers = new Headers();
    if (hop.location) headers.set('location', hop.location);
    return new Response(null, { status: hop.status, headers });
  }) as typeof fetch;
  return { impl, calls };
}

const FULL = 'https://www.tiktok.com/@leno.o/video/7234567890123456789?_r=1&u_code=abc';

describe('resolveShortTikTokLink', () => {
  it('suit la redirection d’un lien court vers la vidéo complète', async () => {
    const { impl, calls } = fakeFetch([{ status: 301, location: FULL }]);
    const result = await resolveShortTikTokLink('https://vm.tiktok.com/ZMabc123', impl);
    expect(result).toEqual({ kind: 'ok', link: { provider: 'TIKTOK', externalId: '7234567890123456789', canonicalUrl: 'https://www.tiktok.com/@leno.o/video/7234567890123456789', embeddable: true } });
    expect(calls).toEqual(['https://vm.tiktok.com/ZMabc123']);
  });

  it('suit deux étapes (lien court puis page /t/ puis vidéo)', async () => {
    const { impl, calls } = fakeFetch([{ status: 302, location: 'https://www.tiktok.com/t/ZTabc123/' }, { status: 302, location: FULL }]);
    const result = await resolveShortTikTokLink('https://vm.tiktok.com/ZMabc123', impl);
    expect(result.kind).toBe('ok');
    expect(calls).toHaveLength(2);
  });

  it('REFUSE une redirection vers un autre site (aucune requête n’y est envoyée)', async () => {
    const { impl, calls } = fakeFetch([{ status: 302, location: 'https://exemple-malveillant.test/steal' }, { status: 200 }]);
    const result = await resolveShortTikTokLink('https://vm.tiktok.com/ZMabc123', impl);
    expect(result).toEqual({ kind: 'error', message: SHORT_LINK_FAILURE });
    expect(calls).toEqual(['https://vm.tiktok.com/ZMabc123']);
  });

  it('refuse une redirection vers une adresse interne ou en http', async () => {
    for (const location of ['http://www.tiktok.com/@a/video/7234567890123456789', 'https://169.254.169.254/latest/meta-data', 'https://localhost/admin', 'https://www.tiktok.com:8443/x']) {
      const { impl } = fakeFetch([{ status: 302, location }]);
      expect(await resolveShortTikTokLink('https://vm.tiktok.com/ZMabc123', impl)).toEqual({ kind: 'error', message: SHORT_LINK_FAILURE });
    }
  });

  it('refuse un hôte de départ qui n’est pas TikTok', async () => {
    const { impl, calls } = fakeFetch([{ status: 200 }]);
    expect(await resolveShortTikTokLink('https://exemple.com/ZMabc123', impl)).toEqual({ kind: 'error', message: SHORT_LINK_FAILURE });
    expect(calls).toHaveLength(0);
  });

  it('s’arrête après trois redirections', async () => {
    const { impl, calls } = fakeFetch(Array.from({ length: 6 }, () => ({ status: 302, location: 'https://vm.tiktok.com/ZMloop' })));
    expect(await resolveShortTikTokLink('https://vm.tiktok.com/ZMabc123', impl)).toEqual({ kind: 'error', message: SHORT_LINK_FAILURE });
    expect(calls.length).toBeLessThanOrEqual(4);
  });

  it('une réponse sans redirection (blocage, page d’erreur) donne le message de repli', async () => {
    for (const status of [200, 403, 404, 429, 500]) {
      const { impl } = fakeFetch([{ status }]);
      expect(await resolveShortTikTokLink('https://vm.tiktok.com/ZMabc123', impl)).toEqual({ kind: 'error', message: SHORT_LINK_FAILURE });
    }
  });

  it('un réseau en panne ne lève pas d’exception', async () => {
    const failing = (async () => {
      throw new Error('réseau coupé');
    }) as typeof fetch;
    expect(await resolveShortTikTokLink('https://vm.tiktok.com/ZMabc123', failing)).toEqual({ kind: 'error', message: SHORT_LINK_FAILURE });
  });
});

describe('resolveVideoLink', () => {
  it('un lien complet n’appelle jamais le réseau', async () => {
    const { impl, calls } = fakeFetch([]);
    const result = await resolveVideoLink('https://youtu.be/dQw4w9WgXcQ', impl);
    expect(result.kind).toBe('ok');
    expect(calls).toHaveLength(0);
  });

  it('un lien court TikTok est résolu', async () => {
    const { impl } = fakeFetch([{ status: 301, location: FULL }]);
    const result = await resolveVideoLink('https://vm.tiktok.com/ZMabc123/', impl);
    expect(result.kind === 'ok' && result.link.externalId).toBe('7234567890123456789');
  });

  it('une erreur d’analyse est renvoyée telle quelle', async () => {
    const { impl } = fakeFetch([]);
    expect((await resolveVideoLink('javascript:alert(1)', impl)).kind).toBe('error');
  });
});
