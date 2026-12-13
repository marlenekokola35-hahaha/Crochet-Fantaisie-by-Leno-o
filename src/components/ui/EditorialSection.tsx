import type { ReactNode } from 'react';
import { SwashTitle } from '@/components/shop/SwashText';

interface EditorialSectionProps {
  id?: string;
  /** Un ou deux mots, pas plus (grande taille, petite marge à gauche). */
  title: string;
  /** Petite étiquette sous le titre, facultative (ex. « (Atelier) »). */
  tag?: string;
  tone?: 'dark' | 'light';
  /** `h1` pour le titre principal d'une page (un seul par page) ; `h2` par défaut. */
  as?: 'h1' | 'h2';
  /** Grande marge (colonne de droite). */
  children: ReactNode;
  /** Contenu pleine largeur sous les deux colonnes (curseur, galerie) : trop large pour la colonne de droite sur téléphone. */
  wide?: ReactNode;
  /** Titre en haut, contenu dessous (pas de colonne épinglée). */
  stacked?: boolean;
  /** Étiquette lue par les lecteurs d'écran si la section n'a pas de titre visible propre. */
  labelledBy?: string;
}

/** Une section en deux colonnes : titre à gauche, texte à droite. Le titre est un `h2` (ou `h1`) ; `children` va dans la grande marge. */
export function EditorialSection({ id, title, tag, tone = 'dark', as: Heading = 'h2', children, wide, labelledBy, stacked = false }: EditorialSectionProps) {
  const headingId = labelledBy ?? (id ? `${id}-title` : undefined);
  return (
    <section id={id} className={`ed ${tone === 'light' ? 'ed--light' : ''}${stacked ? ' ed--stacked' : ''}`} aria-labelledby={headingId}>
      <div className="ed__grid">
        <header className="ed__head">
          <Heading id={headingId} className="ed__title">
            <SwashTitle text={title} />
          </Heading>
          {tag ? <span className="ed__tag">{tag}</span> : null}
        </header>
        <div className="ed__body">{children}</div>
        {wide ? <div className="ed__wide">{wide}</div> : null}
      </div>
    </section>
  );
}
