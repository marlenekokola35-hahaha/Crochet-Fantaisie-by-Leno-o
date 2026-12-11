import Link from 'next/link';
import { EditorialSection } from '@/components/ui/EditorialSection';
import { HOME_ABOUT } from '@/content/home';
import { PUBLIC_ROUTES } from '@/lib/constants/routes';

/** Passerelle de la scène vidéo vers la page dédiée /a-propos. */
export function AboutTeaser() {
  return (
    <EditorialSection id="home-about" title={HOME_ABOUT.title} tag={HOME_ABOUT.tag} tone="dark">
      {HOME_ABOUT.paragraphs.map((paragraph) => (
        <p key={paragraph}>{paragraph}</p>
      ))}
      <Link className="ed__link" href={PUBLIC_ROUTES.about} data-track="about_link">
        {HOME_ABOUT.cta}
      </Link>
    </EditorialSection>
  );
}
