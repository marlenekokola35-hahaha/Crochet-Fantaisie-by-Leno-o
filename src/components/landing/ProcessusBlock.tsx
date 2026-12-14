import Link from 'next/link';
import { SwashTitle } from '@/components/shop/SwashText';
import { HOME_PROCESS } from '@/content/home';
import { HOW_IT_WORKS_PATH } from '@/lib/constants/routes';
import { ProcessLinkLabel } from './ProcessLinkLabel';
import { ProcessVideo } from './ProcessVideo';

/**
 * Bloc « Processus » de l'accueil (14 déc. 2026 ; remplace « Comment ça marche ? » sur l'accueil, dont le détail reste sur /comment-ca-marche).
 * Ordinateur (≥ 48 rem) : à gauche, épinglés sous l'en-tête, le titre puis la vidéo dessous ; à droite, le texte qui défile en deux temps
 * (l'accroche, puis le détail et le bouton secondaire). Téléphone : le titre, la vidéo, le texte et le bouton, l'un sous l'autre, sans épinglage.
 * L'ordre des éléments dans le HTML est celui du téléphone (lecteurs d'écran, sans CSS) ; `.proc__pin` regroupe titre et vidéo (process-cta.css).
 */
export function ProcessusBlock() {
  return (
    <section id="processus" className="ed proc" aria-labelledby="processus-title">
      <div className="ed__grid proc__grid">
        <div className="proc__pin">
          <header className="ed__head proc__head">
            <h2 id="processus-title" className="ed__title">
              <SwashTitle text={HOME_PROCESS.title} />
            </h2>
          </header>
          <div className="proc__media">
            <ProcessVideo />
          </div>
        </div>
        <div className="ed__body proc__body">
          <div className="proc__beat">
            <p className="proc__lead">{HOME_PROCESS.lead}</p>
          </div>
          <div className="proc__beat">
            <p>{HOME_PROCESS.text}</p>
            <Link className="btn-secondary btn-process" href={HOW_IT_WORKS_PATH} data-track="process_link">
              <ProcessLinkLabel />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
