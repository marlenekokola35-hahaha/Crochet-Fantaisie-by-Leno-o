import Link from 'next/link';
import { BRAND_SLOGAN, TEASER } from '@/content/teaser';
import { COLLECTION_PATH, PUBLIC_ROUTES } from '@/lib/constants/routes';
import { hasContactChannels } from '@/lib/shop/contact';
import { buildSocialLinks } from '@/lib/shop/socials';
import type { PublicSettings } from '@/server/services/catalog.queries';
import { FooterCredit } from './FooterCredit';
import { NewsletterForm } from './NewsletterForm';

interface FooterContact {
  name: 'whatsapp' | 'instagram' | 'tiktok' | 'facebook' | 'mail';
  /** Texte affiché (et nom accessible du lien) : les réseaux s'écrivent en lettres, plus d'icônes (12 déc. 2026). */
  label: string;
  href: string;
}

/**
 * Pied de page (v0.21, 12 déc. 2026) : grand, presque plein écran, sur le vert du logo.
 *  Haut : colonne de gauche = logo + slogan (« L'élégance prend forme, maille après maille. ») + réseaux (WhatsApp, Instagram, TikTok, Facebook, e-mail, un lien par réseau, bien espacés) ;
 *         milieu = pages d'information, puis navigation ; à droite, l'inscription à la newsletter (lot F).
 *  Bas  : le filigrane « By Leno'o » sur toute la largeur, puis la rangée discrète des pages légales (mentions légales, politique de confidentialité,
 *         cookies) à gauche, « Tous droits réservés » et « Crédits » à droite. « Crédits » mène à la page Crédits ; « Créé » révèle le logo d'AKATech au survol
 *         et mène au site d'AKATech.
 * Un réseau n'apparaît que si son lien est configuré : aucun lien fabriqué. Le logo est l'emplacement où se pose le logo de l'en-tête (FooterLogoDock) :
 * la classe `footer-logo` et la balise `.site-footer` sont donc conservées.
 */
export function Footer({ settings, reservationEnabled }: { settings: PublicSettings; reservationEnabled: boolean }) {
  const { storeName } = settings;
  const contacts: FooterContact[] = [
    ...buildSocialLinks(settings),
    ...(settings.contactEmail ? [{ name: 'mail' as const, label: 'E-mail', href: `mailto:${settings.contactEmail}` }] : []),
  ];
  const showContact = hasContactChannels(settings);

  return (
    <footer className="site-footer ft">
      <div className="ft-main">
        <div className="ft-top">
          <section className="ft-brand" aria-label={storeName}>
            <Link href={PUBLIC_ROUTES.home} className="footer-logo" aria-label={`${storeName} — accueil`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/brand/logo-mark-transparent.png" alt={storeName} width={176} height={176} loading="lazy" />
            </Link>
            <p className="ft-slogan">{BRAND_SLOGAN}</p>
            {contacts.length > 0 && (
              <nav aria-label="Nous joindre">
                <ul className="ft-socials">
                  {contacts.map((contact) => (
                    <li key={contact.name}>
                      <a href={contact.href} data-track={contact.name === 'whatsapp' ? 'whatsapp_footer' : 'social_link'} {...(contact.name === 'mail' ? {} : { target: '_blank', rel: 'noopener noreferrer' })}>
                        {contact.label}
                      </a>
                    </li>
                  ))}
                </ul>
              </nav>
            )}
          </section>

          <nav className="ft-col" aria-labelledby="footer-info-title">
            <h2 id="footer-info-title" className="ft-heading">
              Informations
            </h2>
            <ul>
              <li><Link href={PUBLIC_ROUTES.about} data-track="footer_link">À propos</Link></li>
              <li><Link href="/aide" data-track="footer_link">Aide</Link></li>
              <li><Link href="/livraison" data-track="footer_link">Livraison</Link></li>
              <li><Link href="/faq" data-track="footer_link">Questions fréquentes</Link></li>
              <li><Link href="/conditions-de-location" data-track="footer_link">Conditions de location</Link></li>
            </ul>
          </nav>

          <nav className="ft-col" aria-labelledby="footer-nav-title">
            <h2 id="footer-nav-title" className="ft-heading">
              Navigation
            </h2>
            <ul>
              <li><Link href={PUBLIC_ROUTES.home} data-track="footer_link">Accueil</Link></li>
              {reservationEnabled && <li><Link href={COLLECTION_PATH} data-track="footer_link">Collection</Link></li>}
              {reservationEnabled && <li><Link href="/comment-ca-marche" data-track="footer_link">Comment ça marche</Link></li>}
              {reservationEnabled && <li><Link href="/sur-mesure" data-track="footer_link">Sur mesure</Link></li>}
              {(reservationEnabled || showContact) && <li><Link href="/#contact" data-track="footer_link">Contact</Link></li>}
            </ul>
          </nav>

          {/* Newsletter (lot F) : inscription avec consentement, confirmation par e-mail. Pas de 11e bloc de l'accueil : elle vit ici. */}
          <section className="ft-col ft-newsletter" aria-label="Newsletter">
            <NewsletterForm source="footer" />
          </section>
        </div>

        <p className="ft-watermark" aria-hidden="true">
          {TEASER.mark}
        </p>
      </div>

      <div className="ft-legal">
        <ul className="ft-legal__links" aria-label="Informations légales">
          <li><Link href={PUBLIC_ROUTES.legalNotice} data-track="footer_link">Mentions légales</Link></li>
          <li><Link href={PUBLIC_ROUTES.privacy} data-track="footer_link">Politique de confidentialité</Link></li>
          <li><Link href={PUBLIC_ROUTES.cookies} data-track="footer_link">Cookies</Link></li>
        </ul>
        <p className="ft-legal__rights">
          © {new Date().getFullYear()} {storeName}. Tous droits réservés.
        </p>
        <p className="ft-legal__credits">
          <Link href={PUBLIC_ROUTES.credits} data-track="footer_link">
            Crédits
          </Link>
          <FooterCredit label="Créé" />
        </p>
      </div>
    </footer>
  );
}
