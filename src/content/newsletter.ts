// Textes de la newsletter du site public (lot F). Le site s'adresse aux clientes en « vous ».

export const NEWSLETTER_CONTENT = {
  title: 'Newsletter',
  lead: 'Nos nouvelles créations et nos promotions, par e-mail.',
  emailLabel: 'Votre adresse e-mail',
  emailPlaceholder: 'prenom@exemple.com',
  submit: 'Je m’inscris',
  submitting: 'Envoi…',
  /** Même réponse que l'adresse soit nouvelle, déjà inscrite ou désabonnée : le formulaire ne révèle jamais qui est inscrit. */
  success: 'Merci ! Un e-mail vous a été envoyé pour confirmer votre inscription. Cliquez sur le lien qu’il contient : sans cela, vous ne recevrez rien. Pensez à regarder dans vos courriers indésirables.',
  consentRequired: 'Cochez la case pour vous inscrire.',
  emailInvalid: 'Cette adresse e-mail n’a pas l’air valide.',
  unavailable: 'L’inscription est momentanément indisponible. Réessayez dans quelques minutes.',
  privacyLink: 'Comment vos données sont utilisées',
} as const;

export const NEWSLETTER_PAGES = {
  confirmed: { title: 'Inscription confirmée', text: 'Merci ! Votre adresse est confirmée : vous recevrez nos nouvelles créations et nos promotions. Un lien pour vous désabonner figure dans chaque e-mail.' },
  alreadyConfirmed: { title: 'Inscription déjà confirmée', text: 'Votre adresse est déjà confirmée. Rien d’autre à faire.' },
  invalid: { title: 'Lien non valable', text: 'Ce lien n’est plus valable ou a déjà servi. Si vous n’avez pas confirmé votre inscription, vous pouvez la refaire depuis le bas de n’importe quelle page du site.' },
  unsubscribeTitle: 'Se désabonner',
  unsubscribeText: 'Un seul clic suffit : vous ne recevrez plus nos e-mails.',
  unsubscribeButton: 'Me désabonner',
  unsubscribing: 'Désabonnement…',
  unsubscribed: { title: 'Désabonnement effectué', text: 'C’est fait : vous ne recevrez plus nos e-mails. Vous pouvez vous réinscrire quand vous le souhaitez depuis le bas du site.' },
  unsubscribeInvalid: { title: 'Lien non valable', text: 'Ce lien de désabonnement n’est pas reconnu. Utilisez celui du dernier e-mail reçu, ou écrivez-nous pour être retiré de la liste.' },
  unsubscribeFailed: 'Le désabonnement n’a pas pu être enregistré. Réessayez dans un instant.',
  backHome: 'Retour à l’accueil',
} as const;
