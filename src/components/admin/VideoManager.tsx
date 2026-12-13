'use client';

import { useId, useState, type ChangeEvent, type FormEvent } from 'react';
import { adminApi, type VideoLinkCheck } from '@/lib/admin-api';
import { uploadMediaToCloudinary } from '@/lib/cloudinary-client';
import { ALLOWED_VIDEO_TYPES, MAX_VIDEO_BYTES } from '@/lib/constants/images';
import { VIDEO_LIMITS, VIDEO_SLOT_HELP, VIDEO_SLOT_LABELS, VIDEO_UPLOAD_ADVICE, type VideoSlotValue } from '@/lib/constants/video';
import { parseVideoLink } from '@/lib/video-link';
import type { AdminVideoView } from '@/server/services/videos.service';
import { useAdminAction } from './use-admin-action';

// Gestion des vidéos et des liens (lot D). Le même composant sert : l'écran « Vidéos » (tous les emplacements), la fiche d'une robe
// (emplacement imposé : cette robe) et la commande de création (emplacement imposé : cette commande). Rien n'est enregistré côté navigateur :
// chaque action passe par le serveur, qui revérifie le fichier et le lien, puis l'écran se recharge avec ce qui est réellement enregistré.

export interface VideoManagerProps {
  videos: AdminVideoView[];
  /** Emplacements proposés. Un seul : le choix de l'emplacement est masqué. */
  slots: VideoSlotValue[];
  /** Robes proposées quand l'emplacement « fiche d'une robe » est choisi sans robe imposée. */
  dressOptions?: Array<{ id: string; name: string }>;
  fixedProductId?: string;
  fixedCreationOrderId?: string;
  /** Titre proposé d'avance (par exemple le nom de la robe). */
  defaultTitle?: string;
}

const groupKey = (video: Pick<AdminVideoView, 'slot' | 'productId' | 'creationOrderId'>) => `${video.slot}|${video.productId ?? ''}|${video.creationOrderId ?? ''}`;

export function VideoManager({ videos, slots, dressOptions = [], fixedProductId, fixedCreationOrderId, defaultTitle = '' }: VideoManagerProps) {
  const groups = new Map<string, AdminVideoView[]>();
  for (const video of videos) groups.set(groupKey(video), [...(groups.get(groupKey(video)) ?? []), video]);

  return (
    <div className="stack">
      {videos.length === 0 ? (
        <p className="help-text">Aucune vidéo pour l’instant.</p>
      ) : (
        [...groups.entries()].map(([key, items]) => {
          const first = items[0];
          if (!first) return null;
          return (
            <section key={key} className="video-group" aria-label={VIDEO_SLOT_LABELS[first.slot]}>
              {(slots.length > 1 || first.productName) && (
                <h3 className="video-group__title">
                  {VIDEO_SLOT_LABELS[first.slot]}
                  {first.productName ? ` : ${first.productName}` : ''}
                  {first.creationReference ? ` : ${first.creationReference}` : ''}
                </h3>
              )}
              <ul className="plain-list">
                {items.map((video, index) => (
                  <li key={video.id}>
                    <VideoRow video={video} isFirst={index === 0} isLast={index === items.length - 1} showsHeroBadge={video.slot === 'HOME_HERO' && index === 0} />
                  </li>
                ))}
              </ul>
            </section>
          );
        })
      )}
      <NewVideoForm slots={slots} dressOptions={dressOptions} fixedProductId={fixedProductId} fixedCreationOrderId={fixedCreationOrderId} defaultTitle={defaultTitle} existing={videos} />
    </div>
  );
}

function VideoRow({ video, isFirst, isLast, showsHeroBadge }: { video: AdminVideoView; isFirst: boolean; isLast: boolean; showsHeroBadge: boolean }) {
  const id = useId();
  const [title, setTitle] = useState(video.title);
  const [confirming, setConfirming] = useState(false);
  const update = useAdminAction((body: Parameters<typeof adminApi.videos.update>[1]) => adminApi.videos.update(video.id, body));
  const move = useAdminAction((direction: 'up' | 'down') => adminApi.videos.move(video.id, { direction }));
  const remove = useAdminAction((_: void) => adminApi.videos.remove(video.id));
  const busy = update.pending || move.pending || remove.pending;
  const error = update.error ?? move.error ?? remove.error;
  const openHref = video.source === 'UPLOAD' ? (video.preview?.src ?? video.url) : video.url;
  const isCreation = video.slot === 'CREATION';

  return (
    <div className="card video-row">
      <div className="video-row__head">
        {video.preview?.poster ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img className="video-row__thumb" src={video.preview.poster} alt="" width={96} height={54} loading="lazy" />
        ) : (
          <span className="video-row__thumb video-row__thumb--text" aria-hidden="true">
            {video.providerName}
          </span>
        )}
        <div className="video-row__badges">
          <span className="badge badge-muted">{video.source === 'UPLOAD' ? 'Fichier' : video.providerName}</span>
          {!isCreation && <span className={`badge ${video.isPublished ? 'badge-ok' : 'badge-warn'}`}>{video.isPublished ? 'Publiée' : 'Masquée'}</span>}
          {showsHeroBadge && video.isPublished && <span className="badge badge-ok">Affichée en haut de l’accueil</span>}
          {!video.preview && <span className="badge badge-warn">Adresse refusée : non affichée</span>}
        </div>
      </div>

      <div className="field">
        <label htmlFor={`${id}-title`}>Titre</label>
        <input id={`${id}-title`} value={title} onChange={(event) => setTitle(event.target.value)} maxLength={120} />
        {update.fieldError('title') && <p className="field-error">{update.fieldError('title')}</p>}
      </div>

      <div className="form-actions">
        {title.trim() !== video.title && (
          <button type="button" className="btn" disabled={busy} onClick={() => void update.run({ title })}>
            Enregistrer le titre
          </button>
        )}
        <button type="button" className="btn btn-quiet" disabled={busy || isFirst} onClick={() => void move.run('up')} aria-label={`Monter « ${video.title} »`}>
          ↑ Monter
        </button>
        <button type="button" className="btn btn-quiet" disabled={busy || isLast} onClick={() => void move.run('down')} aria-label={`Descendre « ${video.title} »`}>
          ↓ Descendre
        </button>
        {!isCreation && (
          <button type="button" className="btn btn-quiet" disabled={busy} onClick={() => void update.run({ isPublished: !video.isPublished })}>
            {video.isPublished ? 'Masquer' : 'Publier'}
          </button>
        )}
        <a className="btn btn-quiet" href={openHref} target="_blank" rel="noopener noreferrer">
          Voir
        </a>
        {!confirming ? (
          <button type="button" className="btn btn-quiet" disabled={busy} onClick={() => setConfirming(true)}>
            Retirer
          </button>
        ) : (
          <span className="confirm-delete" role="group" aria-label="Confirmer le retrait">
            <span>Retirer cette vidéo{video.source === 'UPLOAD' ? ' et son fichier' : ''} ?</span>
            <button type="button" className="btn" disabled={busy} onClick={() => void remove.run()}>
              {remove.pending ? 'Retrait…' : 'Oui, retirer'}
            </button>
            <button type="button" className="btn btn-quiet" disabled={busy} onClick={() => setConfirming(false)}>
              Annuler
            </button>
          </span>
        )}
      </div>
      <div aria-live="polite">
        {error && (
          <p className="field-error" role="alert">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}

type LinkState = { kind: 'idle' } | { kind: 'checking' } | { kind: 'ok'; check: VideoLinkCheck } | { kind: 'error'; message: string };

function NewVideoForm({ slots, dressOptions, fixedProductId, fixedCreationOrderId, defaultTitle, existing }: { slots: VideoSlotValue[]; dressOptions: Array<{ id: string; name: string }>; fixedProductId: string | undefined; fixedCreationOrderId: string | undefined; defaultTitle: string; existing: AdminVideoView[] }) {
  const id = useId();
  const [slot, setSlot] = useState<VideoSlotValue>(slots[0] ?? 'HOME_GALLERY');
  const [productId, setProductId] = useState(fixedProductId ?? dressOptions[0]?.id ?? '');
  const [title, setTitle] = useState(defaultTitle);
  const [source, setSource] = useState<'UPLOAD' | 'LINK'>('UPLOAD');
  const [upload, setUpload] = useState<{ url: string; publicId: string; name: string } | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [link, setLink] = useState('');
  const [linkState, setLinkState] = useState<LinkState>({ kind: 'idle' });
  const [isPublished, setIsPublished] = useState(true);

  const create = useAdminAction((body: Parameters<typeof adminApi.videos.create>[0]) => adminApi.videos.create(body));

  // Le fond du haut de l'accueil joue sans son : il faut un fichier (un lien TikTok ou YouTube ne peut pas servir de fond).
  const heroOnlyFile = slot === 'HOME_HERO';
  const effectiveSource = heroOnlyFile ? 'UPLOAD' : source;
  const isCreation = slot === 'CREATION';
  const scopeCount = existing.filter((video) => video.slot === slot && (slot !== 'DRESS' || video.productId === productId)).length;
  const full = scopeCount >= VIDEO_LIMITS[slot];

  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setUploadError(null);
    if (!(ALLOWED_VIDEO_TYPES as readonly string[]).includes(file.type)) {
      setUploadError('Format refusé. Choisissez une vidéo WebM, MP4 ou MOV.');
      return;
    }
    if (file.size > MAX_VIDEO_BYTES) {
      setUploadError('Fichier trop lourd (100 Mo au maximum). Pour une vidéo plus longue, collez plutôt son lien TikTok ou YouTube.');
      return;
    }
    setUploading(true);
    const signature = await adminApi.uploads.sign('video');
    if (!signature.ok) {
      setUploading(false);
      setUploadError(signature.error.message);
      return;
    }
    const uploaded = await uploadMediaToCloudinary(file, signature.data);
    setUploading(false);
    if (!uploaded.ok) {
      setUploadError(uploaded.error.message);
      return;
    }
    setUpload({ ...uploaded.data, name: file.name });
  }

  async function checkLink() {
    const local = parseVideoLink(link);
    if (local.kind === 'error') {
      setLinkState({ kind: 'error', message: local.message });
      return;
    }
    setLinkState({ kind: 'checking' });
    const result = await adminApi.videos.checkLink(link);
    setLinkState(result.ok ? { kind: 'ok', check: result.data } : { kind: 'error', message: result.error.fields?.link?.[0] ?? result.error.message });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const saved = await create.run({
      slot,
      source: effectiveSource,
      title,
      productId: slot === 'DRESS' ? productId : null,
      creationOrderId: slot === 'CREATION' ? (fixedCreationOrderId ?? null) : null,
      isPublished: isCreation ? true : isPublished,
      upload: effectiveSource === 'UPLOAD' && upload ? { url: upload.url, publicId: upload.publicId } : null,
      link: effectiveSource === 'LINK' ? link : null,
    });
    if (saved) {
      setUpload(null);
      setLink('');
      setLinkState({ kind: 'idle' });
      setTitle(defaultTitle);
    }
  }

  return (
    <form className="card video-new" onSubmit={handleSubmit} noValidate>
      <h3>Ajouter une vidéo</h3>

      {slots.length > 1 && (
        <div className="field">
          <label htmlFor={`${id}-slot`}>Où l’afficher</label>
          <select id={`${id}-slot`} value={slot} onChange={(event) => setSlot(event.target.value as VideoSlotValue)}>
            {slots.map((value) => (
              <option key={value} value={value}>
                {VIDEO_SLOT_LABELS[value]}
              </option>
            ))}
          </select>
          <p className="help-text">{VIDEO_SLOT_HELP[slot]}</p>
          {create.fieldError('slot') && <p className="field-error">{create.fieldError('slot')}</p>}
        </div>
      )}

      {slot === 'DRESS' && !fixedProductId && (
        <div className="field">
          <label htmlFor={`${id}-dress`}>Robe</label>
          <select id={`${id}-dress`} value={productId} onChange={(event) => setProductId(event.target.value)}>
            {dressOptions.map((dress) => (
              <option key={dress.id} value={dress.id}>
                {dress.name}
              </option>
            ))}
          </select>
          {create.fieldError('productId') && <p className="field-error">{create.fieldError('productId')}</p>}
        </div>
      )}

      <div className="field">
        <label htmlFor={`${id}-title`}>Titre</label>
        <input id={`${id}-title`} value={title} onChange={(event) => setTitle(event.target.value)} maxLength={120} placeholder="Par exemple : Robe émeraude portée à un mariage" />
        <p className="help-text">Légende sous la vidéo et description pour les lecteurs d’écran.</p>
        {create.fieldError('title') && <p className="field-error">{create.fieldError('title')}</p>}
      </div>

      {!heroOnlyFile && (
        <fieldset className="field">
          <legend>D’où vient la vidéo</legend>
          <label className="radio-row">
            <input type="radio" name={`${id}-source`} checked={source === 'UPLOAD'} onChange={() => setSource('UPLOAD')} />
            <span>
              <strong>Un fichier</strong>
              Une vidéo de votre téléphone, envoyée sur le site.
            </span>
          </label>
          <label className="radio-row">
            <input type="radio" name={`${id}-source`} checked={source === 'LINK'} onChange={() => setSource('LINK')} />
            <span>
              <strong>Un lien</strong>
              TikTok, YouTube, Instagram ou un autre site : copiez le lien de partage et collez-le ici.
            </span>
          </label>
        </fieldset>
      )}

      {effectiveSource === 'UPLOAD' ? (
        <div className="field">
          <label className="btn btn-quiet file-button" htmlFor={`${id}-file`}>
            {uploading ? 'Envoi en cours…' : upload ? 'Choisir un autre fichier' : 'Choisir la vidéo'}
          </label>
          <input id={`${id}-file`} className="visually-hidden" type="file" accept={ALLOWED_VIDEO_TYPES.join(',')} disabled={uploading} onChange={handleFile} />
          <p className="help-text">{VIDEO_UPLOAD_ADVICE}</p>
          <div aria-live="polite">
            {uploading && <p className="help-text">Envoi de la vidéo, ne fermez pas la page…</p>}
            {upload && !uploading && <p className="help-text">✓ Fichier envoyé : {upload.name}</p>}
            {uploadError && (
              <p className="field-error" role="alert">
                {uploadError}
              </p>
            )}
            {create.fieldError('upload') && <p className="field-error">{create.fieldError('upload')}</p>}
          </div>
        </div>
      ) : (
        <div className="field">
          <label htmlFor={`${id}-link`}>Lien de la vidéo</label>
          <input
            id={`${id}-link`}
            type="url"
            inputMode="url"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            value={link}
            onChange={(event) => {
              setLink(event.target.value);
              setLinkState({ kind: 'idle' });
            }}
            onBlur={() => {
              if (link.trim() !== '' && linkState.kind === 'idle') void checkLink();
            }}
            placeholder="https://www.tiktok.com/@…/video/…"
          />
          <p className="help-text">Dans l’application : touchez « Partager » sous la vidéo, puis « Copier le lien ». Les liens courts de TikTok sont acceptés.</p>
          <div aria-live="polite">
            {linkState.kind === 'checking' && <p className="help-text">Vérification du lien…</p>}
            {linkState.kind === 'ok' && (
              <p className="help-text">
                {linkState.check.embeddable
                  ? `✓ Lien ${linkState.check.providerName} reconnu : la vidéo se lira sur le site, après un clic de la visiteuse.`
                  : `✓ Lien enregistré : un bouton « Voir la vidéo sur ${linkState.check.providerName} » ouvrira le site d’origine dans un nouvel onglet.`}
              </p>
            )}
            {linkState.kind === 'error' && (
              <p className="field-error" role="alert">
                {linkState.message}
              </p>
            )}
            {create.fieldError('link') && linkState.kind !== 'error' && <p className="field-error">{create.fieldError('link')}</p>}
          </div>
          {linkState.kind !== 'checking' && link.trim() !== '' && (
            <button type="button" className="btn btn-quiet" onClick={() => void checkLink()}>
              Vérifier le lien
            </button>
          )}
        </div>
      )}
      {create.fieldError('source') && <p className="field-error">{create.fieldError('source')}</p>}

      {!isCreation && (
        <label className="check-row">
          <input type="checkbox" checked={isPublished} onChange={(event) => setIsPublished(event.target.checked)} />
          Publier tout de suite
        </label>
      )}

      {full && <p className="field-error">Cet emplacement a déjà {VIDEO_LIMITS[slot]} vidéo(s), le maximum. Retirez-en une avant d’en ajouter.</p>}
      {create.error && (
        <p className="field-error" role="alert">
          {create.error}
        </p>
      )}
      <div className="form-actions">
        <button className="btn" type="submit" disabled={create.pending || uploading || full || (effectiveSource === 'UPLOAD' && !upload)}>
          {create.pending ? 'Ajout…' : 'Ajouter la vidéo'}
        </button>
      </div>
    </form>
  );
}
