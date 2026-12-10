import { requireAdminApi } from '@/server/auth/guards';
import { withApi } from '@/server/http';
import { renderContractPdf } from '@/server/services/contract-pdf.service';
import { getContractForPdf } from '@/server/services/reservations-admin.service';

export const dynamic = 'force-dynamic';

interface RouteContext {
  params: { id: string };
}

/**
 * Contrat de location en PDF (RM-38). Le contrat est figé à sa première émission : un second téléchargement rend le MÊME document tant qu'il
 * n'est pas réémis. Réponse non mise en cache : le document contient le nom, le téléphone et l'adresse de la cliente.
 */
export const GET = withApi<RouteContext>(async (_request, { params }) => {
  const admin = await requireAdminApi();
  const data = await getContractForPdf(params.id, admin);
  const bytes = await renderContractPdf(data);
  return new Response(Buffer.from(bytes), {
    status: 200,
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="contrat-${data.reference}.pdf"`,
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
});
