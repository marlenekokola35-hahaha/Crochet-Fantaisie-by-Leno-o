import Link from 'next/link';
import { COLLECTION_PATH, PUBLIC_ROUTES } from '@/lib/constants/routes';
import { hasContactChannels } from '@/lib/shop/contact';
import { buildSocialLinks } from '@/lib/shop/socials';
import type { PublicSettings } from '@/server/services/catalog.queries';
import { FooterCredit } from './FooterCredit';

const SIGNATURE = 'Robe événementielle à Bouaké';

interface FooterContact {
  name: 'whatsapp' | 'instagram' | 'tiktok' | 'facebook' | 'mail';
  /** Texte affiché (et nom accessible du lien) : les réseaux s'écrivent en lettres, plus d'icônes (12 déc. 2026). */
  label: string;
  href: string;
}

/**
 * Pied de page (CDC §17.2) en deux parties, sur le vert du logo :
 *  1. logo, signature et contact (réseaux écrits en lettres : WhatsApp, Instagram, TikTok, Facebook, e-mail) · informations (légal, crédits, à propos) · navigation ;
 *  2. le nom de la marque en grand (filigrane) et le crédit « Créé par AKATech Studio ».
 * Un réseau n'apparaît que si son lien est configuré : aucun lien fabriqué. Le logo est l'emplacement où se pose le logo de l'en-tête (FooterLogoDock).
 */
export function Footer({ settings, reservationEnabled }: { settings: PublicSettings; reservationEnabled: boolean }) {
  const { storeName } = settings;
  const contacts: FooterContact[] = [
    ...buildSocialLinks(settings),
    ...(settings.contactEmail ? [{ name: 'mail' as const, label: 'E-mail', href: `mailto:${settings.contactEmail}` }] : []),
  ];
  const showContact = hasContactChannels(settings);

  return (
    <footer className="site-footer">
      <div className="container footer-top">
        <section className="footer-brand" aria-label={storeName}>
          <Link href={PUBLIC_ROUTES.home} className="footer-logo" aria-label={`${storeName} — accueil`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/logo-mark-transparent.png" alt={storeName} width={176} height={176} loading="lazy" />
          </Link>
          <p className="footer-signature">{SIGNATURE}</p>
          {contacts.length > 0 && (
            <nav className="footer-socials" aria-label="Nous joindre">
              {contacts.map((contact) => (
                <a key={contact.name} href={contact.href} data-track={contact.name === 'whatsapp' ? 'whatsapp_footer' : 'social_link'} {...(contact.name === 'mail' ? {} : { target: '_blank', rel: 'noopener noreferrer' })}>
                  {contact.label}
                </a>
              ))}
            </nav>
          )}
        </section>

        <nav className="footer-col footer-col-info" aria-labelledby="footer-info-title">
          <h2 id="footer-info-title" className="footer-heading">
            Informations
          </h2>
          <ul>
            <li><Link href={PUBLIC_ROUTES.about} data-track="footer_link">À propos</Link></li>
            <li><Link href="/aide" data-track="footer_link">Aide</Link></li>
            <li><Link href="/livraison" data-track="footer_link">Livraison</Link></li>
            <li><Link href="/faq" data-track="footer_link">Questions fréquentes</Link></li>
            <li><Link href="/conditions-de-location" data-track="footer_link">Conditions de location</Link></li>
            <li><Link href={PUBLIC_ROUTES.credits} data-track="footer_link">Crédits</Link></li>
            <li><Link href={PUBLIC_ROUTES.legalNotice} data-track="footer_link">Mentions légales</Link></li>
            <li><Link href={PUBLIC_ROUTES.privacy} data-track="footer_link">Politique de confidentialité</Link></li>
            <li><Link href={PUBLIC_ROUTES.cookies} data-track="footer_link">Gérer mes cookies</Link></li>
          </ul>
        </nav>

        <nav className="footer-col footer-col-nav" aria-labelledby="footer-nav-title">
          <h2 id="footer-nav-title" className="footer-heading">
            Navigation
          </h2>
          <ul>
            <li><Link href={PUBLIC_ROUTES.home} data-track="footer_link">Accueil</Link></li>
            {reservationEnabled && <li><Link href={COLLECTION_PATH} data-track="footer_link">La collection</Link></li>}
            {showContact && <li><Link href="/#contact" data-track="footer_link">Contact</Link></li>}
          </ul>
        </nav>
      </div>

      <div className="footer-bottom">
        <p className="footer-watermark" aria-hidden="true">
          CROCHET FANTAISIE
        </p>
        <div className="container footer-credit-row">
          <p>
            © {new Date().getFullYear()} {storeName}. Tous droits réservés.
          </p>
          <p className="footer-made">
            Créé par <FooterCredit />
          </p>
        </div>
      </div>
    </footer>
  );
}
