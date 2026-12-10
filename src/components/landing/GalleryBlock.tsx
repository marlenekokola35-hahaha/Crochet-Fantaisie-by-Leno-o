import { EditorialSection } from '@/components/ui/EditorialSection';
import { HOME_GALLERY, HOME_GALLERY_BLOCK } from '@/content/home';

/** Galerie : seulement avec de VRAIES photos (`HOME_GALLERY`). Liste vide : le bloc est retiré, jamais d'image générique (CDC §17.2). */
export function GalleryBlock() {
  if (HOME_GALLERY.length === 0) return null;
  return (
    <EditorialSection
      id="galerie"
      title={HOME_GALLERY_BLOCK.title}
      tag={HOME_GALLERY_BLOCK.tag}
      tone="dark"
      wide={
        <ul className="gallery">
          {HOME_GALLERY.map((photo) => (
            <li key={photo.src}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photo.src} alt={photo.alt} loading="lazy" decoding="async" />
            </li>
          ))}
        </ul>
      }
    >
      <></>
    </EditorialSection>
  );
}
