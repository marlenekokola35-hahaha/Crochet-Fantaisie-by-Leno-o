import type { LegalSection } from '@/content/cookies';
import { rentalConditions } from '@/content/rental-conditions';
import type { SiteRules } from '@/content/site-rules';
import { hours, percent, deliveryFeeRange } from '@/content/site-rules';
import { customParcours } from '@/content/studio-pages';
import { PUBLIC_ROUTES } from '@/lib/constants/routes';

// CGU et CGV de Crochet Fantaisie by Leno'o (v1.16, Module 8 du Juriste AKATech : MODE JURIDIQUE, aucun argument marketing).
// ⚠️ VALIDATION JURIDIQUE RECOMMANDÉE : brouillon rédigé à partir de ce que le site fait RÉELLEMENT et des règles DÉJÀ décidées
// (`rental-conditions.ts`, `studio-pages.ts`, `site-rules.ts`) ; ce n'est pas un avis juridique. Les pages restent « provisoires »
// et non indexées tant que `TERMS_TEXTS_VALIDATED` est faux (`legal-status.ts`).
// Source unique : les conditions de location de /conditions-de-location sont reprises MOT POUR MOT dans les CGV (articles 4.x), et tous
// les nombres viennent des réglages : ces pages ne peuvent pas contredire la page « Comment ça marche », la FAQ ni le formulaire.
// Rien n'est inventé : identité légale, RCCM, régime de TVA, juridiction précise et droit de rétractation ne sont pas affirmés ici ;
// ils sont listés dans `docs/CONFORMITE-LEGALE.md` (§8) pour le juriste. Pas de crochet ni de « à compléter » dans les textes (RM-42).

export const TERMS_CGV_TITLE = 'Conditions générales de vente et de location';
export const TERMS_CGU_TITLE = 'Conditions générales d’utilisation';

export const termsCgvIntro = (storeName: string) =>
  `Les présentes conditions précisent les modalités de location des robes et de commande des créations proposées par ${storeName}. Elles doivent être lues avant toute demande de réservation ou toute commande.`;

export const termsCguIntro = (storeName: string) =>
  `Ces conditions encadrent l’accès et l’utilisation du site ${storeName}. En utilisant le site, vous acceptez les règles ci-dessous.`;

const DATA_AND_COOKIES = {
  link: { href: PUBLIC_ROUTES.privacy, label: 'Politique de confidentialité' },
} as const;

const GOVERNING_LAW: LegalSection = {
  id: 'droit',
  title: 'Droit applicable et litiges',
  paragraphs: [
    'Le droit ivoirien s’applique, y compris les actes uniformes de l’OHADA.',
    'En cas de difficulté, contactez d’abord Leno’o afin de rechercher une solution à l’amiable. À défaut d’accord, les juridictions compétentes de Côte d’Ivoire peuvent être saisies.',
  ],
};

export function termsCgvSections({ storeName, rules }: { storeName: string; rules: SiteRules }): LegalSection[] {
  const rental = rentalConditions(rules);
  const [onRequest, onOrder] = customParcours(rules);

  const sections: LegalSection[] = [
    {
      id: 'vendeur',
      title: '1. Le vendeur',
      paragraphs: [`Les robes sont louées et les créations sont vendues par ${storeName}. Ses coordonnées figurent ci-dessous et dans les mentions légales.`],
      showIdentity: true,
      link: { href: PUBLIC_ROUTES.legalNotice, label: 'Mentions légales' },
    },
    {
      id: 'objet',
      title: '2. Objet et acceptation',
      paragraphs: [
        'Les présentes conditions s’appliquent à toute location de robe et à toute commande de création proposées sur le site. Les conditions d’utilisation du site font l’objet d’un document distinct.',
        'La location de robes est proposée à Bouaké uniquement. Les créations à acheter sont remises ou expédiées ; Leno’o indique les modalités pour chaque commande.',
        'Pour une location, la case d’acceptation du formulaire de réservation (« J’ai lu les règles de location ci-dessus et je les accepte ») vaut acceptation des présentes conditions. La location est ensuite constatée par un contrat signé à la livraison.',
        'Pour une création à acheter, la commande se fait avec Leno’o sur WhatsApp ; les présentes conditions vous sont applicables.',
      ],
    },
    {
      id: 'prix',
      title: '3. Prix',
      paragraphs: [
        'Les prix sont indiqués en francs CFA (FCFA). Le prix de location pour 24 heures, la caution, les tailles et les occasions figurent sur la fiche de chaque robe. Lorsqu’un tarif n’est pas renseigné, la fiche indique « tarif à confirmer » : Leno’o vous le communique avant toute confirmation.',
        `La livraison à Bouaké est facturée selon le quartier (${deliveryFeeRange()}) ; Leno’o vous confirme le montant avant la livraison.`,
        'Le prix d’une création à acheter est communiqué par Leno’o pour chaque modèle.',
      ],
    },
    {
      id: 'confirmation',
      title: '4. Location : demande et confirmation',
      paragraphs: [
        'Après l’envoi de votre demande de réservation, une référence commençant par LOC- vous est communiquée dans le message de confirmation. Gardez-la : elle permet à Leno’o de retrouver votre dossier.',
        `Votre demande n’est pas une réservation confirmée : elle bloque la robe pendant ${hours(rules.holdHours)}. La réservation est confirmée par Leno’o à la réception de l’acompte de ${percent(rules.downPaymentPercent)} du prix de location.`,
        'Les articles 4.1 à 4.11 reprennent les conditions de location, identiques à celles de la page Conditions de location.',
      ],
      link: { href: '/conditions-de-location', label: 'Conditions de location' },
    },
  ];

  rental.forEach((section, index) => {
    sections.push({ id: `location-${index + 1}`, title: `4.${index + 1} ${section.title}`, paragraphs: section.paragraphs });
  });

  const next = 5;
  if (onRequest) sections.push({ id: 'sur-mesure-location', title: `${next}. ${onRequest.title}`, paragraphs: [onRequest.lead], items: onRequest.points });
  if (onOrder) sections.push({ id: 'creation-achat', title: `${next + 1}. ${onOrder.title}`, paragraphs: [onOrder.lead], items: onOrder.points });

  sections.push(
    {
      id: 'reclamations',
      title: `${next + 2}. Réclamations et service client`,
      paragraphs: ['Pour toute réclamation ou question sur une location ou une commande, écrivez à Leno’o en indiquant votre référence de réservation. Leno’o répond dans les meilleurs délais.'],
      showContact: true,
    },
    {
      id: 'responsabilite',
      title: `${next + 3}. Responsabilité`,
      paragraphs: ['Leno’o est responsable de la bonne exécution du contrat conclu avec vous, y compris lorsque des prestataires interviennent pour son compte, sauf en cas de faute de votre part ou de force majeure.'],
    },
    {
      id: 'donnees',
      title: `${next + 4}. Données personnelles`,
      paragraphs: ['Les informations que vous transmettez pour une location ou une commande sont traitées comme l’explique la politique de confidentialité.'],
      link: DATA_AND_COOKIES.link,
    },
    {
      id: 'modification',
      title: `${next + 5}. Modification des conditions`,
      paragraphs: ['Les conditions applicables sont celles en vigueur au moment de votre demande de réservation ou de votre commande. La date de dernière mise à jour figure en haut de cette page.'],
    },
    { ...GOVERNING_LAW, title: `${next + 6}. ${GOVERNING_LAW.title}` },
  );
  return sections;
}

export function termsCguSections({ storeName, rules }: { storeName: string; rules: SiteRules }): LegalSection[] {
  return [
    {
      id: 'objet',
      title: '1. Objet',
      paragraphs: [
        `Le site ${storeName} présente les robes et les créations de Leno’o et permet d’envoyer une demande de réservation ou de la contacter.`,
        'Les règles de location et de vente figurent dans les conditions générales de vente et de location.',
      ],
      link: { href: PUBLIC_ROUTES.cgv, label: TERMS_CGV_TITLE },
    },
    {
      id: 'acces',
      title: '2. Accès au site',
      paragraphs: [
        'Le site est accessible gratuitement ; les frais de connexion restent à votre charge. Aucun compte n’est nécessaire pour consulter le site ou envoyer une demande.',
        'Le site peut être interrompu pour maintenance ou en cas d’incident.',
      ],
    },
    {
      id: 'demande',
      title: '3. Demande de réservation',
      paragraphs: [
        'La demande de réservation vous demande votre nom complet, votre numéro de téléphone ou WhatsApp, votre commune et votre quartier, et une adresse de livraison précise. Vous vous engagez à fournir des informations exactes et complètes.',
        `Envoyer une demande ne confirme pas la réservation : la robe est bloquée pendant ${hours(rules.holdHours)}, le temps que Leno’o confirme. Le calendrier de disponibilité d’une robe reste indicatif jusqu’à cette confirmation.`,
      ],
    },
    {
      id: 'utilisation',
      title: '4. Règles d’utilisation',
      paragraphs: ['Vous vous engagez à utiliser le site de manière loyale. Il est interdit :'],
      items: [
        'de transmettre de fausses informations, ou celles d’une autre personne sans son accord ;',
        'de chercher à accéder aux parties non publiques du site ;',
        'de perturber son fonctionnement, notamment par des envois automatisés ou répétés.',
      ],
    },
    {
      id: 'abus',
      title: '5. Prévention des abus',
      paragraphs: ['Pour prévenir les abus, le site limite le nombre de demandes envoyées depuis un même appareil ou un même numéro de téléphone.'],
    },
    {
      id: 'propriete',
      title: '6. Propriété intellectuelle',
      paragraphs: [
        'Les photographies, vidéos, textes, modèles et créations présentés sur le site sont des œuvres protégées. Leur reproduction, leur représentation ou leur réutilisation, en tout ou en partie, nécessitent l’accord préalable écrit de leurs titulaires.',
      ],
    },
    {
      id: 'externes',
      title: '7. Services externes',
      paragraphs: ['Le site renvoie vers WhatsApp pour échanger avec Leno’o. Ce service est fourni par un tiers, selon ses propres conditions.'],
    },
    {
      id: 'responsabilite',
      title: '8. Responsabilité',
      paragraphs: [
        'Leno’o s’efforce de présenter des informations exactes sur le site. Vous êtes responsable de l’exactitude des informations que vous transmettez et de l’usage que vous faites du site.',
      ],
    },
    {
      id: 'donnees',
      title: '9. Données personnelles et cookies',
      paragraphs: ['Le traitement de vos informations et l’usage des cookies sont décrits dans la politique de confidentialité et sur la page de gestion des cookies.'],
      link: DATA_AND_COOKIES.link,
    },
    {
      id: 'modification',
      title: '10. Modification des conditions',
      paragraphs: [
        'Les présentes conditions peuvent être modifiées. La version applicable est celle publiée sur le site au moment de votre visite ; la date de dernière mise à jour figure en haut de cette page.',
        'En cas de modification substantielle, les personnes concernées peuvent être informées par les moyens appropriés, par exemple WhatsApp ou e-mail.',
      ],
    },
    { ...GOVERNING_LAW, title: `11. ${GOVERNING_LAW.title}` },
    {
      id: 'contact',
      title: '12. Contact',
      paragraphs: ['Pour toute question sur ces conditions :'],
      showContact: true,
    },
  ];
}
