import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CreationActions } from '@/components/admin/CreationActions';
import { VideoManager } from '@/components/admin/VideoManager';
import { creationVideoMessage, creationVideoWhatsappHref } from '@/lib/creation-video-message';
import { ADMIN_CREATIONS_PATH } from '@/lib/constants/reservation-admin';
import { formatFcfa } from '@/lib/money';
import { dateTime, shortDateTime } from '@/lib/rental/desk/display';
import { CREATION_STATUS_BADGES, CREATION_STATUS_LABELS, type CreationStatusValue } from '@/lib/rental/desk/creation';
import { requireAdminPage } from '@/server/auth/guards';
import { getCreationOrder } from '@/server/services/creations.service';
import { listAdminVideos } from '@/server/services/videos.service';

export const metadata: Metadata = { title: 'Commande de création' };
export const dynamic = 'force-dynamic';

export default async function CreationPage({ params }: { params: { id: string } }) {
  await requireAdminPage();
  const order = await getCreationOrder(params.id);
  if (!order) notFound();
  const status = order.status as CreationStatusValue;
  const phoneDigits = order.customer.phone.replace(/\D/g, '');
  const videos = await listAdminVideos({ slot: 'CREATION', creationOrderId: order.id });
  const firstVideo = videos.find((video) => video.preview);
  const videoWhatsappHref = firstVideo ? creationVideoWhatsappHref(order.customer.phone, creationVideoMessage({ customerName: order.customer.fullName, creationTitle: order.title, videoUrl: firstVideo.shareUrl })) : null;

  return (
    <main>
      <Link className="back-link" href={ADMIN_CREATIONS_PATH}>
        ← Créations
      </Link>
      <div className="page-head">
        <h1>{order.customer.fullName}</h1>
        <p className="help-text">{order.reference}</p>
      </div>
      <p className="badge-row">
        <span className={`badge ${CREATION_STATUS_BADGES[status]}`}>{CREATION_STATUS_LABELS[status]}</span>
      </p>
      {status === 'CANCELLED' && <p className="alert-note">Annulée{order.cancelReason ? ` : ${order.cancelReason}` : ''}.</p>}

      <section className="card" aria-labelledby="commande">
        <h2 id="commande">Commande</h2>
        <dl className="kv">
          <dt>Création</dt>
          <dd>{order.title}</dd>
          {order.modelName && (
            <>
              <dt>Modèle de départ</dt>
              <dd>{order.modelName}</dd>
            </>
          )}
          <dt>Prix convenu</dt>
          <dd>{formatFcfa(order.totalAmount)}</dd>
          <dt>Téléphone</dt>
          <dd>
            <a href={`tel:+${phoneDigits}`}>{order.customer.phone}</a> ·{' '}
            <a href={`https://wa.me/${phoneDigits}`} target="_blank" rel="noopener">
              WhatsApp
            </a>
          </dd>
          <dt>{order.shipping ? 'Expédition' : 'Livraison'}</dt>
          <dd>{order.deliveryAddress ?? 'à préciser'}</dd>
          {order.promisedAt && (
            <>
              <dt>Promise le</dt>
              <dd>{dateTime(order.promisedAt)}</dd>
            </>
          )}
          {order.videoSentAt && (
            <>
              <dt>Vidéo envoyée</dt>
              <dd>{dateTime(order.videoSentAt)}</dd>
            </>
          )}
          {order.deliveredAt && (
            <>
              <dt>Livrée le</dt>
              <dd>{dateTime(order.deliveredAt)}</dd>
            </>
          )}
        </dl>
        {order.details && <p className="help-text" style={{ whiteSpace: 'pre-line' }}>{order.details}</p>}
      </section>

      <CreationActions order={order} />

      <section className="card stack" aria-labelledby="video-tenue">
        <h2 id="video-tenue">Vidéo de la tenue</h2>
        <p className="help-text">La vidéo de la tenue terminée, à montrer à la cliente avant le solde. Elle n’apparaît jamais sur le site : vous l’envoyez vous-même par WhatsApp. Un fichier de votre téléphone ou un lien (TikTok, YouTube…).</p>
        <VideoManager videos={videos} slots={['CREATION']} fixedCreationOrderId={order.id} defaultTitle={`Tenue : ${order.title}`} />
        {videoWhatsappHref && (
          <p>
            <a className="btn" href={videoWhatsappHref} target="_blank" rel="noopener noreferrer">
              Envoyer la vidéo par WhatsApp
            </a>
          </p>
        )}
      </section>

      <section className="card" aria-labelledby="historique-creation">
        <h2 id="historique-creation">Historique</h2>
        <ol className="timeline">
          {order.history.map((entry) => (
            <li key={`${entry.createdAt}-${entry.toStatus}`}>
              <strong>{CREATION_STATUS_LABELS[entry.toStatus as CreationStatusValue] ?? entry.toStatus}</strong>
              <span className="help-text"> · {shortDateTime(entry.createdAt)}</span>
              {entry.note && <p className="help-text">{entry.note}</p>}
            </li>
          ))}
        </ol>
      </section>
    </main>
  );
}
