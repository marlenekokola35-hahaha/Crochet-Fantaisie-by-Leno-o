import { cld } from '@/lib/cloudinary-static';
import Link from 'next/link';
import { SwashTitle } from '@/components/shop/SwashText';
import { PUBLIC_ROUTES } from '@/lib/constants/routes';

/**
 * Fondatrice : portrait à gauche, texte à droite. Ordinateur et tablette (≥ 48 rem) : la photo reste épinglée pendant que le texte défile
 * en trois temps (nom et accroche, parcours, phrase de clôture et bouton) ; une colonne sur téléphone, sans épinglage (home-intro.css).
 */
export function AboutTeaser() {
  return (
    <section id="home-about" className="founder" aria-labelledby="home-about-title">
      <img className="founder__photo" src={cld('/brand/lenoo-portrait.webp', { width: 960 })} alt="Portrait de Leno’o" width={720} height={1280} loading="lazy" />
      <div className="founder__text">
        <div className="founder__beat">
          <h2 id="home-about-title" className="founder__name"><SwashTitle text="Leno’o" /></h2>
          <p className="founder__role">Fondatrice &amp; Directrice créative</p>
          <p className="founder__lead">Chaque maille raconte une histoire.</p>
        </div>
        <div className="founder__beat">
          <p>
            Depuis 2022, Leno’o façonne seule un univers où le crochet devient une véritable expression de créativité. Du premier croquis aux
            dernières finitions, elle imagine et confectionne des pièces singulières, avec passion et minutie.
          </p>
        </div>
        <div className="founder__beat">
          <p><strong>Derrière chaque création, une vision. Derrière chaque maille, une histoire.</strong></p>
          <Link className="btn-secondary" href={PUBLIC_ROUTES.about} data-track="about_link">Découvrir son histoire</Link>
        </div>
      </div>
    </section>
  );
}
