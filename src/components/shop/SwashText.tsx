import { Fragment } from 'react';
import { autoSwash } from '@/lib/shop/swash';

export { autoSwash, plainSwash } from '@/lib/shop/swash';

/**
 * Titres de la maquette de référence : capitales en didone (Bodoni Moda), et une ou deux lettres en calligraphie (Pinyon Script).
 * Dans le texte, une lettre entre accolades (« Bou{a}ké ») est rendue en lettre calligraphiée ; le mot reste d'un seul tenant pour la
 * lecture et les lecteurs d'écran. `autoSwash` place ces accolades tout seul sur n'importe quel titre (toujours au même endroit).
 */
export function SwashText({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\{[^{}]\})/).map((part, index) =>
        /^\{[^{}]\}$/.test(part) ? (
          <span key={index} className="swash">
            {part.slice(1, -1)}
          </span>
        ) : (
          <Fragment key={index}>{part}</Fragment>
        ),
      )}
    </>
  );
}

/** Raccourci : un titre de section orné automatiquement. */
export function SwashTitle({ text }: { text: string }) {
  return <SwashText text={autoSwash(text)} />;
}
