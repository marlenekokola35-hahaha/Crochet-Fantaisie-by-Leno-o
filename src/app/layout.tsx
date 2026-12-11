import type { Metadata, Viewport } from 'next';
import { Bodoni_Moda, Pinyon_Script } from 'next/font/google';
import localFont from 'next/font/local';
import '@/styles/globals.css';
import { SEO } from '@/content/seo';

// Polices de la charte (CDC §4.3), hébergées dans le projet pour que le build ne dépende pas de Google Fonts.
const cormorant = localFont({
  src: [
    { path: './fonts/cormorant-garamond-latin.woff2', weight: '300 600', style: 'normal' },
    { path: './fonts/cormorant-garamond-italic-latin.woff2', weight: '300 600', style: 'italic' },
  ],
  variable: '--font-cormorant',
  display: 'swap',
});
const cinzel = localFont({ src: './fonts/cinzel-medium-latin.woff2', weight: '500', variable: '--font-cinzel', display: 'swap' });
const manrope = localFont({ src: './fonts/manrope-latin.woff2', weight: '400 700', variable: '--font-manrope', display: 'swap' });
// Polices de la maquette de référence (10 déc. 2026) : didone des titres et calligraphie des lettres ornées. Téléchargées par Next au
// moment du build puis servies par le site lui-même (aucune requête vers Google côté visiteuse).
const bodoni = Bodoni_Moda({ subsets: ['latin'], style: ['normal', 'italic'], variable: '--font-bodoni', display: 'swap' });
const pinyon = Pinyon_Script({ subsets: ['latin'], weight: '400', variable: '--font-pinyon', display: 'swap' });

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
    <html lang="fr" className={`${cormorant.variable} ${cinzel.variable} ${manrope.variable} ${bodoni.variable} ${pinyon.variable}`}>
      <body>{children}</body>
    </html>
  );
}
