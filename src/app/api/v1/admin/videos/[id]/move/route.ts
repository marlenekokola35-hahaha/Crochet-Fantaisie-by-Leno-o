import { videoMoveSchema } from '@/lib/validation/video.schema';
import { requireAdminApi } from '@/server/auth/guards';
import { assertSameOrigin, jsonOk, readJson, withApi } from '@/server/http';
import { moveVideo } from '@/server/services/videos.service';

export const dynamic = 'force-dynamic';

interface RouteContext {
  params: { id: string };
}

/** Monte ou descend la vidéo dans la liste de son emplacement. */
export const POST = withApi<RouteContext>(async (request, { params }) => {
  assertSameOrigin(request);
  await requireAdminApi();
  const { direction } = videoMoveSchema.parse(await readJson(request, 500));
  await moveVideo(params.id, direction);
  return jsonOk({});
});
