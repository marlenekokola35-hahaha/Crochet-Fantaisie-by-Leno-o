import { describe, expect, it } from 'vitest';
import { toPublicVideo, toPublicVideos, type VideoRow } from '@/lib/video-view';

const upload: VideoRow = { id: 'v1', title: 'Robe émeraude', source: 'UPLOAD', provider: 'CLOUDINARY', url: 'https://res.cloudinary.com/demo/video/upload/v1/boutique/videos/robe.mp4', externalId: null };
const youtube: VideoRow = { id: 'v2', title: 'Défilé', source: 'LINK', provider: 'YOUTUBE', url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', externalId: 'dQw4w9WgXcQ' };
const tiktok: VideoRow = { id: 'v3', title: 'Coulisses', source: 'LINK', provider: 'TIKTOK', url: 'https://www.tiktok.com/@leno.o/video/7234567890123456789', externalId: '7234567890123456789' };
const other: VideoRow = { id: 'v4', title: 'Reportage', source: 'LINK', provider: 'OTHER', url: 'https://www.facebook.com/watch/?v=123', externalId: null };

describe('toPublicVideo', () => {
  it('un fichier Cloudinary : livré allégé, avec une image d’affiche, sans lecteur tiers', () => {
    const video = toPublicVideo(upload);
    expect(video?.src).toBe('https://res.cloudinary.com/demo/video/upload/c_limit,w_960,q_auto/v1/boutique/videos/robe.mp4');
    expect(video?.poster).toContain('so_0');
    expect(video?.poster?.endsWith('.jpg')).toBe(true);
    expect(video?.embedUrl).toBeNull();
    expect(video?.href).toBeNull();
  });
  it('le héros demande une plus grande largeur', () => {
    expect(toPublicVideo(upload, 1280)?.src).toContain('w_1280');
  });
  it('un lien YouTube ou TikTok : lecteur intégré, jamais de fichier', () => {
    expect(toPublicVideo(youtube)).toMatchObject({ src: null, embedUrl: 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0&playsinline=1&autoplay=1', provider: 'YOUTUBE', providerName: 'YouTube' });
    expect(toPublicVideo(tiktok)).toMatchObject({ embedUrl: 'https://www.tiktok.com/embed/v2/7234567890123456789', provider: 'TIKTOK' });
  });
  it('un lien ordinaire : seulement un lien sortant', () => {
    expect(toPublicVideo(other)).toMatchObject({ src: null, embedUrl: null, href: 'https://www.facebook.com/watch/?v=123', providerName: 'facebook.com' });
  });
  it('RETIRE une vidéo dont l’adresse est altérée', () => {
    expect(toPublicVideo({ ...upload, url: 'https://exemple.com/video/upload/x.mp4' })).toBeNull();
    expect(toPublicVideo({ ...upload, url: 'http://res.cloudinary.com/demo/video/upload/x.mp4' })).toBeNull();
    expect(toPublicVideo({ ...upload, url: 'javascript:alert(1)' })).toBeNull();
    expect(toPublicVideo({ ...youtube, externalId: 'x" onload="evil', url: 'javascript:alert(1)' })).toBeNull();
    expect(toPublicVideo({ ...other, url: 'https://127.0.0.1/a' })).toBeNull();
  });
  it('un identifiant altéré mais un lien sain : retombe sur le lien sortant, jamais sur un lecteur', () => {
    const video = toPublicVideo({ ...youtube, externalId: '../../evil' });
    expect(video?.embedUrl).toBeNull();
    expect(video?.href).toBe('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  });
  it('toPublicVideos écarte les lignes refusées et garde l’ordre', () => {
    const videos = toPublicVideos([youtube, { ...upload, url: 'https://exemple.com/a.mp4' }, tiktok]);
    expect(videos.map((video) => video.id)).toEqual(['v2', 'v3']);
  });
});
