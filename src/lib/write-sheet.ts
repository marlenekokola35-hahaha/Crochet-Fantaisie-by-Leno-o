import { CONTACT_LIMITS } from '@/lib/constants/contact';
import { WRITE_SHEET } from '@/content/write-sheet';
import { toWhatsappDigits } from '@/lib/shop/whatsapp';

// Feuille « Écrire à Leno'o » : la logique PURE (sans React, sans réseau), testée à part. Le composant (WriteSheet.tsx) s'occupe de l'écran.

/** D'où vient le message : un bouton WhatsApp du site, ou « Commander » dans le panier. Valeurs de l'énumération `ContactMessageSource`. */
export const SHEET_SOURCES = ['WHATSAPP_BUTTON', 'CART'] as const;
export type SheetSource = (typeof SHEET_SOURCES)[number];

export interface WhatsappLinkParts {
  /** Numéro en chiffres, tel qu'il figure dans le lien. */
  digits: string;
  /** Message déjà écrit dans le lien (paramètre `text`), ou null. */
  text: string | null;
}

/** Lit un lien `https://wa.me/<numéro>?text=…` ; null pour tout autre lien (le clic garde alors son comportement normal). */
export function parseWhatsappLink(href: string | null | undefined): WhatsappLinkParts | null {
  if (!href) return null;
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' || url.hostname !== 'wa.me') return null;
  const digits = toWhatsappDigits(url.pathname.replace(/^\/+/, ''));
  if (!digits) return null;
  const text = url.searchParams.get('text');
  return { digits, text: text && text.trim() !== '' ? text : null };
}

/** Coupe un texte trop long à la dernière fin de ligne ou de mot, avec « … » : il tient ainsi dans la limite du message. */
export function fitMessage(text: string, max: number = CONTACT_LIMITS.message): string {
  const clean = text.replace(/\r\n?/g, '\n').trim();
  if (clean.length <= max) return clean;
  const room = max - 1;
  const cut = clean.slice(0, room);
  // On préfère couper sur une ligne complète (un panier : jamais une ligne à moitié), à défaut sur un mot, à défaut net.
  const lineEnd = cut.lastIndexOf('\n');
  const wordEnd = cut.lastIndexOf(' ');
  const boundary = lineEnd > room * 0.6 ? lineEnd : wordEnd > room * 0.6 ? wordEnd : -1;
  return `${(boundary > 0 ? cut.slice(0, boundary) : cut).trimEnd()}…`;
}

/**
 * Message affiché dans la feuille : celui du bouton touché s'il en porte un (robe et dates, panier…), sinon une phrase de départ ;
 * sur la fiche d'une robe, la phrase de départ nomme la robe. Toujours modifiable par la cliente.
 */
export function prefillMessage(input: { linkText: string | null; pathname: string; heading: string | null }): string {
  const own = input.linkText ? fitMessage(input.linkText) : '';
  if (own.length >= CONTACT_LIMITS.messageMin) return own;
  const heading = input.heading?.replace(/\s+/g, ' ').trim();
  if (heading && /^\/robe\/[^/]+\/?$/.test(input.pathname)) return fitMessage(WRITE_SHEET.dressMessage(heading.slice(0, 80)));
  return WRITE_SHEET.defaultMessage;
}

/** Les clics sur un lien WhatsApp du panier sont des demandes d'achat ; tous les autres, des messages de bouton. */
export function sourceOfLink(insideCart: boolean): SheetSource {
  return insideCart ? 'CART' : 'WHATSAPP_BUTTON';
}

/** Identifiant du bouton touché (liste fermée des statistiques : minuscules, chiffres et tirets bas). Absent si le bouton n'en a pas. */
export function cleanOrigin(value: string | null | undefined): string | null {
  const v = (value ?? '').trim();
  return /^[a-z0-9_]{1,40}$/.test(v) ? v : null;
}

/**
 * Texte envoyé sur WhatsApp : le message de la cliente, avec « Bonjour Leno'o » devant s'il manque, et son nom en signature s'il n'y figure pas
 * déjà (WhatsApp montre le numéro de l'expéditeur, pas toujours son nom).
 */
export function buildWhatsappText(input: { name: string; message: string }): string {
  const message = input.message.replace(/\r\n?/g, '\n').trim();
  const name = input.name.trim();
  const greeted = /^(bonjour|bonsoir|salut|coucou)\b/i.test(message) ? message : `Bonjour Leno’o, ${message.charAt(0).toLowerCase()}${message.slice(1)}`;
  const mentionsName = name !== '' && greeted.toLowerCase().includes(name.toLowerCase());
  return mentionsName || name === '' ? greeted : `${greeted}\n\n— ${name}`;
}
