import { LoopVideo } from '@/components/shop/LoopVideo';

const VIDEO = '/video/processus.webm';
const POSTER = '/video/processus-poster.webp';

/** Vidéo du bloc « Processus » (15 déc. 2026 : nouvelle vidéo, WebM). Lecture, repli et « réduire les animations » : voir `LoopVideo`. */
export function ProcessVideo() {
  return <LoopVideo src={VIDEO} poster={POSTER} className="proc__video" />;
}
