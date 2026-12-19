import Link from 'next/link';
import { copyrightLine } from '@/content/copyright';
import { BRAND_SLOGAN } from '@/content/teaser';
import { FEEDBACK_TEXT } from '@/content/feedback';
import { FEEDBACK_ENABLED, FEEDBACK_OPEN_ATTRIBUTE, FEEDBACK_REFERENCE_PARAM } from '@/lib/constants/feedback';
import { COLLECTION_PATH, PUBLIC_ROUTES } from '@/lib/constants/routes';
import { hasContactChannels } from '@/lib/shop/contact';
import { buildSocialLinks } from '@/lib/shop/socials';
import type { PublicSettings } from '@/server/services/catalog.queries';
import { FooterWatermark } from './FooterWatermark';
import { NewsletterForm } from './NewsletterForm';
import { AKATECH_NAME, AKATECH_URL } from '@/lib/constants/credits';
import '@/styles/footer-z.css';

interface FooterContact {
  name: 'whatsapp' | 'instagram' | 'tiktok' | 'facebook' | 'mail';
  /** Texte affiché (et nom accessible du lien) : les réseaux s'écrivent en lettres, plus d'icônes (12 déc. 2026). */
  label: string;
  href: string;
}

/**
 * Pied de page (v0.32) : tout le fond en or champagne ; filigrane géant « BY LENO’O » de ce même champagne qui sort du pied de page sur le vert du site,
 * newsletter en pilule, réseaux, quatre colonnes, bandeau défilant. « Crédits » : le logo AKATech apparaît au survol.
 */
export function Footer({ settings, reservationEnabled }: { settings: PublicSettings; reservationEnabled: boolean }) {
  const { storeName } = settings;
  const contacts: FooterContact[] = [
    ...buildSocialLinks(settings),
    ...(settings.contactEmail ? [{ name: 'mail' as const, label: settings.contactEmail, href: `mailto:${settings.contactEmail}` }] : []),
  ];
  const showContact = hasContactChannels(settings);

  const link = (href: string, label: string) => (
    <li key={href}><Link href={href}>{label}</Link></li>
  );
  const band = [BRAND_SLOGAN, 'Crochet fait main', 'Chaque maille raconte une histoire'];

  return (
    <footer className="site-footer fz">
      <div className="fz-top"><FooterWatermark /></div>
      <div className="fz-body">
        <section className="fz-news" aria-label="Newsletter"><NewsletterForm source="footer" /></section>
        <Link href={PUBLIC_ROUTES.home} className="footer-logo fz-logo" aria-label={`${storeName} — accueil`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/logo-mark-transparent.png" alt={storeName} width={96} height={96} loading="lazy" />
        </Link>
        {contacts.length > 0 && (
          <nav aria-label="Nous joindre">
            <ul className="fz-socials">
              {contacts.map((contact) => (
                <li key={contact.name}>
                  <a href={contact.href} data-track={contact.name === 'whatsapp' ? 'whatsapp_footer' : 'social_link'} {...(contact.name === 'mail' ? {} : { target: '_blank', rel: 'noopener noreferrer' })}>{contact.label}</a>
                </li>
              ))}
            </ul>
          </nav>
        )}
        <div className="fz-cols">
          <nav aria-label="Aide">
            <h2>Aide</h2>
            <ul>{link('/aide', 'Aide')}{link('/faq', 'Questions fréquentes')}{link('/livraison', 'Livraison')}{link('/conditions-de-location', 'Conditions de location')}</ul>
          </nav>
          <nav aria-label="Boutique">
            <h2>Boutique</h2>
            <ul>{reservationEnabled && [link(COLLECTION_PATH, 'Collection'), link('/comment-ca-marche', 'Comment ça marche'), link('/sur-mesure', 'Sur mesure')]}</ul>
          </nav>
          <nav aria-label="La maison">
            <h2>La maison</h2>
            <ul>
              {link(PUBLIC_ROUTES.home, 'Accueil')}{link(PUBLIC_ROUTES.about, 'À propos')}{(reservationEnabled || showContact) && link('/#contact', 'Contact')}
              {/* Sans JavaScript le lien recharge la page avec `?avis=1`, qui ouvre la fenêtre ; avec JavaScript un seul écouteur capte le clic. */}
              {FEEDBACK_ENABLED && (
                <li>
                  <a href={`?${FEEDBACK_REFERENCE_PARAM}=1`} {...{ [FEEDBACK_OPEN_ATTRIBUTE]: '' }} data-track="footer_link">
                    {FEEDBACK_TEXT.footerLink}
                  </a>
                </li>
              )}
            </ul>
          </nav>
          <nav aria-label="Informations légales">
            <h2>Légal</h2>
            <ul>
              {link(PUBLIC_ROUTES.legalNotice, 'Mentions légales')}{link(PUBLIC_ROUTES.privacy, 'Politique de confidentialité')}{link(PUBLIC_ROUTES.cookies, 'Cookies')}
              <li className="fz-credit">
                <Link href={PUBLIC_ROUTES.credits} data-track="footer_link">Crédits</Link>
                <a className="fz-credit__logo" href={AKATECH_URL} target="_blank" rel="noopener noreferrer" aria-label={`${AKATECH_NAME}, site web (nouvel onglet)`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/brand/akatech-logo.webp" alt="" width={96} height={96} loading="lazy" />
                </a>
              </li>
            </ul>
          </nav>
        </div>
        <p className="fz-rights">{copyrightLine()}</p>
      </div>
      <div className="fz-band">
        <div className="fz-band__track">
          {[0, 1].map((copy) => (
            <ul key={copy} aria-hidden={copy === 1 ? true : undefined}>
              {band.map((text) => {
                const [first, ...rest] = text.split(' ');
                return <li key={text}><em>{first}</em> {rest.join(' ')}</li>;
              })}
            </ul>
          ))}
        </div>
      </div>
    </footer>
  );
}
