import { SwashText } from '@/components/shop/SwashText';
import { plainSwash } from '@/lib/shop/swash';
import { splitLegalTitle } from '@/lib/shop/legal-title';

/**
 * Entête des pages légales et de la page Crédits : petite ligne en capitales (date de mise à jour…), très grand titre en
 * capitales avec un mot de liaison en italique, puis une introduction centrée. Styles : `src/styles/legal-consent.css`.
 * Le titre complet reste dans `aria-label` : les lecteurs d'écran l'annoncent d'un seul tenant.
 */
export function LegalHeader({ kicker, title, intro, notice }: { kicker?: string; title: string; intro?: string; notice?: string }) {
  return (
    <header className="legal-hero">
      {kicker && <p className="legal-hero__kicker">{kicker}</p>}
      <h1 className="legal-hero__title" aria-label={plainSwash(title)}>
        {splitLegalTitle(title).map((part, index) =>
          part.accent ? (
            <span key={index} className="legal-hero__accent">
              {part.text}
            </span>
          ) : (
            <SwashText key={index} text={part.text} />
          ),
        )}
      </h1>
      {notice && (
        <p className="legal-notice" role="note">
          {notice}
        </p>
      )}
      {intro && <p className="legal-hero__intro">{intro}</p>}
    </header>
  );
}
