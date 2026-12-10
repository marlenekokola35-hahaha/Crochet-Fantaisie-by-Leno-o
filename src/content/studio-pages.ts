import { creationBalancePercent, percent, type SiteRules } from './site-rules';

// Contenus des pages Photographes, Sur mesure et Contact (CDC §17.6, §17.7, §17.9). Aucun tarif n'est écrit : les montants des formules
// photographe, le prix des créations et le délai de confection d'une création à acheter ne sont pas fournis (CDC §14.1-5, §14.1-20, §20.1).

export interface Block {
  title: string;
  text: string;
}

export const PHOTOGRAPHERS = {
  intro: 'Une robe de Crochet Fantaisie pour votre prochain shooting : mariage, portrait, éditorial, campagne de marque. Leno’o propose une offre dédiée aux photographes.',
  blocks: [
    { title: 'À l’heure ou à la demi-journée', text: 'La location peut se faire à l’heure ou à la demi-journée, selon la durée de votre séance.' },
    { title: 'Plusieurs robes', text: 'Vous pouvez demander plusieurs robes pour une même séance.' },
    { title: 'Tarifs et modalités', text: 'Les tarifs, la durée incluse dans chaque formule, le retrait, le retour et la caution sont confirmés par Leno’o pour votre projet. Écrivez-lui sur WhatsApp en indiquant la date, la durée et les robes qui vous intéressent.' },
  ] satisfies Block[],
  cta: 'Demander une offre photographe sur WhatsApp',
  whatsappMessage: 'Bonjour Leno’o, je suis photographe et je souhaite louer des robes pour un shooting. Date : … Durée : … Robes qui m’intéressent : …',
} as const;

export interface CustomParcours {
  id: 'location' | 'achat';
  title: string;
  lead: string;
  points: string[];
  cta: string;
  whatsappMessage: string;
}

export function customParcours(rules: SiteRules): CustomParcours[] {
  return [
    {
      id: 'location',
      title: 'Une robe sur mesure pour la louer',
      lead: 'Vous choisissez un modèle et vous transmettez vos informations ; la robe est confectionnée à votre taille pour votre événement.',
      points: [
        'Délai de confection prévu : environ un mois. Prévoyez votre demande en conséquence.',
        'C’est une location : la robe est créée pour votre événement, puis rendue.',
        'Après cette première location, l’exemplaire rejoint la collection et peut être proposé à d’autres clientes.',
      ],
      cta: 'Parler d’une robe sur mesure à louer',
      whatsappMessage: 'Bonjour Leno’o, je souhaite faire confectionner une robe sur mesure pour la LOCATION. Modèle : … Date de mon événement : … Mes mesures : …',
    },
    {
      id: 'achat',
      title: 'Une création à acheter',
      lead: 'Ce n’est pas une location : la création est à vous. Il n’y a donc ni calendrier ni caution.',
      points: [
        `Vous choisissez votre création et versez une avance de ${percent(rules.creationAdvancePercent)} : la commande est validée dès sa réception.`,
        'Leno’o confectionne la tenue, puis vous envoie une vidéo de la création terminée.',
        `Vous réglez le solde (${percent(creationBalancePercent(rules))}) avant la livraison, puis la tenue vous est remise ou expédiée.`,
        'Le prix vous est communiqué par Leno’o pour chaque modèle. Il n’y a pas de boutique physique ni d’essayage libre chez Leno’o.',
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
