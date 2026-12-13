import { VideoPlayer } from '@/components/shop/VideoPlayer';
import { EditorialSection } from '@/components/ui/EditorialSection';
import { HOME_VIDEOS_BLOCK } from '@/content/home';
import type { PublicVideo } from '@/lib/video-view';

/** Vidéos de l'accueil : seulement avec de VRAIES vidéos publiées depuis le back-office. Liste vide : le bloc est retiré (CDC §17.2). */
export function VideosBlock({ videos }: { videos: readonly PublicVideo[] }) {
  if (videos.length === 0) return null;
  return (
    <EditorialSection
      id="videos"
      title={HOME_VIDEOS_BLOCK.title}
      tag={HOME_VIDEOS_BLOCK.tag}
      tone="dark"
      wide={
        <ul className="videos-list">
          {videos.map((video) => (
            <li key={video.id}>
              <VideoPlayer video={video} />
            </li>
          ))}
        </ul>
      }
    >
      <></>
    </EditorialSection>
  );
}
