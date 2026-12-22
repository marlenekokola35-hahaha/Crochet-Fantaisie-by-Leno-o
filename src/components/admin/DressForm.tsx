'use client';

import { GARMENTS, GARMENT_LABEL, type Garment } from '@/lib/shop/garment';
import { useId, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { adminApi } from '@/lib/admin-api';
import { buildDressPayload, emptyVariant, toDressFormValues, type DressFormInitial, type DressFormValues, type VariantFormValues } from '@/lib/admin/dress-form';
import type { ApiFieldErrors } from '@/lib/api-result';
import { PRODUCT_STATUSES, PRODUCT_STATUS_LABELS, type ProductStatusValue } from '@/lib/constants/product';
import { dressPath } from '@/lib/constants/routes';
import { slugify } from '@/lib/slug';
import { ImageUploader } from './ImageUploader';

export type { DressFormInitial } from '@/lib/admin/dress-form';

const LIST_PATH = '/admin/robes';

const STATUS_HELP: Record<ProductStatusValue, string> = {
  DRAFT: 'Invisible pour les clientes.',
  PUBLISHED: 'Visible dans la collection. Il faut une photo, le prix pour 24 h, la caution et un exemplaire.',
  ARCHIVED: 'Retirée du site, conservée pour l’historique des réservations.',
};

interface DressFormProps {
  initial?: DressFormInitial;
  /** Collections proposées dans la liste « Collection » (catégories actives). */
  categories?: ReadonlyArray<{ id: string; name: string }>;
}

/**
 * Saisie d'une robe et de ses exemplaires (CDC §7.1). Un exemplaire = une pièce physique, une taille, son propre calendrier. Un exemplaire
 * déjà réservé ne se supprime pas : on le désactive (il disparaît du site, l'historique reste).
 */
export function DressForm({ initial, categories = [] }: DressFormProps) {
  const router = useRouter();
  const formId = useId();
  const isEdit = initial !== undefined;

  const [values, setValues] = useState<DressFormValues>(() => toDressFormValues(initial));
  // En création, le lien suit le nom tant qu'on ne l'a pas modifié à la main.
  const [slugEdited, setSlugEdited] = useState(isEdit);
  const [isPending, setIsPending] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<ApiFieldErrors>({});
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const setValue = <K extends keyof DressFormValues>(key: K, value: DressFormValues[K]) => setValues((current) => ({ ...current, [key]: value }));

  function handleNameChange(name: string) {
    setValues((current) => ({ ...current, name, slug: slugEdited ? current.slug : slugify(name) }));
  }

  function patchVariant(key: string, patch: Partial<VariantFormValues>) {
    setValues((current) => ({ ...current, variants: current.variants.map((variant) => (variant.key === key ? { ...variant, ...patch } : variant)) }));
  }

  function failWith(message: string, fields: ApiFieldErrors = {}) {
    setFormError(message);
    setFieldErrors(fields);
    setIsPending(false);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setFieldErrors({});

    const { payload, errors } = buildDressPayload(values);
    if (Object.keys(errors).length > 0) {
      setFormError('Certaines informations sont à corriger.');
      setFieldErrors(errors);
      return;
    }

    setIsPending(true);
    const result = isEdit ? await adminApi.dresses.update(initial.id, payload) : await adminApi.dresses.create(payload);
    if (!result.ok) {
      failWith(result.error.message, result.error.fields);
      return;
    }
    router.push(LIST_PATH);
    router.refresh();
  }

  async function handleDelete() {
    if (!initial) return;
    setIsPending(true);
    const result = await adminApi.dresses.remove(initial.id);
    if (!result.ok) {
      setConfirmingDelete(false);
      failWith(result.error.message);
      return;
    }
    router.push(LIST_PATH);
    router.refresh();
  }

  const fieldError = (name: string) => fieldErrors[name]?.[0];
  const errorProps = (name: string) => ({
    'aria-invalid': Boolean(fieldError(name)),
    'aria-describedby': fieldError(name) ? `${formId}-${name}-error` : undefined,
  });
  const renderError = (name: string) =>
    fieldError(name) ? (
      <p id={`${formId}-${name}-error`} className="field-error">
        {fieldError(name)}
      </p>
    ) : null;

  const amountField = (name: 'price24h' | 'pricePerExtraDay' | 'depositAmount' | 'replacementValue' | 'purchasePrice' | 'pricePhotoShoot' | 'pricePhotoHalfDay' | 'pricePhotoExtraHour', label: string, help?: string) => (
    <div className="field">
      <label htmlFor={`${formId}-${name}`}>{label}</label>
      <input id={`${formId}-${name}`} inputMode="numeric" autoComplete="off" value={values[name]} onChange={(event) => setValue(name, event.target.value)} {...errorProps(name)} />
      {help && <p className="help-text">{help}</p>}
      {renderError(name)}
    </div>
  );

  return (
    <form onSubmit={handleSubmit} noValidate className="product-form">
      {formError && (
        <p className="alert-error" role="alert">
          {formError}
        </p>
      )}

      <div className="form-columns">
        <section className="card form-section">
          <h2>La robe</h2>

          <div className="field">
            <label htmlFor={`${formId}-name`}>Nom de la robe</label>
            <input id={`${formId}-name`} value={values.name} onChange={(event) => handleNameChange(event.target.value)} maxLength={120} required {...errorProps('name')} />
            {renderError('name')}
          </div>

          <div className="field">
            <label htmlFor={`${formId}-reference`}>Référence (facultatif)</label>
            <input
              id={`${formId}-reference`}
              value={values.reference}
              onChange={(event) => setValue('reference', event.target.value)}
              maxLength={20}
              autoCapitalize="characters"
              spellCheck={false}
              {...errorProps('reference')}
            />
            <p className="help-text">Visible sur la fiche et dans les messages : R001, R002…</p>
            {renderError('reference')}
          </div>

          <div className="field">
            <label htmlFor={`${formId}-category`}>Collection (facultatif)</label>
            <select id={`${formId}-category`} value={values.categoryId} onChange={(event) => setValue('categoryId', event.target.value)} {...errorProps('categoryId')}>
              <option value="">Aucune</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
            <p className="help-text">La robe apparaît dans la page de cette collection (Soirée, Au crochet…). Les collections se gèrent dans « Catégories ».</p>
            {renderError('categoryId')}
          </div>

          <div className="field">
            <label htmlFor={`${formId}-garment`}>Type de pièce</label>
            <select id={`${formId}-garment`} value={values.garment} onChange={(event) => setValue('garment', event.target.value as Garment)}>
              {GARMENTS.map((garment) => (
                <option key={garment} value={garment}>
                  {GARMENT_LABEL[garment]}
                </option>
              ))}
            </select>
            <p className="help-text">Robe, chemise ou ensemble : sert aux pastilles de la page collection et de l’accueil.</p>
          </div>

          <div className="field">
            <label htmlFor={`${formId}-color`}>Couleur de la pastille (facultatif)</label>
            <input id={`${formId}-color`} type="color" value={values.colorHex || '#1f6f43'} onChange={(event) => setValue('colorHex', event.target.value.toUpperCase())} aria-describedby={`${formId}-color-help`} />
            {values.colorHex && (
              <button type="button" className="btn btn-quiet" onClick={() => setValue('colorHex', '')}>
                Retirer la couleur
              </button>
            )}
            <p id={`${formId}-color-help`} className="help-text">
              Petite pastille affichée à côté du nom, comme sur les cartes de la collection.
            </p>
            {renderError('colorHex')}
          </div>

          <div className="field">
            <label htmlFor={`${formId}-slug`}>Lien de la page</label>
            <input
              id={`${formId}-slug`}
              value={values.slug}
              onChange={(event) => {
                setSlugEdited(true);
                setValue('slug', event.target.value);
              }}
              maxLength={80}
              autoCapitalize="none"
              spellCheck={false}
              {...errorProps('slug')}
            />
            <p className="help-text">
              Adresse : {dressPath(values.slug || '…')}
              {isEdit && initial.status !== 'DRAFT' && ' — si tu le changes, l’ancien lien redirige automatiquement vers le nouveau.'}
            </p>
            {renderError('slug')}
          </div>

          <div className="field">
            <label htmlFor={`${formId}-description`}>Description</label>
            <textarea id={`${formId}-description`} rows={5} value={values.description} onChange={(event) => setValue('description', event.target.value)} maxLength={5000} required {...errorProps('description')} />
            {renderError('description')}
          </div>

          <div className="field">
            <label htmlFor={`${formId}-occasions`}>Occasions (facultatif)</label>
            <textarea id={`${formId}-occasions`} rows={3} value={values.occasions} onChange={(event) => setValue('occasions', event.target.value)} {...errorProps('occasions')} />
            <p className="help-text">Une occasion par ligne : mariage, gala, anniversaire…</p>
            {renderError('occasions')}
          </div>

          <div className="field">
            <label htmlFor={`${formId}-care`}>Entretien et consignes (facultatif)</label>
            <textarea id={`${formId}-care`} rows={3} value={values.careInstructions} onChange={(event) => setValue('careInstructions', event.target.value)} maxLength={3000} {...errorProps('careInstructions')} />
            {renderError('careInstructions')}
          </div>
        </section>

        <section className="card form-section">
          <h2>Tarifs et caution</h2>
          <p className="help-text">Montants en FCFA. Un champ laissé vide s’affiche « à confirmer » : il n’est jamais compté comme 0.</p>
          {amountField('price24h', 'Prix pour 24 h', 'Location pour un événement, par tranche de 24 h.')}
          {amountField('pricePerExtraDay', 'Prix par 24 h supplémentaire (facultatif)', 'Sans ce prix, seules les locations de 24 h se réservent en ligne.')}
          {amountField('purchasePrice', 'Prix d’achat (facultatif)', 'Pour le bouton « Acheter ». Vide : « sur demande », Leno’o confirme le prix sur WhatsApp.')}
          {amountField('depositAmount', 'Caution', 'En général entre 30 000 et 50 000 FCFA selon la valeur de la robe. Tape 0 si elle n’en a pas.')}
          {amountField('replacementValue', 'Valeur de remplacement (facultatif)', 'Due en cas de perte. Jamais affichée sur le site.')}
          <h3>Photographes (facultatif)</h3>
          <p className="help-text">Les tarifs photographes serviront à l’ouverture de la page dédiée.</p>
          {amountField('pricePhotoShoot', 'Forfait shooting')}
          {amountField('pricePhotoHalfDay', 'Forfait demi-journée')}
          {amountField('pricePhotoExtraHour', 'Heure supplémentaire')}
        </section>

        <section className="card form-section">
          <h2>Exemplaires</h2>
          <p className="help-text">
            Un exemplaire est une pièce physique, avec sa taille et son propre calendrier. Pour proposer une autre taille, ajoute un exemplaire.
          </p>
          {fieldError('variants') && (
            <p className="field-error" role="alert">
              {fieldError('variants')}
            </p>
          )}

          <ul className="variant-list">
            {values.variants.map((variant, index) => {
              const base = `${formId}-variant-${variant.key}`;
              return (
                <li key={variant.key} className="variant-card">
                  <h3>
                    Exemplaire {index + 1}
                    {variant.size.trim() ? ` · taille ${variant.size.trim()}` : ''}
                  </h3>

                  <div className="field">
                    <label htmlFor={`${base}-size`}>Taille</label>
                    <input id={`${base}-size`} value={variant.size} onChange={(event) => patchVariant(variant.key, { size: event.target.value })} maxLength={30} placeholder="38, M, Standard…" />
                  </div>

                  <div className="field">
                    <label htmlFor={`${base}-measurements`}>Mesures en cm (facultatif)</label>
                    <textarea id={`${base}-measurements`} rows={3} value={variant.measurements} onChange={(event) => patchVariant(variant.key, { measurements: event.target.value })} />
                    <p className="help-text">Une mesure par ligne : poitrine: 92, taille: 70, hanches: 98, longueur: 140…</p>
                  </div>

                  <div className="field">
                    <label className="check-row">
                      <input type="checkbox" checked={variant.isAdjustable} onChange={(event) => patchVariant(variant.key, { isAdjustable: event.target.checked })} />
                      <span>Retouchable (ajustable à la cliente)</span>
                    </label>
                  </div>

                  <div className="field">
                    <label htmlFor={`${base}-buffer`}>Battement entre deux locations (heures)</label>
                    <input id={`${base}-buffer`} inputMode="numeric" value={variant.bufferHours} onChange={(event) => patchVariant(variant.key, { bufferHours: event.target.value })} aria-invalid={Boolean(fieldError(`variants.${index}.bufferHours`))} />
                    <p className="help-text">Temps de nettoyage et de repassage après le retour : la robe redevient louable ensuite. 24 h par défaut.</p>
                    {fieldError(`variants.${index}.bufferHours`) && <p className="field-error">{fieldError(`variants.${index}.bufferHours`)}</p>}
                  </div>

                  <div className="field">
                    <label htmlFor={`${base}-condition`}>État (facultatif)</label>
                    <input id={`${base}-condition`} value={variant.condition} onChange={(event) => patchVariant(variant.key, { condition: event.target.value })} maxLength={60} placeholder="Bon état, en confection…" />
                  </div>

                  <div className="field">
                    <label htmlFor={`${base}-notes`}>Notes internes (facultatif)</label>
                    <textarea id={`${base}-notes`} rows={2} value={variant.notes} onChange={(event) => patchVariant(variant.key, { notes: event.target.value })} maxLength={2000} />
                    <p className="help-text">Visibles par toi seule.</p>
                  </div>

                  <div className="field">
                    <label className="check-row">
                      <input type="checkbox" checked={variant.isActive} onChange={(event) => patchVariant(variant.key, { isActive: event.target.checked })} />
                      <span>Proposé à la location</span>
                    </label>
                  </div>

                  {variant.isUsed ? (
                    <p className="help-text">Cet exemplaire a déjà été réservé : il ne peut pas être supprimé, seulement désactivé.</p>
                  ) : (
                    <button type="button" className="btn btn-quiet" onClick={() => setValue('variants', values.variants.filter((candidate) => candidate.key !== variant.key))} disabled={isPending}>
                      Retirer cet exemplaire
                    </button>
                  )}
                </li>
              );
            })}
          </ul>

          <button type="button" className="btn btn-quiet" onClick={() => setValue('variants', [...values.variants, emptyVariant()])} disabled={isPending}>
            Ajouter un exemplaire
          </button>
        </section>

        <section className="card form-section">
          <h2>Photos</h2>
          <ImageUploader images={values.images} onChange={(update) => setValues((current) => ({ ...current, images: update(current.images) }))} defaultAlt={values.name.trim()} error={fieldError('images')} />
        </section>

        <section className="card form-section">
          <h2>Publication</h2>
          <fieldset className="field">
            <legend>Statut</legend>
            {PRODUCT_STATUSES.map((status) => (
              <label key={status} className="radio-row">
                <input type="radio" name={`${formId}-status`} checked={values.status === status} onChange={() => setValue('status', status)} />
                <span>
                  <strong>{PRODUCT_STATUS_LABELS[status]}</strong>
                  <span className="help-text"> {STATUS_HELP[status]}</span>
                </span>
              </label>
            ))}
            {renderError('status')}
          </fieldset>

          <div className="field">
            <label htmlFor={`${formId}-order`}>Ordre d’affichage</label>
            <input id={`${formId}-order`} inputMode="numeric" value={values.sortOrder} onChange={(event) => setValue('sortOrder', event.target.value)} {...errorProps('sortOrder')} />
            <p className="help-text">0 s’affiche en premier dans la collection.</p>
            {renderError('sortOrder')}
          </div>
        </section>

        <section className="card form-section">
          <h2>Référencement (facultatif)</h2>
          <p className="help-text">Si tu laisses vide, le site génère un titre et une description à partir du nom et de la description de la robe.</p>

          <div className="field">
            <label htmlFor={`${formId}-seo-title`}>Titre pour Google</label>
            <input id={`${formId}-seo-title`} value={values.seoTitle} onChange={(event) => setValue('seoTitle', event.target.value)} maxLength={70} {...errorProps('seoTitle')} />
            <p className="help-text">{values.seoTitle.length}/70 caractères</p>
            {renderError('seoTitle')}
          </div>

          <div className="field">
            <label htmlFor={`${formId}-meta`}>Description pour Google</label>
            <textarea id={`${formId}-meta`} rows={3} value={values.metaDescription} onChange={(event) => setValue('metaDescription', event.target.value)} maxLength={160} {...errorProps('metaDescription')} />
            <p className="help-text">{values.metaDescription.length}/160 caractères</p>
            {renderError('metaDescription')}
          </div>
        </section>
      </div>

      <div className="form-actions">
        <button className="btn" type="submit" disabled={isPending}>
          {isPending ? 'Enregistrement…' : isEdit ? 'Enregistrer les modifications' : 'Créer la robe'}
        </button>

        {isEdit && !confirmingDelete && (
          <button type="button" className="btn btn-quiet" onClick={() => setConfirmingDelete(true)} disabled={isPending}>
            Supprimer
          </button>
        )}
        {isEdit && confirmingDelete && (
          <span className="confirm-delete" role="group" aria-label="Confirmer la suppression">
            <span>Supprimer définitivement cette robe ?</span>
            <button type="button" className="btn btn-danger" onClick={handleDelete} disabled={isPending}>
              Oui, supprimer
            </button>
            <button type="button" className="btn btn-quiet" onClick={() => setConfirmingDelete(false)} disabled={isPending}>
              Annuler
            </button>
          </span>
        )}
      </div>
    </form>
  );
}
