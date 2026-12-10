import { exportQuerySchema } from '@/lib/validation/export.schema';
import { requireAdminApi } from '@/server/auth/guards';
import { withApi } from '@/server/http';
import { exportReservations } from '@/server/services/reservations-export.service';

export const dynamic = 'force-dynamic';

/**
 * Export des réservations d'une période (CDC D-25) : `?from=AAAA-MM-JJ&to=AAAA-MM-JJ&format=xlsx|pdf&scope=active|all`.
 * Le fichier contient des noms et des téléphones : réponse non mise en cache, téléchargement forcé.
 */
export const GET = withApi(async (request) => {
  const admin = await requireAdminApi();
  const params = new URL(request.url).searchParams;
  const query = exportQuerySchema.parse({ from: params.get('from') ?? undefined, to: params.get('to') ?? undefined, scope: params.get('scope') || undefined, format: params.get('format') ?? undefined });
  const file = await exportReservations(query, admin);
  return new Response(Buffer.from(file.bytes), {
    status: 200,
    headers: {
      'Content-Type': file.contentType,
      'Content-Disposition': `attachment; filename="${file.filename}"`,
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
});
