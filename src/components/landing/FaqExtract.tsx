import Link from 'next/link';
import { EditorialSection } from '@/components/ui/EditorialSection';
import { HOME_FAQ } from '@/content/home';
import { rentalFaqItems } from '@/content/rental-faq';
import type { SiteRules } from '@/content/site-rules';

/** Extrait de la FAQ (cinq questions, sans JavaScript : éléments natifs `<details>`). Les réponses sont celles de /faq, réglages compris. */
export function FaqExtract({ rules }: { rules: SiteRules }) {
  const all = rentalFaqItems(rules);
  const items = HOME_FAQ.ids.map((id) => all.find((item) => item.id === id)).filter((item): item is NonNullable<typeof item> => Boolean(item));
  if (items.length === 0) return null;
  return (
    <EditorialSection id="faq" title={HOME_FAQ.title} tag={HOME_FAQ.tag} tone="light">
      <div className="faq-x">
        {items.map((item) => (
          <details key={item.id} {...{ name: 'faq-accueil' }}>
            <summary>{item.question}</summary>
            <p>{item.answer}</p>
          </details>
        ))}
      </div>
      <Link className="btn-secondary" href="/faq">
        {HOME_FAQ.cta}
      </Link>
    </EditorialSection>
  );
}
