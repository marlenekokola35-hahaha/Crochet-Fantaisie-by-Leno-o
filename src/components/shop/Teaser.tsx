import Link from 'next/link';
import { HeroManagedVideo } from '@/components/landing/HeroManagedVideo';
import { HeroVideo } from '@/components/landing/HeroVideo';
import { OPEN_HOME, TEASER } from '@/content/teaser';
import { COLLECTION_PATH } from '@/lib/constants/routes';
import type { PublicVideo } from '@/lib/video-view';
import { HeroLogoDock } from './HeroLogoDock';
import { plainSwash } from './SwashText';

interface TeaserProps {
  contactEmail: string | null;
  /** Réservation ouverte : l'accueil mène à la collection. Fermée (valeur `0` de l'interrupteur) : message court, sans liste d'attente. */
  reservationOpen?: boolean;
  /** Vidéo publiée depuis /admin/videos (« Fond du haut de l'accueil », lot D) : elle remplace le fond vidéo par défaut (WebM du site, v0.24). */
  heroVideo?: PublicVideo | null;
}

/**
 * Héros de l'accueil (12 déc. 2026, version simple) : fond vert (ou photo plein écran quand elle sera fournie), le logo en grand au centre et,
 * dessous, l'accroche de la marque. Le logo est celui de l'en-tête : en défilant il monte, rétrécit et se fixe dans l'en-tête (voir
 * `HeroLogoDock`) ; ici on ne réserve que son emplacement. Le titre de la page reste dans le HTML, masqué à l'écran (lecteurs d'écran, référencement).
 * Fond : la vidéo WebM du site (`HeroVideo`, v0.24) ou, si Leno'o en publie une dans /admin/videos, celle-là (`HeroManagedVideo`, lot D).
 * Le bloc d'introduction (texte, coordonnées) n'est plus ici : c'est `HomeIntro`, placé après la robe 3D (v0.24).
 * La classe `hero-bleed` fait passer la page sous l'en-tête. Réservation ouverte : bouton « Voir notre collection » sous l'accroche.
 */
export function Teaser({ reservationOpen = false, heroVideo = null }: TeaserProps) {
  const content = reservationOpen ? OPEN_HOME : TEASER;
  return (
    <>
      <section className="teaser hero-bleed" aria-labelledby="teaser-title">
        <div className="teaser-photo has-video" aria-hidden="true">
          {heroVideo?.src ? <HeroManagedVideo src={heroVideo.src} poster={heroVideo.poster} /> : <HeroVideo />}
        </div>
        <h1 id="teaser-title" className="visually-hidden">
          {plainSwash(content.heroTitle)}
        </h1>
        <div className="hero-logo-stage">
          <span className="hero-logo-slot" data-hero-logo-slot aria-hidden="true" />
          <p className="hero-logo-tagline">{content.tagline}</p>
          {/* Réservation ouverte : bouton vers la collection, sous l'accroche (12 déc. 2026). */}
          {reservationOpen && (
            <Link className="btn hero-collection" href={COLLECTION_PATH} data-track="hero_collection">
              {OPEN_HOME.collectionLabel}
            </Link>
          )}
        </div>
        <HeroLogoDock />
      </section>
    </>
  );
}
