// Interrupteurs de fonctionnalités. La commande en ligne s'active quand l'étape « commande » est livrée.
export const CHECKOUT_ENABLED = process.env.NEXT_PUBLIC_CHECKOUT_ENABLED === '1';

/**
 * Analytique maison (cahier §7.6) : ACTIVE par défaut, avec consentement. Seule la valeur `0` la coupe
 * (`NEXT_PUBLIC_HOME_ANALYTICS_ENABLED=0` : plus aucune collecte, bannière sans mention des statistiques, politique de cookies adaptée).
 * Comme les variables `NEXT_PUBLIC_*` sont figées au build, un changement demande de publier à nouveau.
 */
export const HOME_ANALYTICS_ENABLED = process.env.NEXT_PUBLIC_HOME_ANALYTICS_ENABLED !== '0';

/**
 * Feuille « Écrire à Leno'o » : les boutons WhatsApp du site ouvrent d'abord une petite feuille (nom, WhatsApp ou e-mail, message prérempli)
 * qui enregistre le message dans l'admin, prévient Leno'o par e-mail, puis ouvre WhatsApp. Actif par défaut ; `NEXT_PUBLIC_WRITE_SHEET_ENABLED=0`
 * la retire : tous les boutons redeviennent des liens WhatsApp directs, et la route est fermée.
 */
export const WRITE_SHEET_ENABLED = process.env.NEXT_PUBLIC_WRITE_SHEET_ENABLED !== '0';

/** Formulaire de contact (envoi par Resend). Actif par défaut ; `NEXT_PUBLIC_CONTACT_FORM_ENABLED=0` le masque et ferme la route. */
export const CONTACT_FORM_ENABLED = process.env.NEXT_PUBLIC_CONTACT_FORM_ENABLED !== '0';

/**
 * Réservation en ligne (collection, fiches robes, calendrier, demandes) : OUVERTE par défaut. Seule la valeur `0` la ferme : l'accueil
 * affiche un message court avec WhatsApp, la collection et les fiches disparaissent, les routes répondent 503. Il n'y a plus de teaser
 * ni de liste d'attente (décision du 6 déc. 2026) : cet interrupteur n'est qu'une vanne de fermeture.
 * Valeur figée au build : un changement demande de publier à nouveau.
 */
export const RESERVATION_ENABLED = process.env.NEXT_PUBLIC_RESERVATION_ENABLED !== '0';

/** Vente en ligne (panier, commandes) : code conservé pour la V2, fermé en V1 (CDC D-03). */
export const SALES_ENABLED = process.env.NEXT_PUBLIC_SALES_ENABLED === '1';
