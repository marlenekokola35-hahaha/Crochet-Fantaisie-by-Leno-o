import type { Metadata } from 'next';
import { VideoManager } from '@/components/admin/VideoManager';
import { VIDEO_LIMITS, VIDEO_UPLOAD_ADVICE } from '@/lib/constants/video';
import { requireAdminPage } from '@/server/auth/guards';
import { listAdminVideos, listVideoDressOptions } from '@/server/services/videos.service';

export const metadata: Metadata = { title: 'Vidéos' };
export const dynamic = 'force-dynamic';

export default async function VideosPage() {
  await requireAdminPage();
  const [videos, dresses] = await Promise.all([listAdminVideos(), listVideoDressOptions()]);
  // Les vidéos d'une commande de création se gèrent depuis la commande elle-même ; elles ne sont pas listées ici.
  const siteVideos = videos.filter((video) => video.slot !== 'CREATION');

  return (
    <main>
      <div className="page-head">
        <h1>Vidéos</h1>
      </div>
      <p className="help-text">
        Publiez les vidéos de vos nouvelles créations : en haut de l’accueil, dans le bloc « Vidéos » de l’accueil ou sur la fiche d’une robe. Envoyez un fichier de votre téléphone, ou collez un lien TikTok, YouTube ou Instagram : la vidéo se lit sur le site sans quitter la page. Pour remplacer une vidéo, ajoutez la nouvelle puis retirez l’ancienne. Un lien d’un autre site s’ouvre dans un nouvel onglet.
      </p>
      <p className="help-text">{VIDEO_UPLOAD_ADVICE}</p>
      <p className="help-text">
        Au plus {VIDEO_LIMITS.HOME_HERO} vidéos pour le haut de l’accueil (la première de la liste est affichée), {VIDEO_LIMITS.HOME_GALLERY} pour le bloc « Vidéos », {VIDEO_LIMITS.DRESS} par robe.
      </p>
      <VideoManager videos={siteVideos} slots={['HOME_HERO', 'HOME_GALLERY', 'DRESS']} dressOptions={dresses} />
    </main>
  );
}
