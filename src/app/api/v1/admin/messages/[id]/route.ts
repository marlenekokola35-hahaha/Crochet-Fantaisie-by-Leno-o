import { messageActionSchema } from '@/lib/validation/message-admin.schema';
import { requireAdminApi } from '@/server/auth/guards';
import { HttpError, assertSameOrigin, jsonOk, readJson, withApi } from '@/server/http';
import { markContactMessageRead, setContactMessageNote, setContactMessageStatus } from '@/server/services/contact-messages.service';

export const dynamic = 'force-dynamic';

interface RouteContext {
  params: { id: string };
}

/** Actions de l'admin sur un message : ouvrir (« Lu »), changer le statut, écrire la note interne. */
export const POST = withApi<RouteContext>(async (request, { params }) => {
  assertSameOrigin(request);
  await requireAdminApi();
  const input = messageActionSchema.parse(await readJson(request));
  if (input.action === 'read') {
    await markContactMessageRead(params.id); // sans effet si le message n'est plus « Nouveau » : jamais une erreur
    return jsonOk({});
  }
  const done = input.action === 'status' ? await setContactMessageStatus(params.id, input.status) : await setContactMessageNote(params.id, input.note);
  if (!done) throw new HttpError(404, 'NOT_FOUND', 'Ce message n’existe plus.');
  return jsonOk({});
});
