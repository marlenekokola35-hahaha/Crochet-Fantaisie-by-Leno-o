'use client';

import { useState } from 'react';
import { VIDEOS_CONTENT } from '@/content/videos';
import type { PublicVideo } from '@/lib/video-view';

// Lecteur d'une vidéo du site (lot D). Trois cas, jamais de lecture automatique avec du son :
//  - fichier chez Cloudinary : balise vidéo à commandes, rien n'est téléchargé avant l'appui sur lecture (preload="none", image d'affiche) ;
//  - lecteur YouTube / TikTok / Instagram : un BOUTON d'abord. Le lecteur tiers (qui peut déposer des cookies) n'est chargé qu'après le clic ;
//  - lien ordinaire : un lien vers le site, dans un nouvel onglet.
// Le cadre est « bac à sable » : le lecteur ne peut ni changer l'adresse de notre page ni ouvrir de fenêtre sans geste.

const FRAME_ALLOW = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
const FRAME_SANDBOX = 'allow-scripts allow-same-origin allow-presentation allow-popups allow-popups-to-escape-sandbox allow-forms';

export function VideoPlayer({ video }: { video: PublicVideo }) {
  const [started, setStarted] = useState(false);
  const portrait = video.provider === 'TIKTOK' || video.provider === 'INSTAGRAM';

  if (video.src) {
    return (
      <figure className="video-card">
        <video className="video-card__media" controls playsInline preload="none" poster={video.poster ?? undefined} aria-label={video.title}>
          <source src={video.src} />
          {VIDEOS_CONTENT.fileFallback}
        </video>
        <figcaption className="video-card__caption">{video.title}</figcaption>
      </figure>
    );
  }

  if (video.embedUrl) {
    return (
      <figure className={`video-card${portrait ? ' video-card--portrait' : ''}`}>
        <div className="video-card__stage">
          {started ? (
            <iframe
              className="video-card__frame"
              src={video.embedUrl}
              title={video.title}
              allow={FRAME_ALLOW}
              sandbox={FRAME_SANDBOX}
              allowFullScreen
              loading="lazy"
              referrerPolicy="strict-origin-when-cross-origin"
            />
          ) : (
            <button type="button" className="video-card__start" onClick={() => setStarted(true)} data-track="video_play" aria-label={`${VIDEOS_CONTENT.playLabel} : ${video.title}`}>
              <span className="video-card__play" aria-hidden="true" />
              <span className="video-card__label">{VIDEOS_CONTENT.playLabel}</span>
              <span className="video-card__provider">{video.providerName}</span>
            </button>
          )}
        </div>
        {!started && <p className="video-card__notice">{VIDEOS_CONTENT.thirdPartyNotice(video.providerName)}</p>}
        <figcaption className="video-card__caption">{video.title}</figcaption>
      </figure>
    );
  }

  if (video.href) {
    return (
      <figure className="video-card video-card--link">
        <a className="btn btn-ghost btn-arrow" href={video.href} target="_blank" rel="noopener noreferrer nofollow">
          {VIDEOS_CONTENT.openLabel(video.providerName)}
        </a>
        <figcaption className="video-card__caption">{video.title}</figcaption>
      </figure>
    );
  }

  return null;
}
