import { z } from 'zod';
import { CONTACT_FORM_UNAVAILABLE_MESSAGE } from '@/content/contact-messages';
import { CONTACT_RATE_LIMITS } from '@/lib/constants/contact';
import { WRITE_SHEET_ENABLED } from '@/lib/constants/features';
import { SHEET_SOURCES, buildWhatsappText, cleanOrigin } from '@/lib/write-sheet';
import { contactInputSchema } from '@/lib/validation/contact.schema';
import { hashIdentifier } from '@/server/auth/tokens';
import { enforceRateLimit, isHoneypotFilled, pathOfReferer } from '@/server/contact-guards';
import { HttpError, assertSameOrigin, getClientIp, jsonOk, readJson, withApi } from '@/server/http';
import { logInfo } from '@/server/logger';
import { createContactMessage, resolveSellerWhatsappUrl } from '@/server/services/contact-messages.service';
import { consumeRateLimit } from '@/server/services/rate-limit';

export const dynamic = 'force-dynamic';

/** Ce que la feuille ajoute au corps d'un message de contact : d'où il vient (bouton ou panier) et l'identifiant du bouton touché. */
const sheetMetaSchema = z.object({
  source: z.enum(SHEET_SOURCES).default('WHATSAPP_BUTTON'),
  origin: z
    .string()
    .optional()
    .transform((value) => cleanOrigin(value)),
});

/**
 * Message écrit depuis la feuille « Écrire à Leno'o » (boutons WhatsApp du site, « Commander » du panier). Mêmes garde-fous que `/api/v1/contact`,
 * dans le même ordre : interrupteur, origine, limite par IP, taille et type du corps, champ piège (faux succès), validation, limite par contact, puis
 * plafond journalier d'E-MAILS partagé avec le formulaire de contact (au-delà, le message est gardé, seule l'alerte e-mail est sautée).
 *
 * Réponse : `{ saved: true, whatsappUrl }`. Le lien WhatsApp (numéro des Réglages, message prérempli) est construit ICI : la feuille l'ouvre ensuite.
 * Une réponse en erreur ne ferme jamais l'accès à WhatsApp : la feuille garde le lien du bouton touché pour ce cas.
 */
export const POST = withApi(async (request) => {
  if (!WRITE_SHEET_ENABLED) throw new HttpError(503, 'SERVICE_UNAVAILABLE', CONTACT_FORM_UNAVAILABLE_MESSAGE);
  assertSameOrigin(request);
  await enforceRateLimit(`messages:ip:${hashIdentifier(getClientIp(request))}`, CONTACT_RATE_LIMITS.perIp);

  const body = await readJson(request);
  if (isHoneypotFilled(body)) {
    logInfo('messages.honeypot');
    // Même principe que le formulaire de contact : un message valide n'est jamais perdu (rangé en « Traité », note « Suspect », sans alerte).
    const suspect = contactInputSchema.safeParse(body);
    const meta = sheetMetaSchema.safeParse(body);
    if (suspect.success && meta.success) {
      await createContactMessage(suspect.data, { source: meta.data.source, suspect: true, pagePath: pathOfReferer(request.headers.get('referer')), ...(meta.data.origin ? { context: { origin: meta.data.origin } } : {}) }).catch(() => undefined);
    }
    return jsonOk({ saved: true, whatsappUrl: null }, 201);
  }

  const input = contactInputSchema.parse(body);
  const meta = sheetMetaSchema.parse(body);
  await enforceRateLimit(`messages:who:${hashIdentifier(input.phoneE164 ?? input.email ?? input.name)}`, CONTACT_RATE_LIMITS.perContact);
  const dailyCap = await consumeRateLimit('contact:global', CONTACT_RATE_LIMITS.global.limit, CONTACT_RATE_LIMITS.global.windowSeconds);

  await createContactMessage(input, {
    source: meta.source,
    emailAllowed: dailyCap.allowed,
    pagePath: pathOfReferer(request.headers.get('referer')),
    ...(meta.origin ? { context: { origin: meta.origin } } : {}),
  });
  const whatsappUrl = await resolveSellerWhatsappUrl(buildWhatsappText({ name: input.name, message: input.message }));
  return jsonOk({ saved: true, whatsappUrl }, 201);
});
