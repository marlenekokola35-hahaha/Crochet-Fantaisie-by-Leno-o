import { HeroVideo } from '@/components/landing/HeroVideo';
import { OPEN_HOME, TEASER } from '@/content/teaser';
import { HeroLogoDock } from './HeroLogoDock';
import { plainSwash } from './SwashText';

interface TeaserProps {
  contactEmail: string | null;
  /** Réservation ouverte : l'accueil mène à la collection. Fermée (valeur `0` de l'interrupteur) : message court, sans liste d'attente. */
  reservationOpen?: boolean;
}

/**
 * Héros de l'accueil (12 déc. 2026, version simple) : fond vert (ou photo plein écran quand elle sera fournie), le logo en grand au centre et,
 * dessous, l'accroche de la marque. Le logo est celui de l'en-tête : en défilant il monte, rétrécit et se fixe dans l'en-tête (voir
 * `HeroLogoDock`) ; ici on ne réserve que son emplacement. Le titre de la page reste dans le HTML, masqué à l'écran (lecteurs d'écran, référencement).
 * Dessous, le bloc d'introduction : texte court, puis les coordonnées (WhatsApp/assistance et e-mail) alignées à droite.
 * La classe `hero-bleed` fait passer la page sous l'en-tête.
 */
export function Teaser({ reservationOpen = false }: TeaserProps) {
  const content = reservationOpen ? OPEN_HOME : TEASER;
  return (
    <>
      <section className="teaser hero-bleed" aria-labelledby="teaser-title">
        <div className="teaser-photo has-video" aria-hidden="true">
          <HeroVideo />
        </div>
        <h1 id="teaser-title" className="visually-hidden">
          {plainSwash(content.heroTitle)}
        </h1>
        <div className="hero-logo-stage">
          <span className="hero-logo-slot" data-hero-logo-slot aria-hidden="true" />
          <p className="hero-logo-tagline">{content.tagline}</p>
        </div>
        <HeroLogoDock />
      </section>

    </>
  );
}
