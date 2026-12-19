import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { MessageActions } from '@/components/admin/MessageActions';
import { MessageOpener } from '@/components/admin/MessageOpener';
import { LANDING } from '@/content/landing';
import { TARGET_LABELS, isTrackTarget } from '@/lib/analytics/events';
import { ADMIN_MESSAGES_PATH, MESSAGE_SOURCE_LABELS, MESSAGE_STATUS_LABELS, isSuspectNote, replyGreeting } from '@/lib/constants/messages';
import { dateTime } from '@/lib/rental/desk/display';
import { formatPhoneDisplay } from '@/lib/shop/phone';
import { whatsappLink } from '@/lib/shop/whatsapp';
import { requireAdminPage } from '@/server/auth/guards';
import { getContactMessage, getMessageAlertStatus } from '@/server/services/contact-messages.service';

export const metadata: Metadata = { title: 'Message' };
export const dynamic = 'force-dynamic';

const ALERT_LABELS = {
  SENT: 'Alerte e-mail envoyée à Leno’o.',
  PENDING: 'Alerte e-mail en attente d’envoi (elle repart automatiquement).',
  PROCESSING: 'Alerte e-mail en cours d’envoi.',
  FAILED: 'Alerte e-mail abandonnée après plusieurs essais : ce message n’est visible qu’ici.',
} as const;

export default async function MessagePage({ params }: { params: { id: string } }) {
  await requireAdminPage();
  const message = await getContactMessage(params.id);
  if (!message) notFound();
  const alert = await getMessageAlertStatus(message.id);

  const topic = (LANDING.contact.form.topics as Record<string, string>)[message.topic] ?? message.topic;
  const waReply = message.phoneE164 ? whatsappLink(message.phoneE164, replyGreeting(message.name)) : null;
  const purged = message.contactPurgedAt !== null;
  // Identifiant du bouton touché (feuille « Écrire à Leno'o »), s'il fait partie de la liste connue des statistiques.
  const originId = typeof message.context === 'object' && message.context !== null && 'origin' in message.context ? String((message.context as { origin: unknown }).origin) : null;
  const originLabel = originId && isTrackTarget(originId) ? TARGET_LABELS[originId] : null;

  return (
    <main>
      <MessageOpener id={message.id} isNew={message.status === 'NEW'} />
      <p>
        <Link href={ADMIN_MESSAGES_PATH}>← Tous les messages</Link>
      </p>
      <div className="page-head">
        <h1>{message.name}</h1>
        <span className={`badge ${message.status === 'NEW' ? 'badge-warn' : message.status === 'DONE' ? 'badge-ok' : ''}`}>{MESSAGE_STATUS_LABELS[message.status]}</span>
      </div>
      <p className="help-text">
        Reçu le {dateTime(message.createdAt.toISOString())} · {MESSAGE_SOURCE_LABELS[message.source]}
        {message.pagePath ? ` · page ${message.pagePath}` : ''}
        {originLabel ? ` · bouton « ${originLabel} »` : ''}
      </p>

      {isSuspectNote(message.internalNote) && (
        <p className="alert-error" role="status">
          Ce message est arrivé avec le champ anti-robots rempli : c’est le plus souvent un robot, mais ce peut être une vraie cliente dont le navigateur a rempli ce champ tout seul. Rien n’a été perdu : s’il a l’air vrai, répondez-lui.
        </p>
      )}

      <section className="card" aria-labelledby="message-texte">
        <h2 id="message-texte">{topic}</h2>
        <p style={{ whiteSpace: 'pre-wrap' }}>{message.message}</p>
      </section>

      <section className="card" aria-labelledby="message-coordonnees">
        <h2 id="message-coordonnees">Coordonnées</h2>
        {purged ? (
          <p className="help-text">Coordonnées effacées le {dateTime(message.contactPurgedAt!.toISOString())} (durée de conservation atteinte). Le texte du message est gardé sans nom ni coordonnées.</p>
        ) : (
          <>
            <dl className="kv">
              <dt>Répondre par</dt>
              <dd>{message.replyChannel === 'WHATSAPP' ? 'WhatsApp' : 'E-mail'}</dd>
              {message.phoneE164 && (
                <>
                  <dt>WhatsApp</dt>
                  <dd>{formatPhoneDisplay(message.phoneE164)}</dd>
                </>
              )}
              {message.email && (
                <>
                  <dt>E-mail</dt>
                  <dd>{message.email}</dd>
                </>
              )}
              {message.orderReference && (
                <>
                  <dt>Commande</dt>
                  <dd>{message.orderReference}</dd>
                </>
              )}
            </dl>
            <div className="form-actions">
              {waReply && (
                <a className="btn" href={waReply} target="_blank" rel="noopener noreferrer">
                  Répondre sur WhatsApp
                </a>
              )}
              {message.email && (
                <a className="btn btn-quiet" href={`mailto:${message.email}`}>
                  Répondre par e-mail
                </a>
              )}
            </div>
          </>
        )}
        <p className="help-text">{alert ? ALERT_LABELS[alert.status] : 'Aucune alerte e-mail n’a été mise en file pour ce message (plafond quotidien d’e-mails atteint ou adresse de notification absente).'}</p>
      </section>

      <MessageActions id={message.id} status={message.status} note={message.internalNote} />
    </main>
  );
}
