// Textes du formulaire de contact (Resend). Le formulaire est conservé de la boutique d'origine et reste derrière CONTACT_FORM_ENABLED ;
// il n'est pas affiché sur le teaser (WhatsApp et e-mail suffisent). Les autres textes de la landing sont dans teaser.ts.
export const LANDING = {
  contact: {
    cta: 'Nous écrire sur WhatsApp',
    whatsappMessage: 'Bonjour {storeName}, j’aimerais obtenir un renseignement sur vos robes.',
    form: {
      title: 'Écrivez-nous un message',
      intro: 'Choisissez votre sujet : le formulaire s’adapte pour que votre message arrive complet à Leno’o.',
      topicLabel: 'Votre sujet',
      topics: {
        PRODUCT: 'Une question sur une robe',
        ORDER: 'Ma réservation',
        AVAILABILITY: 'Une disponibilité',
        OTHER: 'Autre chose',
      },
      nameLabel: 'Nom complet',
      namePlaceholder: 'Votre nom et prénom',
      contactLabel: 'Contact',
      contactHelp: 'Choisissez où recevoir notre réponse : sur WhatsApp ou par e-mail.',
      channelAria: 'Moyen de contact',
      replyWhatsapp: 'WhatsApp',
      replyEmail: 'E-mail',
      phoneHelp: 'Votre pays n’est pas dans la liste ? Tapez simplement son indicatif, il est accepté.',
      emailPlaceholder: 'Votre adresse e-mail',
      referenceLabel: 'Référence de réservation',
      referenceHelp: 'Elle commence par LOC-. Vous la trouvez dans votre message de confirmation.',
      referencePlaceholder: 'Ex. : LOC-7K3M9QXP',
      messageLabel: 'Votre message',
      messagePlaceholder: 'Dites-nous ce que vous cherchez : la robe, la date, la taille.',
      consent: 'J’accepte que mes informations servent à répondre à ma demande.',
      submit: 'Envoyer mon message',
      sending: 'Envoi de votre message…',
      success: 'Merci ! Votre message est bien envoyé. Leno’o vous répond bientôt.',
      error: 'Votre message n’a pas pu être envoyé. Vérifiez votre connexion et réessayez, ou écrivez-nous sur WhatsApp.',
      incomplete: 'Certains champs sont à compléter avant de continuer.',
    },
  },
} as const;
