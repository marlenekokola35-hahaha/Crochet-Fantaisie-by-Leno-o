import Link from 'next/link';
import { COLLECTION_PATH, PUBLIC_ROUTES } from '@/lib/constants/routes';
import { hasContactChannels } from '@/lib/shop/contact';
import { buildSocialLinks } from '@/lib/shop/socials';
import type { PublicSettings } from '@/server/services/catalog.queries';
import { FooterCredit } from './FooterCredit';
import { SocialIcon, type SocialIconName } from './SocialIcons';

const SIGNATURE = 'Robes événementielles à Bouaké';

interface FooterIcon {
  name: SocialIconName;
  label: string;
  href: string;
}

/**
 * Pied de page (CDC §17.2) en deux parties, sur le vert du logo :
 *  1. logo, signature et contact (icônes) · informations (légal, crédits, à propos) · navigation ;
 *  2. le nom de la marque en grand (filigrane) et le crédit « Créé par AKATech Studio ».
 * Une icône n'apparaît que si son lien est configuré : aucun lien fabriqué.
 */
export function Footer({ settings, reservationEnabled }: { settings: PublicSettings; reservationEnabled: boolean }) {
  const { storeName } = settings;
  const icons: FooterIcon[] = [
    ...buildSocialLinks(settings),
    ...(settings.contactEmail ? [{ name: 'mail' as const, label: 'Nous écrire par e-mail', href: `mailto:${settings.contactEmail}` }] : []),
  ];
  const showContact = hasContactChannels(settings);

  return (
    <footer className="site-footer">
      <div className="container footer-top">
        <section className="footer-brand" aria-label={storeName}>
          <Link href={PUBLIC_ROUTES.home} className="footer-logo" aria-label={`${storeName} — accueil`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/logo-crochet-fantaisie-transparent.png" alt={storeName} width={640} height={640} loading="lazy" />
          </Link>
          <p className="footer-signature">{SIGNATURE}</p>
          {icons.length > 0 && (
            <nav className="footer-icons" aria-label="Nous joindre">
              {icons.map((icon) => (
                <a key={icon.name} href={icon.href} aria-label={icon.label} {...(icon.name === 'mail' ? {} : { target: '_blank', rel: 'noopener noreferrer' })}>
                  <SocialIcon name={icon.name} size={22} />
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
            <li><Link href={PUBLIC_ROUTES.about}>À propos</Link></li>
            <li><Link href="/aide">Aide</Link></li>
            <li><Link href="/livraison">Livraison</Link></li>
            <li><Link href="/faq">Questions fréquentes</Link></li>
            <li><Link href="/conditions-de-location">Conditions de location</Link></li>
            <li><Link href={PUBLIC_ROUTES.credits}>Crédits</Link></li>
            <li><Link href={PUBLIC_ROUTES.cgu}>Conditions d’utilisation</Link></li>
            <li><Link href={PUBLIC_ROUTES.cgv}>Conditions de vente</Link></li>
            <li><Link href={PUBLIC_ROUTES.legalNotice}>Mentions légales</Link></li>
            <li><Link href={PUBLIC_ROUTES.privacy}>Politique de confidentialité</Link></li>
            <li><Link href={PUBLIC_ROUTES.cookies}>Gérer mes cookies</Link></li>
          </ul>
        </nav>

        <nav className="footer-col footer-col-nav" aria-labelledby="footer-nav-title">
          <h2 id="footer-nav-title" className="footer-heading">
            Navigation
          </h2>
          <ul>
            <li><Link href={PUBLIC_ROUTES.home}>Accueil</Link></li>
            {reservationEnabled && <li><Link href={COLLECTION_PATH}>La collection</Link></li>}
            {showContact && <li><Link href="/#contact">Contact</Link></li>}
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
