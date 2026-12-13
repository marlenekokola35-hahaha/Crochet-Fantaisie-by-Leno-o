import { requireOwnerApi } from '@/server/auth/guards';
import { assertSameOrigin, jsonOk, withApi } from '@/server/http';
import { sendCampaignBatch, startCampaign } from '@/server/services/newsletter-campaign.service';

export const dynamic = 'force-dynamic';
// Un lot tient dans la durée d'une fonction (25 envois, 15 s de temps accordé).
export const maxDuration = 60;

interface RouteContext {
  params: { id: string };
}

/**
 * Lance la campagne (la liste des destinataires est figée au premier appel) puis envoie UN lot. La page d'administration rappelle cette route tant
 * qu'il reste des envois (`done: false`) ; la tâche quotidienne termine ce qui resterait. Rappeler une campagne déjà lancée ne crée aucune
 * seconde liste : l'envoi se poursuit.
 */
export const POST = withApi<RouteContext>(async (request, { params }) => {
  assertSameOrigin(request);
  const admin = await requireOwnerApi();
  const { recipientCount } = await startCampaign(params.id, admin);
  const batch = await sendCampaignBatch(params.id);
  return jsonOk({ recipientCount, ...batch });
});
