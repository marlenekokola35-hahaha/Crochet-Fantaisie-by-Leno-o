// Textes de la feuille « Écrire à Leno'o » (vouvoiement). Les libellés des champs, l'aide, les erreurs de saisie et la case de
// consentement sont ceux du formulaire de l'accueil (HOME_CONTACT) : une seule source, le même langage partout.
import { HOME_CONTACT } from '@/content/home';

export const WRITE_SHEET = {
  title: 'Écrire à Leno’o',
  intro: 'Laissez-nous vos coordonnées : Leno’o vous répond. Votre message s’ouvre ensuite sur WhatsApp, déjà écrit.',
  close: 'Fermer',
  nameLabel: HOME_CONTACT.nameLabel,
  namePlaceholder: HOME_CONTACT.namePlaceholder,
  contactLabel: HOME_CONTACT.contactLabel,
  contactPlaceholder: HOME_CONTACT.contactPlaceholder,
  contactHelp: HOME_CONTACT.contactHelp,
  messageLabel: HOME_CONTACT.messageLabel,
  consent: HOME_CONTACT.consent,
  submit: 'Envoyer et ouvrir WhatsApp',
  sending: 'Envoi…',
  direct: 'Passer directement sur WhatsApp',
  doneTitle: 'C’est enregistré.',
  doneText: 'Leno’o a reçu votre message. WhatsApp s’ouvre avec votre message déjà écrit ; s’il ne s’ouvre pas, touchez le bouton ci-dessous.',
  doneAction: 'Continuer sur WhatsApp',
  /** Échec d'enregistrement (réseau, limite atteinte, service coupé) : on ne bloque jamais l'accès à WhatsApp. */
  failed: 'Votre message n’a pas pu être enregistré, mais vous pouvez écrire à Leno’o directement.',
  failedAction: 'Ouvrir WhatsApp quand même',
  /** Message de départ quand le bouton touché n'en porte pas. */
  defaultMessage: 'Bonjour Leno’o, j’aimerais avoir des informations.',
  /** Même début, avec la robe regardée. */
  dressMessage: (title: string) => `Bonjour Leno’o, j’aimerais avoir des informations sur la robe « ${title} ».`,
} as const;
