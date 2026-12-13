import { videoInputSchema } from '@/lib/validation/video.schema';
import { requireAdminApi } from '@/server/auth/guards';
import { assertSameOrigin, jsonOk, readJson, withApi } from '@/server/http';
import { createVideo } from '@/server/services/videos.service';

export const dynamic = 'force-dynamic';

/** Ajoute une vidéo (fichier déjà envoyé chez Cloudinary, ou lien) à un emplacement. Le serveur revérifie l'origine du fichier et lit le lien lui-même. */
export const POST = withApi(async (request) => {
  assertSameOrigin(request);
  const admin = await requireAdminApi();
  const input = videoInputSchema.parse(await readJson(request, 8_000));
  return jsonOk(await createVideo(input, admin), 201);
});
