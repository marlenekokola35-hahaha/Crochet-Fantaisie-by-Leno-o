import { FEEDBACK_TEXT } from '@/content/feedback';
import type { PublicFeedbackSummary } from '@/server/services/feedback.service';
import { StarsSummary } from '@/components/shop/StarsSummary';

/**
 * Ce que disent les clientes (avis écrits sur le site). Rien tant qu'il n'y a rien à montrer : les étoiles apparaissent à partir de 5 retours
 * (une moyenne sur 2 avis ne dit rien), et une citation seulement si la cliente a donné son accord ET que Leno'o l'a validée dans /admin/retours.
 * Le texte est dans le HTML envoyé par le serveur, sans JavaScript. La moyenne porte sur TOUTES les notes du site, pas seulement les bonnes.
 */
export function FeedbackVoices({ summary }: { summary: PublicFeedbackSummary }) {
  const showStars = summary.showStars && summary.average !== null;
  if (!showStars && summary.comments.length === 0) return null;
  return (
    <section id="avis" className="fbv" aria-labelledby="avis-titre">
      <h2 id="avis-titre">{FEEDBACK_TEXT.summary.title}</h2>
      {showStars && summary.average !== null ? <StarsSummary average={summary.average} count={summary.count} /> : null}
      {summary.comments.length > 0 ? (
        <ul className="fbv__list">
          {summary.comments.map((comment) => (
            <li key={comment.id}>
              <blockquote className="fbv__quote">
                <p>{comment.message}</p>
                <footer>
                  {FEEDBACK_TEXT.summary.quoteBy(comment.firstName)}
                  {comment.verified ? ` · ${FEEDBACK_TEXT.summary.verified}` : ''}
                </footer>
              </blockquote>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
