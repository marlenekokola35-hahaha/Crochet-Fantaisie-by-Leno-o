import { BRAND_CONTACT } from '@/content/teaser';
import type { PublicSettings } from '@/server/services/catalog.queries';
import { whatsappLink } from './whatsapp';

export type SocialName = 'whatsapp' | 'instagram' | 'tiktok' | 'facebook';

export interface SocialLink {
  name: SocialName;
  label: string;
  href: string;
}

/**
 * Réseaux de la marque, dans l'ordre d'affichage (WhatsApp, Instagram, TikTok, Facebook). Un réseau sans lien configuré
 * n'apparaît pas : aucun lien n'est fabriqué. Source unique du pied de page et du pied du menu.
 */
export function buildSocialLinks(settings: Pick<PublicSettings, 'whatsappLink' | 'instagramUrl' | 'tiktokUrl' | 'facebookUrl'>): SocialLink[] {
  const links: Array<SocialLink | null> = [
    settings.whatsappLink ? { name: 'whatsapp', label: 'WhatsApp', href: settings.whatsappLink } : null,
    settings.instagramUrl ? { name: 'instagram', label: 'Instagram', href: settings.instagramUrl } : null,
    settings.tiktokUrl ? { name: 'tiktok', label: 'TikTok', href: settings.tiktokUrl } : null,
    settings.facebookUrl ? { name: 'facebook', label: 'Facebook', href: settings.facebookUrl } : null,
  ];
  return links.filter((link): link is SocialLink => link !== null);
}

export interface MenuContact {
  name: 'whatsapp' | 'mail';
  label: string;
  href: string;
}

/**
 * Pied du menu du téléphone (13 déc. 2026) : seulement le WhatsApp et l'e-mail de l'entreprise, plus les liens vers les réseaux.
 * WhatsApp : le numéro des Réglages ; à défaut, celui de la marque (BRAND_CONTACT), pour qu'il ne manque jamais. E-mail : seulement s'il est renseigné.
 */
export function buildMenuContacts(settings: Pick<PublicSettings, 'whatsappLink' | 'contactEmail'>): MenuContact[] {
  const whatsapp = settings.whatsappLink ?? whatsappLink(BRAND_CONTACT.phone);
  const contacts: Array<MenuContact | null> = [
    whatsapp ? { name: 'whatsapp', label: 'WhatsApp', href: whatsapp } : null,
    settings.contactEmail ? { name: 'mail', label: 'E-mail', href: `mailto:${settings.contactEmail}` } : null,
  ];
  return contacts.filter((contact): contact is MenuContact => contact !== null);
}
