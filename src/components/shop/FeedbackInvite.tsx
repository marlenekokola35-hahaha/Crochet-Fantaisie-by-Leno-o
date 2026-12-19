import { FEEDBACK_TEXT as T } from '@/content/feedback';
import { FEEDBACK_ENABLED, FEEDBACK_OPEN_ATTRIBUTE } from '@/lib/constants/feedback';
import { FEEDBACK_REFERENCE_ATTRIBUTE } from '@/lib/shop/feedback-events';

/**
 * Invitation discrète sur la confirmation de réservation : ouvre la fenêtre d'avis avec la référence déjà remplie (avis « cliente vérifiée »).
 * Un vrai bouton : sans JavaScript il ne fait rien, mais la page reste complète (l'avis reste possible depuis le lien du pied de page).
 */
export function FeedbackInvite({ reference }: { reference: string }) {
  if (!FEEDBACK_ENABLED) return null;
  const attributes = { [FEEDBACK_OPEN_ATTRIBUTE]: '', [FEEDBACK_REFERENCE_ATTRIBUTE]: reference };
  return (
    <section className="order-feedback" aria-label={T.title}>
      <p>{T.reservationInvite}</p>
      <button type="button" className="btn btn-quiet" {...attributes}>
        {T.reservationInviteCta}
      </button>
    </section>
  );
}
