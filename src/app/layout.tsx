import type { Metadata, Viewport } from 'next';
import { Cinzel, Cormorant_Garamond, Manrope } from 'next/font/google';
import '@/styles/globals.css';
import { SEO } from '@/content/seo';

// Polices de la charte (CDC §4.3), servies par le site lui-même (next/font les télécharge au build : aucun appel à Google côté visiteur).
const cormorant = Cormorant_Garamond({ subsets: ['latin'], weight: ['300', '500', '600'], style: ['normal', 'italic'], variable: '--font-cormorant', display: 'swap' });
const cinzel = Cinzel({ subsets: ['latin'], weight: ['500'], variable: '--font-cinzel', display: 'swap' });
const manrope = Manrope({ subsets: ['latin'], weight: ['400', '600', '700'], variable: '--font-manrope', display: 'swap' });

export const metadata: Metadata = {
  title: { default: SEO.home.title, template: '%s – Crochet Fantaisie' },
  description: SEO.home.description,
  // Icônes servies par le site lui-même (jamais par Cloudinary) : le navigateur les réclame avant tout le reste.
  icons: {
    icon: [{ url: '/brand/favicon-icon.png', type: 'image/png' }, { url: '/favicon.ico', sizes: 'any' }],
    shortcut: '/favicon.ico',
    apple: '/brand/apple-touch-icon.png',
  },
};

export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#0C2014' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" className={`${cormorant.variable} ${cinzel.variable} ${manrope.variable}`}>
      <body>{children}</body>
    </html>
  );
}
