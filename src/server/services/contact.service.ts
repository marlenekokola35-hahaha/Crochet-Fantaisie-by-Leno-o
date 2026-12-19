import type { ContactInput } from '@/lib/validation/contact.schema';
import { createContactMessage } from '@/server/services/contact-messages.service';

/**
 * Message d'une cliente par le formulaire de contact : enregistré (onglet « Messages » de l'admin), puis alerte e-mail à la vendeuse par
 * Resend. L'e-mail ne conditionne plus l'enregistrement : sans clé Resend, avec Resend en panne ou le plafond d'e-mails atteint, le message
 * est quand même gardé et visible. La cliente n'est pas relancée par e-mail automatique (cela ferait de la boutique un relais de spam vers
 * n'importe quelle adresse).
 */
export async function sendContactMessage(input: ContactInput, options: { emailAllowed?: boolean; pagePath?: string | null; suspect?: boolean } = {}): Promise<void> {
  await createContactMessage(input, { source: 'CONTACT_FORM', emailAllowed: options.emailAllowed, pagePath: options.pagePath, suspect: options.suspect });
}
