import { describe, expect, it } from 'vitest';
import { VIDEO_EMBED_ORIGINS, embedUrlFor, isPrivateOrIpHost, parseVideoLink, providerLabel, safeExternalHref } from '@/lib/video-link';

const okLink = (input: string) => {
  const result = parseVideoLink(input);
  if (result.kind !== 'ok') throw new Error(`attendu ok pour ${input}, reçu ${JSON.stringify(result)}`);
  return result.link;
};
const errorOf = (input: string) => {
  const result = parseVideoLink(input);
  if (result.kind !== 'error') throw new Error(`attendu une erreur pour ${input}, reçu ${JSON.stringify(result)}`);
  return result.message;
};

describe('parseVideoLink — YouTube', () => {
  it('reconnaît les formes copiées depuis le téléphone et le navigateur', () => {
    for (const url of [
      'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      'https://m.youtube.com/watch?v=dQw4w9WgXcQ&feature=share',
      'https://youtu.be/dQw4w9WgXcQ?si=abcDEF123',
      'https://www.youtube.com/embed/dQw4w9WgXcQ',
      'https://www.youtube.com/live/dQw4w9WgXcQ',
      'youtube.com/watch?v=dQw4w9WgXcQ',
    ]) {
      const link = okLink(url);
      expect(link.provider).toBe('YOUTUBE');
      expect(link.externalId).toBe('dQw4w9WgXcQ');
      expect(link.embeddable).toBe(true);
      expect(link.canonicalUrl).toBe('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
    }
  });
  it('garde la forme « shorts »', () => {
    expect(okLink('https://youtube.com/shorts/dQw4w9WgXcQ?feature=share').canonicalUrl).toBe('https://www.youtube.com/shorts/dQw4w9WgXcQ');
  });
  it('refuse une page YouTube qui n’est pas une vidéo', () => {
    expect(errorOf('https://www.youtube.com/@crochetfantaisie')).toMatch(/YouTube/);
    expect(errorOf('https://www.youtube.com/watch?v=court')).toMatch(/YouTube/);
  });
});

describe('parseVideoLink — TikTok', () => {
  it('reconnaît le lien complet d’une vidéo', () => {
    const link = okLink('https://www.tiktok.com/@leno.o/video/7234567890123456789?is_from_webapp=1&sender_device=pc');
    expect(link).toEqual({ provider: 'TIKTOK', externalId: '7234567890123456789', canonicalUrl: 'https://www.tiktok.com/@leno.o/video/7234567890123456789', embeddable: true });
  });
  it('reconnaît l’adresse du lecteur intégré', () => {
    expect(okLink('https://www.tiktok.com/embed/v2/7234567890123456789').externalId).toBe('7234567890123456789');
  });
  it('signale un lien court : seul le serveur peut le suivre', () => {
    expect(parseVideoLink('https://vm.tiktok.com/ZMabc123/')).toEqual({ kind: 'short', url: 'https://vm.tiktok.com/ZMabc123' });
    expect(parseVideoLink('https://vt.tiktok.com/ZSxyz789')).toEqual({ kind: 'short', url: 'https://vt.tiktok.com/ZSxyz789' });
    expect(parseVideoLink('https://www.tiktok.com/t/ZTabc123/')).toEqual({ kind: 'short', url: 'https://www.tiktok.com/t/ZTabc123' });
  });
  it('refuse un profil ou une photo', () => {
    expect(errorOf('https://www.tiktok.com/@leno.o')).toMatch(/TikTok/);
    expect(errorOf('https://www.tiktok.com/@leno.o/photo/7234567890123456789')).toMatch(/TikTok/);
  });
});

describe('parseVideoLink — Instagram', () => {
  it('reconnaît reels, publications et la forme avec nom', () => {
    expect(okLink('https://www.instagram.com/reel/Cxyz123abc/?igsh=MTIz').externalId).toBe('reel/Cxyz123abc');
    expect(okLink('https://instagram.com/reels/Cxyz123abc').externalId).toBe('reel/Cxyz123abc');
    expect(okLink('https://www.instagram.com/leno.o/reel/Cxyz123abc/').externalId).toBe('reel/Cxyz123abc');
    expect(okLink('https://www.instagram.com/p/Bxyz123abc/').canonicalUrl).toBe('https://www.instagram.com/p/Bxyz123abc/');
  });
  it('refuse un profil', () => {
    expect(errorOf('https://www.instagram.com/lenoo.crochet/')).toMatch(/Instagram/);
  });
});

describe('parseVideoLink — autres liens et refus', () => {
  it('garde un lien ordinaire sans suivi, sans l’intégrer', () => {
    const link = okLink('https://www.facebook.com/watch/?v=123456&fbclid=XYZ&utm_source=a#t=3');
    expect(link.provider).toBe('OTHER');
    expect(link.embeddable).toBe(false);
    expect(link.externalId).toBeNull();
    expect(link.canonicalUrl).toBe('https://www.facebook.com/watch/?v=123456');
  });
  it('refuse http pour un lien ordinaire, mais accepte YouTube en http (remis en https)', () => {
    expect(errorOf('http://exemple.com/video')).toMatch(/https/);
    expect(okLink('http://www.youtube.com/watch?v=dQw4w9WgXcQ').canonicalUrl).toMatch(/^https:/);
  });
  it('refuse les schémas dangereux, les identifiants, les ports et les réseaux privés', () => {
    expect(errorOf('javascript:alert(1)')).toMatch(/https/);
    expect(errorOf('data:text/html,<script>alert(1)</script>')).toMatch(/https/);
    expect(errorOf('ftp://exemple.com/a.mp4')).toMatch(/https/);
    expect(errorOf('https://nom:mdp@exemple.com/a')).toMatch(/identifiant/);
    expect(errorOf('https://exemple.com:8443/a')).toMatch(/port/);
    for (const host of ['localhost', '127.0.0.1', '192.168.1.5', '10.0.0.1', 'intranet.local', '[::1]', 'machine']) {
      expect(errorOf(`https://${host}/video`)).toMatch(/site public/);
    }
  });
  it('refuse le vide, les espaces et les liens démesurés', () => {
    expect(errorOf('   ')).toMatch(/Colle/);
    expect(errorOf('https://exemple.com/a b')).toMatch(/espace/);
    expect(errorOf(`https://exemple.com/${'a'.repeat(2100)}`)).toMatch(/trop long/);
  });
});

describe('embedUrlFor — adresses des lecteurs', () => {
  it('construit l’adresse du lecteur à partir d’un identifiant valide seulement', () => {
    expect(embedUrlFor('YOUTUBE', 'dQw4w9WgXcQ')).toBe('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0&playsinline=1&autoplay=1');
    expect(embedUrlFor('TIKTOK', '7234567890123456789')).toBe('https://www.tiktok.com/embed/v2/7234567890123456789');
    expect(embedUrlFor('INSTAGRAM', 'reel/Cxyz123abc')).toBe('https://www.instagram.com/reel/Cxyz123abc/embed');
  });
  it('refuse un identifiant altéré (jamais d’adresse construite à partir de texte libre)', () => {
    expect(embedUrlFor('YOUTUBE', 'x"><script>')).toBeNull();
    expect(embedUrlFor('YOUTUBE', 'dQw4w9WgXcQ/../..')).toBeNull();
    expect(embedUrlFor('TIKTOK', '12ab')).toBeNull();
    expect(embedUrlFor('INSTAGRAM', 'reel/../../x')).toBeNull();
    expect(embedUrlFor('OTHER', 'abc')).toBeNull();
    expect(embedUrlFor('YOUTUBE', null)).toBeNull();
  });
  it('chaque lecteur construit reste sur une origine de la liste autorisée', () => {
    for (const url of [embedUrlFor('YOUTUBE', 'dQw4w9WgXcQ'), embedUrlFor('TIKTOK', '7234567890123456789'), embedUrlFor('INSTAGRAM', 'p/Bxyz123abc')]) {
      expect(VIDEO_EMBED_ORIGINS as readonly string[]).toContain(new URL(url!).origin);
    }
  });
});

describe('aides d’affichage', () => {
  it('safeExternalHref ne laisse passer que du https public', () => {
    expect(safeExternalHref('https://exemple.com/v')).toBe('https://exemple.com/v');
    expect(safeExternalHref('javascript:alert(1)')).toBeNull();
    expect(safeExternalHref('https://127.0.0.1/v')).toBeNull();
  });
  it('providerLabel nomme le site', () => {
    expect(providerLabel('YOUTUBE')).toBe('YouTube');
    expect(providerLabel('OTHER', 'https://www.facebook.com/watch/?v=1')).toBe('facebook.com');
    expect(providerLabel('OTHER')).toBe('Lien');
  });
  it('isPrivateOrIpHost', () => {
    expect(isPrivateOrIpHost('tiktok.com')).toBe(false);
    expect(isPrivateOrIpHost('172.16.0.1')).toBe(true);
  });
});
