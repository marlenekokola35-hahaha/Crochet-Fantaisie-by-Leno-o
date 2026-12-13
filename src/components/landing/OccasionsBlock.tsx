import { EditorialSection } from '@/components/ui/EditorialSection';
import { HOME_OCCASIONS } from '@/content/home';
import { MomentsList } from './MomentsList';

/**
 * « Un modèle, votre événement » : les cinq moments (Mariage, Anniversaire, Cérémonie, Soirée, Shooting), en grand, avec une image au survol sur ordinateur (liste à image révélée) et une vignette par ligne
 * sur téléphone. Aucun filtre par occasion n'existe sur la collection : les mots ne sont pas des liens.
 */
export function OccasionsBlock() {
  return (
    <EditorialSection id="moments" title={HOME_OCCASIONS.title} tag={HOME_OCCASIONS.tag} tone="dark">
      <p>{HOME_OCCASIONS.text}</p>
      <MomentsList items={HOME_OCCASIONS.items} images={HOME_OCCASIONS.images} />
    </EditorialSection>
  );
}
