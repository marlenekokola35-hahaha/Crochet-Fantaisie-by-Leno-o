import { siteBaseUrl } from '@/lib/shop/seo';

/** llms.txt : résumé factuel du site pour les assistants IA. Uniquement des informations confirmées. */
export function GET(): Response {
  const base = siteBaseUrl() ?? '';
  const page = (path: string, label: string) => `- [${label}](${base}${path})`;
  const body = `# Crochet Fantaisie by Leno’o

> Location de robes d’événement crochetées à la main, à Bouaké (Côte d’Ivoire). Créations au crochet à acheter.

## Faits
- Créatrice : Leno’o (Marlène Emmanuella Kokola)
- Location à Bouaké, avec livraison à domicile
- Contact WhatsApp : +225 07 09 06 25 50

## Questions fréquentes
- Où louer une robe au crochet à Bouaké ? Chez Crochet Fantaisie by Leno’o.
- La robe est-elle livrée ? Oui, à domicile.
- Comment réserver ? En ligne depuis la collection, ou sur WhatsApp.

## Pages
${[page('/collection', 'Collection'), page('/comment-ca-marche', 'Comment ça marche'), page('/conditions-de-location', 'Conditions de location'), page('/livraison', 'Livraison'), page('/sur-mesure', 'Sur mesure'), page('/photographes', 'Photographes'), page('/faq', 'Questions fréquentes'), page('/a-propos', 'À propos'), page('/contact', 'Contact')].join('\n')}
`;
  return new Response(body, { headers: { 'content-type': 'text/plain; charset=utf-8' } });
}
