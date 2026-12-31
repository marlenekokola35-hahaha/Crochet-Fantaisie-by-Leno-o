import { SwashTitle } from '@/components/shop/SwashText';
import { ShootingRail } from './ShootingRail';
import Link from 'next/link';
import { EditorialSection } from '@/components/ui/EditorialSection';
import { HOME_CUSTOM, HOME_PHOTOGRAPHERS } from '@/content/home';
import { PHOTOGRAPHERS } from '@/content/studio-pages';

/** Aperçu de l'espace photographes (CDC §17.2, bloc 5) : textes de /photographes, rien de plus. */
export function PhotographersTeaser() {
  const images = ['/loader/modele-1.webp', '/loader/modele-2.webp', '/loader/modele-3.webp'];
  return (
    <section id="shooting" className="ed ed--light shooting" aria-labelledby="shooting-title">
      <div className="shooting__pin">
        <div className="ed__head shooting__head">
          <h2 id="shooting-title" className="ed__title">
            <SwashTitle text={HOME_PHOTOGRAPHERS.title} />
          </h2>
          <span className="ed__tag">{HOME_PHOTOGRAPHERS.tag}</span>
          <p>{PHOTOGRAPHERS.intro}</p>
          <Link className="btn-secondary" href="/photographes">
            {HOME_PHOTOGRAPHERS.cta}
          </Link>
        </div>
        <ShootingRail>
          {PHOTOGRAPHERS.blocks.map((block, i) => (
            <article key={block.title} className="rail__card">
              <img src={images[i % images.length]} alt="" loading="lazy" />
              <div className="rail__caption">
                <h3>{block.title}</h3>
                <p>{block.text}</p>
              </div>
            </article>
          ))}
          <article className="rail__card">
            <img src="/brand/cta-lenoo-portrait.webp" alt="" loading="lazy" />
            <div className="rail__caption">
              <p>{PHOTOGRAPHERS.lead}</p>
            </div>
          </article>
        </ShootingRail>
      </div>
    </section>
  );
}

/** Aperçu de la création sur mesure (CDC §17.2, bloc 6) : les deux parcours restent séparés sur /sur-mesure. */
export function CustomTeaser() {
  return (
    <EditorialSection id="sur-mesure-apercu" title={HOME_CUSTOM.title} tag={HOME_CUSTOM.tag} tone="dark">
      <p>{HOME_CUSTOM.text}</p>
      <Link className="btn-secondary" href="/sur-mesure">
        {HOME_CUSTOM.cta}
      </Link>
    </EditorialSection>
  );
}
