import { FEEDBACK_OPEN_ATTRIBUTE } from '@/lib/constants/feedback';

/** Évènement qui ouvre la fenêtre d'avis depuis n'importe quel composant : `detail.reference` préremplit la référence de réservation. */
export const OPEN_FEEDBACK_EVENT = 'cf-open-feedback';

export function openFeedback(reference?: string): void {
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(OPEN_FEEDBACK_EVENT, { detail: { reference } }));
}

/** Attribut optionnel d'un lien d'ouverture : la référence à préremplir. */
export const FEEDBACK_REFERENCE_ATTRIBUTE = 'data-feedback-reference';
export { FEEDBACK_OPEN_ATTRIBUTE };
