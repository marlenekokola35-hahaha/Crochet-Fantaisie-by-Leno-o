// Messages des clientes à Leno'o (onglet « Messages » de l'admin). Les valeurs sont celles des enums Prisma
// `ContactMessageSource` et `ContactMessageStatus`.
export const MESSAGE_SOURCES = ['CONTACT_FORM', 'WHATSAPP_BUTTON', 'CART'] as const;
export type MessageSource = (typeof MESSAGE_SOURCES)[number];

export const MESSAGE_STATUSES = ['NEW', 'READ', 'DONE'] as const;
export type MessageStatus = (typeof MESSAGE_STATUSES)[number];

export const MESSAGE_SOURCE_LABELS: Record<MessageSource, string> = {
  CONTACT_FORM: 'Formulaire de contact',
  WHATSAPP_BUTTON: 'Bouton WhatsApp',
  CART: 'Panier',
};

export const MESSAGE_STATUS_LABELS: Record<MessageStatus, string> = {
  NEW: 'Nouveau',
  READ: 'Lu',
  DONE: 'Traité',
};

/** Conservation (à valider avec les textes légaux) : coordonnées effacées 90 jours après « Traité », et au plus 12 mois après réception. */
export const MESSAGE_RETENTION = { afterDoneDays: 90, maxMonths: 12 } as const;

export const MESSAGE_NOTE_MAX = 1000;

/**
 * Note posée sur un message reçu avec le champ anti-robots rempli. Un vrai message peut arriver ainsi (remplissage automatique du navigateur) : on le
 * GARDE, rangé en « Traité » (donc sans pastille ni alerte e-mail), et la fiche l'annonce. Rien n'est jamais perdu en silence.
 */
export const SUSPECT_MESSAGE_NOTE = 'Suspect : champ anti-robots rempli (aucune alerte envoyée).';
export const isSuspectNote = (note: string | null | undefined): boolean => note === SUSPECT_MESSAGE_NOTE;
/** Nombre de messages listés d'un coup dans l'admin. */
export const MESSAGE_LIST_LIMIT = 100;

/** Clé anti-doublon de l'alerte e-mail d'un message : `message:<id>`. */
export const messageDedupeKey = (messageId: string) => `message:${messageId}`;
export const messageIdFromDedupeKey = (dedupeKey: string): string | null => (dedupeKey.startsWith('message:') ? dedupeKey.slice('message:'.length) || null : null);

/** Pastille du menu : « 99+ » au-delà de 99. */
export const badgeLabel = (count: number): string => (count > 99 ? '99+' : String(count));

export const ADMIN_MESSAGES_PATH = '/admin/messages';
export const ADMIN_MESSAGES_API_PATH = '/api/v1/admin/messages';
export const adminMessagePath = (id: string) => `${ADMIN_MESSAGES_PATH}/${encodeURIComponent(id)}`;

/** Début du message de réponse préremplie sur WhatsApp, depuis la fiche d'un message. */
export const replyGreeting = (name: string): string => {
  const first = name.trim().split(/\s+/)[0] ?? '';
  return first ? `Bonjour ${first}, c’est Leno’o. Merci pour votre message.` : 'Bonjour, c’est Leno’o. Merci pour votre message.';
};

/** Filtres de la liste (adresse `?statut=`), en français. */
export const MESSAGE_FILTER_PARAMS = { nouveau: 'NEW', lu: 'READ', traite: 'DONE' } as const satisfies Record<string, MessageStatus>;
export type MessageFilterKey = keyof typeof MESSAGE_FILTER_PARAMS;
