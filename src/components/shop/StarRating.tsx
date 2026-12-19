'use client';

import { useId } from 'react';
import { FEEDBACK_TEXT as T } from '@/content/feedback';
import { FEEDBACK_RATING } from '@/lib/constants/feedback';
import { ratingName } from '@/lib/shop/feedback';

interface StarRatingProps {
  legend: string;
  hint?: string;
  value: number | null;
  onChange: (value: number | null) => void;
  /** Note facultative : un lien permet de la retirer. */
  clearable?: boolean;
  error?: string | undefined;
  /** Identifiant du groupe (pour y poser le focus quand la note manque). */
  id?: string;
}

/** Choix d'une note de 1 à 5 : de vrais boutons radio (clavier : flèches), habillés en étoiles. Une étoile cochée allume aussi celles d'avant. */
export function StarRating({ legend, hint, value, onChange, clearable = false, error, id }: StarRatingProps) {
  const name = useId();
  const hintId = `${name}-hint`;
  const errorId = `${name}-error`;
  const values = Array.from({ length: FEEDBACK_RATING.max }, (_, index) => index + 1);
  return (
    <fieldset id={id} tabIndex={-1} className="fb-rating" aria-describedby={[hint ? hintId : '', error ? errorId : ''].filter(Boolean).join(' ') || undefined}>
      <legend>{legend}</legend>
      {hint && (
        <p id={hintId} className="fb-rating__hint">
          {hint}
        </p>
      )}
      <div className="fb-rating__stars">
        {values.map((star) => (
          <label key={star} className={`fb-star${value !== null && star <= value ? ' is-on' : ''}`}>
            <input type="radio" name={name} value={star} checked={value === star} onChange={() => onChange(star)} aria-label={T.starsOf(star)} />
            <span aria-hidden="true">★</span>
          </label>
        ))}
        <span className="fb-rating__name" aria-live="polite">
          {ratingName(value)}
        </span>
        {clearable && value !== null && (
          <button type="button" className="fb-rating__clear" onClick={() => onChange(null)}>
            {T.removeRating}
          </button>
        )}
      </div>
      {error && (
        <p id={errorId} className="cx__error" role="alert">
          {error}
        </p>
      )}
    </fieldset>
  );
}
