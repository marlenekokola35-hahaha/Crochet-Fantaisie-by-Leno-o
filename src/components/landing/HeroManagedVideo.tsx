'use client';

import { useEffect, useState } from 'react';

// Fond vidéo du héros de l'accueil (lot D). Lecture automatique SANS SON et en boucle, seulement si la visiteuse n'a pas demandé moins de
// mouvement (`prefers-reduced-motion`) ni activé l'économiseur de données : sinon l'image fixe (première image de la vidéo) reste affichée.
// Décoratif : caché des lecteurs d'écran, sans commandes, ne reçoit pas le focus.

type Mode = 'pending' | 'play' | 'still';

export function HeroManagedVideo({ src, poster }: { src: string; poster: string | null }) {
  const [mode, setMode] = useState<Mode>('pending');

  useEffect(() => {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;
    setMode(reducedMotion || saveData ? 'still' : 'play');
  }, []);

  if (mode !== 'play') {
    // Avant la décision (rendu serveur compris) et pour le mouvement réduit : l'image fixe, sans rien télécharger de la vidéo.
    // eslint-disable-next-line @next/next/no-img-element
    return poster ? <img className="teaser-video" src={poster} alt="" aria-hidden="true" /> : null;
  }
  return <video className="teaser-video" src={src} poster={poster ?? undefined} autoPlay muted loop playsInline preload="metadata" aria-hidden="true" tabIndex={-1} />;
}
