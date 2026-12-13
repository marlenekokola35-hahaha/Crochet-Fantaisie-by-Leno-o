import { percent, type SiteRules } from './site-rules';

// Contenus des pages Photographes, Sur mesure et Contact (CDC §17.6, §17.7, §17.9). Aucun tarif n'est écrit : les montants des formules
// photographe, le prix des créations et le délai de confection d'une création à acheter ne sont pas fournis (CDC §14.1-5, §14.1-20, §20.1).

export interface Block {
  title: string;
  text: string;
}

export const PHOTOGRAPHERS = {
  title: 'Espace photographes',
  /** Texte de Leno'o, 13 déc. 2026 : accroche sous le titre, puis un paragraphe d'introduction. */
  intro: 'Donnez une nouvelle dimension à vos shootings avec les créations de Crochet Fantaisie.',
  lead: 'Mariage, portrait, éditorial ou campagne de marque : découvrez des pièces crochetées qui apportent caractère et originalité à vos projets photographiques.',
  blocks: [
    { title: 'À l’heure ou à la demi-journée', text: 'Adaptez la location à votre séance photo, avec des formules pensées selon la durée de votre shooting.' },
    { title: 'Plusieurs robes', text: 'Composez votre sélection et demandez plusieurs créations pour un même shooting.' },
    { title: 'Tarifs et modalités', text: 'Chaque projet est différent. Les tarifs, la durée de location, le retrait, le retour et la caution sont définis avec Leno’o selon vos besoins.' },
  ] satisfies Block[],
  cta: 'Demander une offre photographe sur WhatsApp',
  whatsappMessage: 'Bonjour Leno’o, je suis photographe et je souhaite louer des robes pour un shooting. Date : … Durée : … Robes qui m’intéressent : …',
} as const;

export interface CustomParcours {
  id: 'location' | 'achat';
  title: string;
  /** Un ou deux paragraphes sous le titre du parcours. */
  lead: string[];
  points: string[];
  cta: string;
  whatsappMessage: string;
}

/** Texte de Leno'o, 13 déc. 2026. L'avance (50 %) vient des réglages de la location (`creationAdvancePercent`), jamais écrite en dur. */
export const CUSTOM_ORDERS = {
  title: 'Création sur mesure',
  lead: 'Deux possibilités, deux parcours distincts : faites confectionner une robe pour la louer ou commandez une création qui vous appartiendra.',
} as const;

export function customParcours(rules: SiteRules): CustomParcours[] {
  return [
    {
      id: 'location',
      title: 'Une robe sur mesure pour la louer',
      lead: [
        'Une création pensée pour votre événement, confectionnée à vos mesures.',
        'Choisissez votre modèle, transmettez vos mensurations et laissez Leno’o donner vie à une robe crochetée spécialement pour vous.',
      ],
      points: [
        'Délai de confection estimé à environ un mois. Anticipez votre demande pour profiter sereinement de votre tenue.',
        'La robe est créée pour votre événement, puis restituée après utilisation.',
        'Après cette première location, elle rejoint la collection et pourra être proposée à d’autres clientes.',
      ],
      cta: 'Parler d’une robe sur mesure à louer',
      whatsappMessage: 'Bonjour Leno’o, je souhaite faire confectionner une robe sur mesure pour la LOCATION. Modèle : … Date de mon événement : … Mes mesures : …',
    },
    {
      id: 'achat',
      title: 'Une création à acheter',
      lead: [
        'Une pièce unique, imaginée pour vous et destinée à vous accompagner.',
        'Choisissez votre création et commandez une tenue confectionnée avec soin par Leno’o, selon vos envies.',
      ],
      points: [
        `Versez une avance de ${percent(rules.creationAdvancePercent)} pour confirmer votre commande.`,
        'Leno’o confectionne votre tenue et vous partage une vidéo de la création terminée.',
        'Réglez le solde avant la livraison ou l’expédition.',
        'Chaque création possède son propre tarif, communiqué directement par Leno’o.',
      ],
      cta: 'Commander une création sur WhatsApp',
      whatsappMessage: 'Bonjour Leno’o, je souhaite COMMANDER (acheter) une création sur mesure. Modèle : … Mes mesures : … Ville de livraison : …',
    },
  ];
}

export const CONTACT = {
  intro: 'La manière la plus simple de joindre Leno’o est WhatsApp. Elle vous répond pour confirmer une demande, préparer une robe sur mesure ou répondre à une question.',
  whatsappMessage: 'Bonjour Leno’o, j’ai une question sur Crochet Fantaisie.',
  zone: 'La location de robes est proposée à Bouaké uniquement, avec livraison chez vous. Pour l’achat d’une création, demandez à Leno’o les possibilités d’expédition.',
  privacy: 'Crochet Fantaisie ne reçoit pas de public sur place : il n’y a ni boutique ni adresse de passage.',
} as const;
