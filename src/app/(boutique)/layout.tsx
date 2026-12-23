import { ShopDrawers } from '@/components/shop/ShopDrawers';
import type { Metadata } from 'next';
import { SEO } from '@/content/seo';
import { AnalyticsTracker } from '@/components/shop/AnalyticsTracker';
import { ConsentGatedAnalytics } from '@/components/shop/ConsentGatedAnalytics';
import { CookieBanner } from '@/components/shop/CookieBanner';
import { FirstLoadLoader } from '@/components/shop/FirstLoadLoader';
import { CartDrawer } from '@/components/shop/CartDrawer';
import { Footer } from '@/components/shop/Footer';
import { FooterLogoDock } from '@/components/shop/FooterLogoDock';
import { Header } from '@/components/shop/Header';
import { MenuModal } from '@/components/shop/MenuModal';
import { MobileMenu } from '@/components/shop/MobileMenu';
import { ModalRouteSync } from '@/components/shop/ModalRouteSync';
import { PageTransition } from '@/components/shop/PageTransition';
import { HoverAccordions } from '@/components/shop/HoverAccordions';
import { SoundToggle } from '@/components/shop/SoundToggle';
import { UiSounds } from '@/components/shop/UiSounds';
import { FeedbackSheet } from '@/components/shop/FeedbackSheet';
import { WriteSheet } from '@/components/shop/WriteSheet';
import { FavoritesProvider } from '@/components/shop/FavoritesProvider';
import { PurchaseCartProvider } from '@/components/shop/PurchaseCartProvider';
import { FEEDBACK_ENABLED } from '@/lib/constants/feedback';
import { HOME_ANALYTICS_ENABLED, RESERVATION_ENABLED, WRITE_SHEET_ENABLED } from '@/lib/constants/features';
import { COLLECTION_PATH } from '@/lib/constants/routes';
import { hasContactSection } from '@/lib/shop/contact';
import { buildHeaderLinks, buildMenuItems } from '@/lib/shop/menu';
import { tryNormalizeSiteUrl } from '@/lib/shop/seo';
import { buildMenuContacts, buildSocialLinks } from '@/lib/shop/socials';
import { PromoChrome } from '@/components/shop/PromoChrome';
import { getActivePromotion } from '@/server/services/promotion.service';
import { getPublicSettings } from '@/server/services/catalog.queries';
import '@/styles/shop.css';
import '@/styles/ui.css';
import '@/styles/fiche.css';
import '@/styles/titles.css';
import '@/styles/cf.css';
import '@/styles/editorial.css';
import '@/styles/landing.css';
import '@/styles/loader.css';
import '@/styles/mobile-menu.css';
// Vidéos (lot D) et inscription à la newsletter (lot F).
import '@/styles/video.css';
import '@/styles/newsletter.css';
// En dernier : thème vert du site public (fonds verts, textes blancs, survol or, en-tête sans fond, marges de Meëra).
import '@/styles/theme-vert.css';
// Après le thème : bannière cookies en carte flottante, entête et sections des pages légales / Crédits.
import '@/styles/legal-consent.css';
// Héros de l'accueil : logo au centre qui monte et se fixe dans l'en-tête au défilement (sans effet hors de l'accueil).
import '@/styles/hero-logo.css';
// Logo de l'en-tête qui rejoint le logo du pied de page (v0.18, 12 déc. 2026) : chargé en dernier, après le thème et le héros.
import '@/styles/footer-dock.css';
// v0.21 (12 déc. 2026) : panier, collections, fiche robe, moments, process, pied de page. Chargé en tout dernier.
import '@/styles/v21.css';
import '@/styles/uniforme.css';
// 15 déc. 2026 : bouton du son d'ambiance et barres de défilement dorées.
import '@/styles/sound.css';
import '@/styles/scrollbars.css';
import '@/styles/contact-minimal.css';
import '@/styles/write-sheet.css';
import '@/styles/feedback.css';
import '@/styles/design-system.css';
import '@/styles/reference.css';
import '@/styles/collection-v2.css';

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getPublicSettings();
  // Adresse normalisée (protocole ajouté si absent) : un `new URL` sur la valeur brute fait échouer le prérendu de toutes les pages.
  const siteUrl = tryNormalizeSiteUrl(process.env.NEXT_PUBLIC_SITE_URL);
  return {
    ...(siteUrl ? { metadataBase: new URL(siteUrl) } : {}),
    title: { default: SEO.home.title, template: `%s – ${settings.storeName}` },
    description: SEO.home.description,
    openGraph: { siteName: settings.storeName, locale: 'fr_FR', type: 'website' },
  };
}

export default async function ShopLayout({ children }: { children: React.ReactNode }) {
  const promo = await getActivePromotion();
  const settings = await getPublicSettings();
  const socials = buildSocialLinks(settings);
  const menuContacts = buildMenuContacts(settings);
  const showContact = hasContactSection(settings);
  const menuItems = buildMenuItems({ reservationEnabled: RESERVATION_ENABLED, showContact });
  const headerLinks = buildHeaderLinks({ reservationEnabled: RESERVATION_ENABLED, showContact });

  return (
    <PurchaseCartProvider storeName={settings.storeName} whatsappNumber={settings.whatsappNumber}>
      <FavoritesProvider>
      <noscript>
        <style>{'.page-transition{display:none!important}'}</style>
      </noscript>
      <FirstLoadLoader kicker="Robes événementielles à Bouaké" logoSrc="/brand/logo-crochet-640.webp" />
      <a className="skip-link" href="#contenu">
        Aller au contenu
      </a>
      {promo ? <PromoChrome promo={promo} /> : null}
      <Header storeName={settings.storeName} links={headerLinks} reservationHref={RESERVATION_ENABLED ? COLLECTION_PATH : null} />
      <main id="contenu" tabIndex={-1}>
        {children}
      </main>
      <Footer settings={settings} reservationEnabled={RESERVATION_ENABLED} />
      {/* Le menu est un modal qui entre par la droite (CurtainModal) et occupe tout l'écran sur téléphone. */}
      <MenuModal storeName={settings.storeName} items={menuItems} socials={socials} />
      {/* Téléphone (< 700 px) : panneau plein écran (MobileMenu) ; de 700 px à 960 px, le menu à rideaux ci-dessus ; au-delà, les liens sont dans l'en-tête. */}
      <MobileMenu items={menuItems} contacts={menuContacts} />
      {/* Tiroir du panier d'achat (v0.21), ouvert par l'icône de l'en-tête ou par « Acheter ». */}
      <CartDrawer />
      <ShopDrawers />
      <ModalRouteSync />
      <FooterLogoDock />
      <PageTransition />
      <SoundToggle />
      <UiSounds />
      {/* Feuille « Écrire à Leno'o » : capte les clics sur les liens WhatsApp (interrupteur : NEXT_PUBLIC_WRITE_SHEET_ENABLED=0). */}
      {WRITE_SHEET_ENABLED && <WriteSheet />}
      {/* Fenêtre d'avis : ouverte par le lien du pied de page, l'invitation de la confirmation de réservation ou l'adresse `?avis=` (NEXT_PUBLIC_FEEDBACK_ENABLED=0 la retire). */}
      {FEEDBACK_ENABLED && <FeedbackSheet />}
      <HoverAccordions />
      <CookieBanner homeAnalytics={HOME_ANALYTICS_ENABLED} />
      <ConsentGatedAnalytics />
      {HOME_ANALYTICS_ENABLED && <AnalyticsTracker />}
      </FavoritesProvider>
    </PurchaseCartProvider>
  );
}
