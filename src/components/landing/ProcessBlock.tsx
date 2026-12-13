import { SwashTitle } from '@/components/shop/SwashText';
import Link from 'next/link';
import { EditorialSection } from '@/components/ui/EditorialSection';
import { PROCESS } from '@/content/process';
import { ProcessSlider } from './ProcessSlider';
import { RevealOnce } from './RevealOnce';

// Sans JavaScript : les étapes s'affichent l'une sous l'autre (même règle que « réduire les animations », dans v21.css).
const NO_SCRIPT_CSS = '.pr-steps{display:grid;gap:1.5rem;transform:none}.pr-step{opacity:1}.pr-controls{display:none}';

function ProcessContent({ customHref }: { customHref: string | null }) {
  return (
    <>
      <div className="pr-tracks">
        {PROCESS.tracks.map((track) => (
          <ProcessSlider key={track.id} track={track} />
        ))}
      </div>
      <noscript>
        <style>{NO_SCRIPT_CSS}</style>
      </noscript>

      <RevealOnce className="pr-custom">
        <span className="pr-card__index" aria-hidden="true">
          {PROCESS.custom.index}
        </span>
        <h3 className="pr-card__title"><SwashTitle text={PROCESS.custom.title} /></h3>
        <p className="pr-card__lead">{PROCESS.custom.lead}</p>
        <p className="pr-custom__text">{PROCESS.custom.text}</p>
        {customHref ? (
          <a className="pr-link" href={customHref} target="_blank" rel="noopener noreferrer" data-track="whatsapp_page">
            {PROCESS.custom.cta}
          </a>
        ) : (
          <Link className="pr-link" href="/sur-mesure">
            {PROCESS.custom.cta}
          </Link>
        )}
      </RevealOnce>

      <RevealOnce className="pr-closing">
        <p className="pr-closing__title"><SwashTitle text={PROCESS.closing.title} /></p>
        <p className="pr-closing__line">
          <strong>{PROCESS.closing.buy.label}</strong> {PROCESS.closing.buy.text}
        </p>
        <p className="pr-closing__line">
          <strong>{PROCESS.closing.rent.label}</strong> {PROCESS.closing.rent.text}
        </p>
      </RevealOnce>
    </>
  );
}

/**
 * « Comment ça marche ? » (texte de Leno'o, 12 déc. 2026) : le parcours d'achat d'une création, le parcours de location d'une robe (chacun en
 * diaporama, une étape toutes les 4 secondes : ProcessSlider), la création personnalisée, puis le message de clôture.
 *
 * Mise en page (13 déc. 2026) : la même que les autres sections de l'accueil (EditorialSection) : titre à gauche, même police et même taille que
 * les autres titres ; parcours à droite ; une seule colonne sur téléphone. `embedded` : sans titre ni colonne (la page /comment-ca-marche porte déjà
 * le sien) ; sur ordinateur, les deux parcours y sont côte à côte.
 */
export function ProcessBlock({ customHref = null, embedded = false }: { customHref?: string | null; embedded?: boolean }) {
  if (embedded) {
    return (
      <section id="etapes" className="pr pr--embedded">
        <ProcessContent customHref={customHref} />
      </section>
    );
  }
  return (
    <EditorialSection id="etapes" title={PROCESS.title} tag={PROCESS.tag} tone="dark">
      <div className="pr">
        <ProcessContent customHref={customHref} />
      </div>
    </EditorialSection>
  );
}
