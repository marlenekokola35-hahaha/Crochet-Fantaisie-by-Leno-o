// Formulaire de contact : sujets, canaux de réponse, limites et protections (même esprit que la commande).
export const CONTACT_TOPICS = ['PRODUCT', 'ORDER', 'AVAILABILITY', 'OTHER'] as const;
export type ContactTopic = (typeof CONTACT_TOPICS)[number];

export const REPLY_CHANNELS = ['WHATSAPP', 'EMAIL'] as const;
export type ReplyChannel = (typeof REPLY_CHANNELS)[number];

export const CONTACT_LIMITS = { name: 80, email: 120, message: 1200, messageMin: 10 } as const;

export const CONTACT_RATE_LIMITS = {
  perIp: { limit: 5, windowSeconds: 600 },
  perContact: { limit: 3, windowSeconds: 3600 },
  /**
   * Plafond TOUS visiteurs confondus, par jour. Les messages du formulaire partent directement par Resend et ne sont pas comptés par la page
   * Infrastructure ; or l'offre gratuite de Resend n'autorise que 100 e-mails par jour (service-limits.ts), partagés avec les e-mails de
   * réservation. Sans plafond, des robots répartis sur plusieurs adresses pourraient épuiser ce quota et bloquer les confirmations aux clientes.
   * 25 par jour laisse largement la place aux vrais messages ; au-delà, le formulaire renvoie vers WhatsApp. Compté seulement pour un message
   * valide (après le champ piège et la validation) : un robot qui envoie du vide n'use pas ce plafond.
   */
  global: { limit: 25, windowSeconds: 86_400 },
} as const;
