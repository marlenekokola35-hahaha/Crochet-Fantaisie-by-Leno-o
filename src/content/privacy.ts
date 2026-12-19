import { ANALYTICS_DETAIL_RETENTION_DAYS, CUSTOMER_RETENTION_DAYS, NEWSLETTER_UNCONFIRMED_RETENTION_DAYS, RATE_LIMIT_FINGERPRINT_MAX_DAYS } from '@/lib/constants/retention';
import { FEEDBACK_RETENTION } from '@/lib/constants/feedback';
import { MESSAGE_RETENTION } from '@/lib/constants/messages';
import { DATA_AUTHORITY } from '@/content/legal-details';
import { PUBLIC_ROUTES } from '@/lib/constants/routes';
import { COOKIES_TITLE, type LegalSection } from '@/content/cookies';

// Politique de confidentialité (cahier P-09, P-44). 🟡 TEXTE PROPOSÉ, rédigé à partir de ce que le site fait réellement
// (formulaire de commande, prestataires, durées) : à valider par la cliente et par un professionnel — ceci n'est pas
// un avis juridique (cahier §14.2). Les durées viennent de `retention.ts` : texte et comportement ne peuvent pas diverger.

export const PRIVACY_TITLE = 'Politique de confidentialité';

export function privacyIntro(storeName: string): string {
  return `${storeName} (« la boutique ») explique ici quelles données elle collecte quand vous visitez le site, réservez une robe ou passez commande, pourquoi, avec qui elles sont partagées, combien de temps elles sont gardées et comment exercer vos droits.`;
}

export function privacySections(options: { homeAnalytics: boolean }): LegalSection[] {
  const { homeAnalytics } = options;

  return [
    {
      id: 'responsable',
      title: 'Qui est responsable de vos données ?',
      paragraphs: ['Kokola Marlène Emmanuella, dite Leno’o, à Bouaké, est responsable des données collectées sur ce site. Pour la joindre, voir « Vos droits » plus bas.'],
    },
    {
      id: 'donnees',
      title: 'Quelles données sont collectées ?',
      paragraphs: [],
      items: [
        'Quand vous réservez une robe : nom et prénom, numéro de téléphone, commune, quartier, adresse précise, position GPS (facultative, seulement si vous touchez le bouton), robe et dates choisies.',
        'À la remise de la robe : votre pièce d’identité est vérifiée en main propre (seul son type est noté, sans copie ni numéro) et vous signez un contrat. L’état de la robe peut être photographié.',
        'Quand vous commandez une création : vos coordonnées, l’adresse de livraison, votre message éventuel et le contenu de la commande.',
        'Quand vous nous écrivez par le formulaire de contact : votre nom, votre numéro WhatsApp ou votre adresse email et votre message. Ce message est enregistré dans l’espace de gestion de la boutique, et la boutique en est prévenue par e-mail.',
        'Quand vous donnez votre avis : vos notes et votre message ; votre référence de réservation, si vous la saisissez ; votre adresse e-mail ou votre numéro, seulement si vous demandez une réponse ; votre prénom, seulement si vous acceptez l’affichage de votre message sur le site.',
        'Si vous vous inscrivez à la newsletter : votre adresse e-mail, la date de votre accord et la phrase que vous avez acceptée.',
        'La boutique enregistre aussi le suivi : statuts, paiements (montants et dates) et notes. Le site ne collecte aucun numéro de carte bancaire.',
        `Quand vous visitez le site : des données techniques (adresse IP, date, page demandée) sont traitées par l’hébergeur pour afficher le site et le protéger. Pour limiter les abus, le site garde une empreinte de votre adresse IP et de votre téléphone (et non les valeurs elles-mêmes), supprimée automatiquement au plus tard ${RATE_LIMIT_FINGERPRINT_MAX_DAYS} jours après.`,
        'Si vous l’acceptez : des statistiques de visite (zone approximative, appareil, provenance, pages vues), sans lien avec votre identité.',
      ],
    },
    {
      id: 'finalites',
      title: 'Pourquoi ces données ?',
      paragraphs: [],
      items: [
        'Enregistrer, confirmer et livrer votre réservation ou votre commande.',
        'Vous contacter (appel, WhatsApp ou email) à son sujet.',
        'Établir le contrat et le reçu, suivre les paiements, la caution et le retour de la robe.',
        'Protéger le site contre les abus.',
        'Mesurer l’audience du site, uniquement si vous l’acceptez.',
        'Vous envoyer la newsletter (nouvelles créations, promotions), uniquement si vous vous y êtes inscrit et avez confirmé votre adresse.',
      ],
    },
    {
      id: 'fondement',
      title: 'Sur quel fondement ?',
      paragraphs: [
        'Traiter votre commande, vous contacter et vous livrer est nécessaire pour répondre à votre demande. Protéger le site contre les abus répond à un besoin de sécurité de la boutique.',
        'La newsletter repose uniquement sur votre accord : vous cochez une case, puis vous confirmez votre adresse en cliquant sur le lien reçu par e-mail. Sans ce clic, rien ne vous est envoyé. Vous pouvez vous désabonner à tout moment, en un clic, depuis le lien présent dans chaque e-mail.',
        'La mesure d’audience repose uniquement sur votre accord : vous pouvez le donner ou le refuser sans conséquence sur votre commande, et le retirer à tout moment.',
      ],
    },
    {
      id: 'destinataires',
      title: 'Qui reçoit vos données ?',
      paragraphs: [],
      items: [
        'Leno’o et les personnes qu’elle autorise à gérer les réservations et les commandes.',
        'Le livreur, y compris un livreur partenaire : votre nom, votre téléphone et votre adresse, pour vous livrer.',
        'Vercel : hébergement du site et, si vous l’acceptez, mesure d’audience.',
        'Neon : base de données.',
        'Resend : envoi des emails (confirmation de réservation ou de commande si vous avez indiqué votre adresse email, alertes à la boutique, message de confirmation et newsletter si vous vous y êtes inscrit).',
        'Cloudinary : diffusion des photos et des vidéos du site (votre navigateur les télécharge depuis ses serveurs).',
        'YouTube (Google), TikTok et Instagram (Meta) : seulement si vous appuyez sur « Lire la vidéo » d’une de leurs vidéos affichées sur le site ; votre navigateur charge alors leur lecteur, selon leurs propres conditions.',
        'SasPay, si vous payez en ligne, et le service de paiement que vous utilisez (Wave, Orange Money, MTN, Moov), selon leurs propres conditions.',
        'WhatsApp, si vous nous écrivez par ce service, selon ses propres conditions.',
        'La boutique ne vend pas vos données et ne les transmet pas à des sociétés de publicité.',
      ],
    },
    {
      id: 'transferts',
      title: 'Vos données quittent-elles la Côte d’Ivoire ?',
      paragraphs: [
        'Oui, en partie : Vercel, Neon et Cloudinary peuvent traiter vos données dans d’autres pays, notamment aux États-Unis ou en Europe. Chacun publie ses engagements de protection des données (accords de traitement des données, clauses contractuelles types). Resend et WhatsApp appliquent leurs propres conditions.',
      ],
    },
    {
      id: 'durees',
      title: 'Combien de temps ?',
      paragraphs: [
        `Vos données de réservation et de commande (nom, téléphone, email, adresse, position GPS) sont conservées ${CUSTOMER_RETENTION_DAYS} jours après votre dernière réservation ou commande, puis anonymisées : votre nom, votre téléphone, votre email et votre adresse sont effacés. Les montants, les dates et les articles des commandes sont gardés par la boutique, sans rien qui permette de vous identifier.`,
        'Les emails envoyés à votre attention sont effacés en même temps.',
        `Messages écrits par le formulaire de contact : votre nom, votre téléphone et votre email sont effacés ${MESSAGE_RETENTION.afterDoneDays} jours après le traitement du message et, au plus tard, ${MESSAGE_RETENTION.maxMonths} mois après sa réception. Le texte du message est gardé ensuite, sans rien qui permette de vous identifier.`,
        `Avis : vos coordonnées sont effacées ${FEEDBACK_RETENTION.afterTreatedDays} jours après le traitement de votre avis et, au plus tard, ${FEEDBACK_RETENTION.maxMonths} mois après sa réception ; vos notes et votre message restent ensuite, sans rien qui permette de vous identifier. Un message affiché sur le site, avec votre prénom, peut être retiré sur simple demande.`,
        `Newsletter : une inscription que vous ne confirmez pas par le lien reçu par e-mail est effacée au bout de ${NEWSLETTER_UNCONFIRMED_RETENTION_DAYS} jours. Si vous vous désabonnez, votre adresse est gardée, marquée comme désabonnée, uniquement pour ne plus jamais vous écrire ; vous pouvez demander son effacement complet.`,
        'La mesure d’audience a ses propres durées, indiquées sur la page « ' + COOKIES_TITLE + ' ».',
        ...(homeAnalytics ? [`Le détail des visites mesurées par la boutique est supprimé au bout de ${ANALYTICS_DETAIL_RETENTION_DAYS} jours.`] : []),
      ],
      link: { href: PUBLIC_ROUTES.cookies, label: COOKIES_TITLE },
    },
    {
      id: 'securite',
      title: 'Comment vos données sont-elles protégées ?',
      paragraphs: [],
      items: [
        'Le site est servi par une connexion chiffrée (HTTPS).',
        'Le suivi des commandes est réservé aux personnes autorisées par la boutique, protégé par un mot de passe.',
        'La boutique ne garde qu’une empreinte, et non les valeurs elles-mêmes, de votre adresse IP et de votre téléphone pour limiter les abus.',
      ],
    },
    {
      id: 'droits',
      title: 'Vos droits',
      paragraphs: [
        'Vous pouvez demander à accéder à vos données, à les faire corriger ou à les faire supprimer. Si vous demandez la suppression, votre nom, votre téléphone, votre email et votre adresse sont effacés ; la commande reste dans les comptes de la boutique, sans rien qui permette de vous identifier. Une commande encore en cours (ni livrée ni annulée) doit d’abord être terminée.',
        'Vous pouvez vous désabonner de la newsletter à tout moment, en un clic, avec le lien présent dans chaque e-mail (ou avec le bouton « Se désabonner » de votre messagerie).',
        'Vous pouvez aussi retirer votre accord à la mesure d’audience à tout moment, sur la page « ' + COOKIES_TITLE + ' ».',
        'La boutique vous répond dans les meilleurs délais.',
        `Si vous estimez que vos droits ne sont pas respectés, vous pouvez vous adresser à l’ARTCI, l’autorité ivoirienne de protection des données personnelles, à l’adresse ${DATA_AUTHORITY.email}.`,
      ],
      showContact: true,
    },
    {
      id: 'mises-a-jour',
      title: 'Mises à jour de cette page',
      paragraphs: ['Cette page peut évoluer, par exemple si la boutique change de prestataire. La date de la dernière mise à jour est indiquée en haut de la page.'],
    },
  ];
}
