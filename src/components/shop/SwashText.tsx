import { Fragment } from 'react';

/**
 * Titre de la maquette de référence : capitales en didone, et quelques lettres en calligraphie (police script). Dans le texte, une lettre
 * entre accolades (« Bou{a}ké ») est rendue en lettre calligraphiée ; le mot reste d'un seul tenant pour la lecture et les lecteurs d'écran.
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

/** Le même texte sans accolades (titres de page, métadonnées). */
export const plainSwash = (text: string): string => text.replace(/\{([^{}])\}/g, '$1');
