// Messages du formulaire de contact repris par le serveur et le navigateur (une seule source, vouvoiement).
export const CONTACT_FORM_UNAVAILABLE_MESSAGE = 'Le formulaire n’est pas disponible pour le moment. Écrivez-nous sur WhatsApp ou réessayez dans quelques instants.';
export const CONTACT_RATE_LIMITED_MESSAGE = 'Trop de messages envoyés. Réessayez dans quelques minutes.';
/** Plafond journalier atteint (tous visiteurs) : on ne promet pas « quelques minutes », on renvoie vers WhatsApp. */
export const CONTACT_DAILY_LIMIT_MESSAGE = 'Le formulaire reçoit beaucoup de messages en ce moment. Écrivez-nous sur WhatsApp ou réessayez demain.';
