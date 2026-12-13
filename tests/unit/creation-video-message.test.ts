import { describe, expect, it } from 'vitest';
import { creationVideoMessage, creationVideoWhatsappHref } from '@/lib/creation-video-message';

describe('creationVideoMessage', () => {
  it('salue par le prénom et contient le lien de la vidéo', () => {
    const message = creationVideoMessage({ customerName: 'Aïcha Koné', creationTitle: 'Robe de mariée émeraude', videoUrl: 'https://res.cloudinary.com/x/video/upload/a.mp4' });
    expect(message.startsWith('Bonjour Aïcha,')).toBe(true);
    expect(message).toContain('« Robe de mariée émeraude »');
    expect(message).toContain('https://res.cloudinary.com/x/video/upload/a.mp4');
  });
  it('sans nom, reste poli', () => {
    expect(creationVideoMessage({ customerName: '  ', creationTitle: 'T', videoUrl: 'https://a.b/c' }).startsWith('Bonjour,')).toBe(true);
  });
});

describe('creationVideoWhatsappHref', () => {
  it('garde les chiffres du numéro et encode le message', () => {
    const href = creationVideoWhatsappHref('+225 07 12 34 56 78', 'Bonjour & merci');
    expect(href).toBe('https://wa.me/2250712345678?text=Bonjour%20%26%20merci');
  });
  it('refuse un numéro sans chiffre', () => {
    expect(creationVideoWhatsappHref('abc', 'x')).toBeNull();
  });
});
