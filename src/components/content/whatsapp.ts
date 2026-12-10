import { whatsappLink } from '@/lib/shop/whatsapp';

/** Lien WhatsApp vers Leno'o avec un message déjà écrit ; null (et donc pas de bouton) si son numéro n'est pas renseigné. */
export const whatsappHref = (phone: string | null, message: string): string | null => (phone ? whatsappLink(phone, message) : null);
