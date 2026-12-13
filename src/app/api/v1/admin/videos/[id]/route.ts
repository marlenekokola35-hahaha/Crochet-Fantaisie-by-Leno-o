import { videoUpdateSchema } from '@/lib/validation/video.schema';
import { requireAdminApi } from '@/server/auth/guards';
import { assertSameOrigin, jsonOk, readJson, withApi } from '@/server/http';
import { deleteVideo, updateVideo } from '@/server/services/videos.service';

export const dynamic = 'force-dynamic';

interface RouteContext {
  params: { id: string };
}

/** Change le titre ou publie / dépublie une vidéo. */
export const PUT = withApi<RouteContext>(async (request, { params }) => {
  assertSameOrigin(request);
  await requireAdminApi();
  await updateVideo(params.id, videoUpdateSchema.parse(await readJson(request, 2_000)));
  return jsonOk({});
});

/** Retire la vidéo (et son fichier chez Cloudinary, au mieux). */
export const DELETE = withApi<RouteContext>(async (request, { params }) => {
  assertSameOrigin(request);
  const admin = await requireAdminApi();
  await deleteVideo(params.id, admin);
  return jsonOk({});
});
