import { SwashTitle } from '@/components/shop/SwashText';
import { HOME_OCCASIONS } from '@/content/home';
import { MomentsShowcase } from './MomentsShowcase';

/** « Un modèle, votre événement » : les cinq moments, présentés comme « Ce que vous allez aimer » (30 déc. 2026). Aucun filtre par occasion n'existe : ce ne sont pas des liens. */
export function OccasionsBlock() {
  return (
    <section id="moments" className="ed moments" aria-labelledby="moments-title">
      <div className="moments__pin">
        <div className="ed__head">
          <h2 id="moments-title" className="ed__title">
            <SwashTitle text={HOME_OCCASIONS.title} />
          </h2>
          <span className="ed__tag">{HOME_OCCASIONS.tag}</span>
          <p>{HOME_OCCASIONS.text}</p>
        </div>
        <MomentsShowcase items={HOME_OCCASIONS.items} details={HOME_OCCASIONS.details} images={HOME_OCCASIONS.images} />
      </div>
    </section>
  );
}
