import { EditorialSection } from '@/components/ui/EditorialSection';
import { HOME_OCCASIONS } from '@/content/home';

/** « Un modèle, votre événement » : les six occasions, en grand, sans lien (aucun filtre par occasion n'existe sur la collection). */
export function OccasionsBlock() {
  return (
    <EditorialSection id="moments" title={HOME_OCCASIONS.title} tag={HOME_OCCASIONS.tag} tone="dark">
      <p>{HOME_OCCASIONS.text}</p>
      <ul className="occasions">
        {HOME_OCCASIONS.items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </EditorialSection>
  );
}
