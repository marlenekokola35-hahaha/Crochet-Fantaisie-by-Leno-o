import { CONTACT_FORM_UNAVAILABLE_MESSAGE } from '@/content/contact-messages';
import { CONTACT_RATE_LIMITS } from '@/lib/constants/contact';
import { CONTACT_FORM_ENABLED } from '@/lib/constants/features';
import { contactInputSchema } from '@/lib/validation/contact.schema';
import { hashIdentifier } from '@/server/auth/tokens';
import { enforceRateLimit, isHoneypotFilled, pathOfReferer } from '@/server/contact-guards';
import { HttpError, assertSameOrigin, getClientIp, jsonOk, readJson, withApi } from '@/server/http';
import { logInfo } from '@/server/logger';
import { sendContactMessage } from '@/server/services/contact.service';
import { consumeRateLimit } from '@/server/services/rate-limit';

export const dynamic = 'force-dynamic';

/**
 * Message d'un client à la vendeuse. Garde-fous dans l'ordre : interrupteur, origine, limite par IP, taille et type du
 * corps, champ piège (faux succès ; le message, s'il est valide, est quand même gardé et rangé en « Suspect »), validation, limite par contact, plafond journalier d'e-mails tous visiteurs (protège le
 * quota Resend partagé avec les e-mails de réservation), puis enregistrement du message et alerte e-mail.
 */
export const POST = withApi(async (request) => {
  if (!CONTACT_FORM_ENABLED) throw new HttpError(503, 'SERVICE_UNAVAILABLE', CONTACT_FORM_UNAVAILABLE_MESSAGE);
  assertSameOrigin(request);
  await enforceRateLimit(`contact:ip:${hashIdentifier(getClientIp(request))}`, CONTACT_RATE_LIMITS.perIp);

  const body = await readJson(request);
  if (isHoneypotFilled(body)) {
    logInfo('contact.honeypot');
    // Un vrai message peut arriver ainsi (remplissage automatique du navigateur) : s'il est valide, on le GARDE rangé en « Traité » avec une note
    // « Suspect », sans pastille ni alerte e-mail. Un robot n'y gagne rien (aucune alerte), une cliente n'y perd rien. Le visiteur voit « envoyé ».
    const suspect = contactInputSchema.safeParse(body);
    if (suspect.success) {
      await sendContactMessage(suspect.data, { suspect: true, pagePath: pathOfReferer(request.headers.get('referer')) }).catch(() => undefined);
    }
    return jsonOk({ sent: true }, 201);
  }

  const input = contactInputSchema.parse(body);
  await enforceRateLimit(`contact:who:${hashIdentifier(input.phoneE164 ?? input.email ?? input.name)}`, CONTACT_RATE_LIMITS.perContact);
  // Le plafond quotidien protège le quota d'E-MAILS Resend (partagé avec les réservations), pas la capture : au-delà, le message est
  // quand même enregistré et visible dans l'admin, seule l'alerte e-mail est sautée.
  const dailyCap = await consumeRateLimit('contact:global', CONTACT_RATE_LIMITS.global.limit, CONTACT_RATE_LIMITS.global.windowSeconds);
  await sendContactMessage(input, { emailAllowed: dailyCap.allowed, pagePath: pathOfReferer(request.headers.get('referer')) });
  return jsonOk({ sent: true }, 201);
});
