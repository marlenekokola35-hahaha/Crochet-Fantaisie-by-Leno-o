import Link from 'next/link';
import type { WhatsappMessageView } from '@/lib/rental/desk/views';

/**
 * Messages WhatsApp préremplis de l'étape (RM-41). Le bouton ouvre WhatsApp vers la cliente avec le texte déjà écrit : elle relit, puis envoie.
 * Rien n'est envoyé automatiquement. Les numéros de paiement ne sont dans ces messages que s'ils sont enregistrés dans les réglages (RM-26).
 */
export function ReservationMessages({ messages, hasPaymentNumbers }: { messages: WhatsappMessageView[]; hasPaymentNumbers: boolean }) {
  if (messages.length === 0) return null;
  return (
    <section className="card" aria-labelledby="messages">
      <h2 id="messages">Messages WhatsApp</h2>
      {!hasPaymentNumbers && (
        <p className="alert-note">
          Aucun numéro de paiement n’est enregistré : les messages ne le contiennent pas. <Link href="/admin/parametres/paiements">Ajouter mes numéros</Link>.
        </p>
      )}
      <ul className="line-list">
        {messages.map((message) => (
          <li key={message.key} style={{ display: 'grid' }}>
            <div className="inline-form">
              <strong>{message.label}</strong>
              {message.url ? (
                <a className="btn btn-quiet btn-small" href={message.url} target="_blank" rel="noopener">
                  Ouvrir dans WhatsApp
                </a>
              ) : (
                <span className="help-text">Numéro de la cliente invalide.</span>
              )}
            </div>
            <details>
              <summary>Voir le texte</summary>
              <p className="help-text" style={{ whiteSpace: 'pre-line' }}>
                {message.text}
              </p>
            </details>
          </li>
        ))}
      </ul>
    </section>
  );
}
