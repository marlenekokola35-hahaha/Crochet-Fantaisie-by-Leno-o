'use client';

import { useRouter } from 'next/navigation';
import { useId, useState, type FormEvent } from 'react';
import { adminApi, type CampaignProgress } from '@/lib/admin-api';
import { NEWSLETTER_CAMPAIGN_STATUS_LABELS, NEWSLETTER_LIMITS } from '@/lib/constants/newsletter';
import { useAdminAction } from './use-admin-action';

// Campagnes de la newsletter (lot F). Une campagne est d'abord un BROUILLON (modifiable) ; « Envoyer » fige la liste des abonnées confirmées et
// l'envoi se fait par lots de 25 : cette page rappelle le serveur tant qu'il reste des envois, donc la page doit rester ouverte (sinon la tâche
// quotidienne termine le travail le lendemain matin). Un essai à sa propre adresse est proposé avant tout envoi.

export interface CampaignItem {
  id: string;
  subject: string;
  preheader: string | null;
  body: string;
  ctaLabel: string | null;
  ctaUrl: string | null;
  status: 'DRAFT' | 'SENDING' | 'SENT';
  recipientCount: number;
  sentCount: number;
  failedCount: number;
  pendingCount: number;
  createdAt: string;
  startedAt: string | null;
  finishedAt: string | null;
}

const dateTime = (iso: string) => new Date(iso).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' });

export function NewsletterCampaigns({ campaigns, confirmedCount, ownerEmail }: { campaigns: CampaignItem[]; confirmedCount: number; ownerEmail: string }) {
  return (
    <div className="stack">
      {campaigns.length === 0 ? (
        <p className="help-text">Aucune campagne pour l’instant. Rédigez-en une ci-dessous : par exemple l’annonce d’une nouvelle création ou d’une promotion.</p>
      ) : (
        <ul className="plain-list">
          {campaigns.map((campaign) => (
            <li key={campaign.id}>
              <CampaignCard campaign={campaign} confirmedCount={confirmedCount} ownerEmail={ownerEmail} />
            </li>
          ))}
        </ul>
      )}
      <CampaignForm />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Formulaire (création et modification d'un brouillon)
// ---------------------------------------------------------------------------

function CampaignForm({ campaign, onDone }: { campaign?: CampaignItem; onDone?: () => void }) {
  const id = useId();
  const [subject, setSubject] = useState(campaign?.subject ?? '');
  const [preheader, setPreheader] = useState(campaign?.preheader ?? '');
  const [body, setBody] = useState(campaign?.body ?? '');
  const [ctaLabel, setCtaLabel] = useState(campaign?.ctaLabel ?? '');
  const [ctaUrl, setCtaUrl] = useState(campaign?.ctaUrl ?? '');
  const save = useAdminAction((payload: { subject: string; preheader: string; body: string; ctaLabel: string; ctaUrl: string }) => (campaign ? adminApi.newsletter.update(campaign.id, payload) : adminApi.newsletter.create(payload)));

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const saved = await save.run({ subject, preheader, body, ctaLabel, ctaUrl });
    if (saved) {
      if (!campaign) {
        setSubject('');
        setPreheader('');
        setBody('');
        setCtaLabel('');
        setCtaUrl('');
      }
      onDone?.();
    }
  }

  return (
    <form className="card campaign-form" onSubmit={handleSubmit} noValidate>
      <h3>{campaign ? 'Modifier le brouillon' : 'Nouvelle campagne'}</h3>

      <div className="field">
        <label htmlFor={`${id}-subject`}>Objet de l’e-mail</label>
        <input id={`${id}-subject`} value={subject} onChange={(event) => setSubject(event.target.value)} maxLength={NEWSLETTER_LIMITS.subject} />
        {save.fieldError('subject') && <p className="field-error">{save.fieldError('subject')}</p>}
      </div>

      <div className="field">
        <label htmlFor={`${id}-pre`}>Texte d’aperçu (facultatif)</label>
        <input id={`${id}-pre`} value={preheader} onChange={(event) => setPreheader(event.target.value)} maxLength={NEWSLETTER_LIMITS.preheader} />
        <p className="help-text">La ligne grise visible dans la boîte de réception, à côté de l’objet.</p>
        {save.fieldError('preheader') && <p className="field-error">{save.fieldError('preheader')}</p>}
      </div>

      <div className="field">
        <label htmlFor={`${id}-body`}>Message</label>
        <textarea id={`${id}-body`} rows={8} value={body} onChange={(event) => setBody(event.target.value)} maxLength={NEWSLETTER_LIMITS.body} />
        <p className="help-text">Texte simple. Une ligne vide sépare deux paragraphes. Le lien « Se désabonner » est ajouté automatiquement en bas de chaque e-mail.</p>
        {save.fieldError('body') && <p className="field-error">{save.fieldError('body')}</p>}
      </div>

      <div className="field">
        <label htmlFor={`${id}-cta`}>Texte du bouton (facultatif)</label>
        <input id={`${id}-cta`} value={ctaLabel} onChange={(event) => setCtaLabel(event.target.value)} maxLength={NEWSLETTER_LIMITS.ctaLabel} placeholder="Voir la collection" />
        {save.fieldError('ctaLabel') && <p className="field-error">{save.fieldError('ctaLabel')}</p>}
      </div>
      <div className="field">
        <label htmlFor={`${id}-url`}>Lien du bouton (facultatif)</label>
        <input id={`${id}-url`} type="url" inputMode="url" autoCapitalize="none" spellCheck={false} value={ctaUrl} onChange={(event) => setCtaUrl(event.target.value)} maxLength={NEWSLETTER_LIMITS.ctaUrl} placeholder="https://…" />
        {save.fieldError('ctaUrl') && <p className="field-error">{save.fieldError('ctaUrl')}</p>}
      </div>

      {save.error && (
        <p className="field-error" role="alert">
          {save.error}
        </p>
      )}
      <div className="form-actions">
        <button className="btn" type="submit" disabled={save.pending}>
          {save.pending ? 'Enregistrement…' : campaign ? 'Enregistrer le brouillon' : 'Enregistrer comme brouillon'}
        </button>
        {campaign && (
          <button className="btn btn-quiet" type="button" onClick={onDone} disabled={save.pending}>
            Annuler
          </button>
        )}
      </div>
    </form>
  );
}

// ---------------------------------------------------------------------------
// Une campagne : essai, lancement, envoi par lots
// ---------------------------------------------------------------------------

type Step = 'idle' | 'confirming' | 'sending';
/** Rappels sans aucun envoi (ni réussi ni abandonné) avant de s'arrêter : un fournisseur d'e-mails en panne ne doit pas faire tourner la page sans fin. */
const MAX_STALLED_CALLS = 3;
const MAX_CALLS = 400;

function CampaignCard({ campaign, confirmedCount, ownerEmail }: { campaign: CampaignItem; confirmedCount: number; ownerEmail: string }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [step, setStep] = useState<Step>('idle');
  const [progress, setProgress] = useState<CampaignProgress | null>(null);
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const [testing, setTesting] = useState(false);
  const remove = useAdminAction((_: void) => adminApi.newsletter.remove(campaign.id));
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  async function sendTest() {
    setTesting(true);
    setMessage(null);
    const result = await adminApi.newsletter.sendTest(campaign.id);
    setTesting(false);
    setMessage(result.ok ? { kind: 'ok', text: `Essai envoyé à ${result.data.sentTo}. Vérifiez votre boîte de réception (et les courriers indésirables).` } : { kind: 'error', text: result.error.message });
  }

  /** Lance (ou reprend) l'envoi : rappelle la route, un lot à chaque fois, jusqu'à la fin. */
  async function pump() {
    setStep('sending');
    setMessage(null);
    let stalled = 0;
    let totalSent = 0;
    let totalFailed = 0;
    for (let call = 0; call < MAX_CALLS; call += 1) {
      const result = await adminApi.newsletter.send(campaign.id);
      if (!result.ok) {
        setMessage({ kind: 'error', text: `${result.error.message} L’envoi peut être repris : les e-mails déjà partis ne sont jamais renvoyés.` });
        break;
      }
      totalSent += result.data.sent;
      totalFailed += result.data.failed;
      setProgress({ recipientCount: result.data.recipientCount, sent: totalSent, failed: totalFailed, remaining: result.data.remaining, done: result.data.done });
      if (result.data.done) break;
      stalled = result.data.sent + result.data.failed === 0 ? stalled + 1 : 0;
      if (stalled >= MAX_STALLED_CALLS) {
        setMessage({ kind: 'error', text: 'Le service d’envoi ne répond pas pour le moment. Réessayez plus tard : l’envoi reprendra là où il s’est arrêté (la tâche quotidienne le reprend aussi).' });
        break;
      }
    }
    setStep('idle');
    router.refresh();
  }

  if (editing && campaign.status === 'DRAFT') return <CampaignForm campaign={campaign} onDone={() => { setEditing(false); router.refresh(); }} />;

  const total = progress?.recipientCount ?? campaign.recipientCount;
  const sent = progress ? campaign.sentCount + progress.sent : campaign.sentCount;
  const remaining = progress ? progress.remaining : campaign.pendingCount;

  return (
    <div className="card campaign-card">
      <div className="video-row__head">
        <strong>{campaign.subject}</strong>
        <span className={`badge ${campaign.status === 'SENT' ? 'badge-ok' : campaign.status === 'SENDING' ? 'badge-warn' : 'badge-muted'}`}>{NEWSLETTER_CAMPAIGN_STATUS_LABELS[campaign.status]}</span>
      </div>
      <p className="help-text">
        Créée le {dateTime(campaign.createdAt)}
        {campaign.startedAt ? ` · lancée le ${dateTime(campaign.startedAt)}` : ''}
        {campaign.finishedAt ? ` · terminée le ${dateTime(campaign.finishedAt)}` : ''}
      </p>
      <p style={{ whiteSpace: 'pre-line' }}>{campaign.body.length > 280 ? `${campaign.body.slice(0, 280)}…` : campaign.body}</p>

      {campaign.status !== 'DRAFT' && (
        <p className="help-text" role="status">
          {total} destinataire(s) · {sent} envoyé(s) · {remaining} restant(s){campaign.failedCount + (progress?.failed ?? 0) > 0 ? ` · ${campaign.failedCount + (progress?.failed ?? 0)} abandonné(s)` : ''}
        </p>
      )}

      {campaign.status === 'DRAFT' && (
        <div className="form-actions">
          {step === 'idle' && (
            <>
              <button className="btn btn-quiet" type="button" onClick={() => setEditing(true)}>
                Modifier
              </button>
              <button className="btn btn-quiet" type="button" onClick={() => void sendTest()} disabled={testing}>
                {testing ? 'Envoi de l’essai…' : `Essai à ${ownerEmail}`}
              </button>
              <button className="btn" type="button" onClick={() => setStep('confirming')} disabled={confirmedCount === 0}>
                Envoyer à mes abonnées
              </button>
              {!confirmingDelete ? (
                <button className="btn btn-quiet" type="button" onClick={() => setConfirmingDelete(true)}>
                  Supprimer
                </button>
              ) : (
                <span className="confirm-delete" role="group" aria-label="Confirmer la suppression">
                  <span>Supprimer ce brouillon ?</span>
                  <button className="btn" type="button" disabled={remove.pending} onClick={() => void remove.run()}>
                    Oui, supprimer
                  </button>
                  <button className="btn btn-quiet" type="button" onClick={() => setConfirmingDelete(false)}>
                    Annuler
                  </button>
                </span>
              )}
            </>
          )}
          {step === 'confirming' && (
            <span className="confirm-delete" role="group" aria-label="Confirmer l’envoi">
              <span>
                Envoyer « {campaign.subject} » à {confirmedCount} abonnée(s) confirmée(s) ? C’est définitif : la liste est figée et les e-mails partent tout de suite.
              </span>
              <button className="btn" type="button" onClick={() => void pump()}>
                Oui, envoyer
              </button>
              <button className="btn btn-quiet" type="button" onClick={() => setStep('idle')}>
                Annuler
              </button>
            </span>
          )}
        </div>
      )}

      {campaign.status === 'SENDING' && step === 'idle' && (
        <div className="form-actions">
          <button className="btn" type="button" onClick={() => void pump()}>
            Reprendre l’envoi
          </button>
        </div>
      )}

      {step === 'sending' && (
        <p className="help-text" role="status" aria-live="polite">
          Envoi en cours… {progress ? `${progress.sent} envoyé(s), ${progress.remaining} restant(s).` : ''} Ne fermez pas cette page jusqu’à la fin.
        </p>
      )}

      <div aria-live="polite">
        {message && (
          <p className={message.kind === 'error' ? 'field-error' : 'help-text'} role={message.kind === 'error' ? 'alert' : 'status'}>
            {message.text}
          </p>
        )}
        {remove.error && (
          <p className="field-error" role="alert">
            {remove.error}
          </p>
        )}
      </div>
    </div>
  );
}
