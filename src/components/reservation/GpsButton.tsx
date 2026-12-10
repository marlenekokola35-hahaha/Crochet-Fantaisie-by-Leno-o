'use client';

import { useEffect, useId, useRef, useState } from 'react';

import {
  type DeliveryPosition,
  formatPositionForDisplay,
  geolocationErrorMessage,
  mapsUrl,
  parseDeliveryPosition,
} from '@/lib/rental/delivery-position';

// Bouton « Utiliser ma position » de la demande de réservation (plan maj 8, étape 5 « Maj 7 »).
// - la position n'est demandée QU'AU CLIC, jamais au chargement de la page ;
// - sur ordinateur la position est approximative : le bouton sert surtout sur téléphone ;
// - styles : src/styles/gps-button.css (à importer une fois, comme les autres feuilles du site).

export interface GpsButtonProps {
  /** Identifiant du bouton (étiquette du champ, focus sur erreur). */
  id?: string | undefined;
  /** Position déjà capturée (null tant que la cliente n'a pas appuyé). */
  value: DeliveryPosition | null;
  onChange: (position: DeliveryPosition | null) => void;
  /** Erreur de validation venue du formulaire (par exemple « GPS exigé avant l'envoi »). */
  error?: string;
  disabled?: boolean;
}

type Status = 'idle' | 'loading' | 'error';

const OPTIONS: PositionOptions = { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 };

export function GpsButton({ id, value, onChange, error, disabled = false }: GpsButtonProps) {
  const [status, setStatus] = useState<Status>('idle');
  const [message, setMessage] = useState('');
  const mounted = useRef(true);
  const hintId = useId();

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  function fail(text: string) {
    if (!mounted.current) return;
    setStatus('error');
    setMessage(text);
  }

  function capture() {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      fail("Votre appareil ne permet pas de capturer la position. Indiquez précisément votre adresse.");
      return;
    }
    if (typeof window !== 'undefined' && window.isSecureContext === false) {
      fail("La position n'est disponible que sur une page sécurisée (https).");
      return;
    }
    setStatus('loading');
    setMessage('');
    navigator.geolocation.getCurrentPosition(
      (result) => {
        const parsed = parseDeliveryPosition(result.coords.latitude, result.coords.longitude);
        if (!parsed.ok || parsed.position === null) {
          fail(geolocationErrorMessage(undefined));
          return;
        }
        if (!mounted.current) return;
        setStatus('idle');
        setMessage('');
        onChange(parsed.position);
      },
      (failure) => fail(geolocationErrorMessage(failure.code)),
      OPTIONS,
    );
  }

  function clear() {
    setStatus('idle');
    setMessage('');
    onChange(null);
  }

  const loading = status === 'loading';

  return (
    <div className="cf-gps" data-status={loading ? 'loading' : value ? 'ok' : status}>
      <div className="cf-gps__row">
        <button
          id={id}
          type="button"
          className="cf-gps__button"
          onClick={capture}
          disabled={disabled || loading}
          aria-describedby={hintId}
        >
          {loading ? 'Recherche de la position…' : value ? 'Refaire ma position' : 'Utiliser ma position'}
        </button>
        {value ? (
          <button type="button" className="cf-gps__clear" onClick={clear} disabled={disabled}>
            Effacer
          </button>
        ) : null}
      </div>

      <p id={hintId} className="cf-gps__hint">
        Un appui suffit. Votre position sert uniquement à retrouver votre adresse pour la livraison ; elle n'est jamais
        affichée publiquement.
      </p>

      <p className="cf-gps__status" role="status" aria-live="polite">
        {value ? `Position enregistrée (${formatPositionForDisplay(value)}).` : message}
      </p>

      {value ? (
        <a className="cf-gps__map" href={mapsUrl(value)} target="_blank" rel="noopener noreferrer">
          Vérifier sur la carte
        </a>
      ) : null}

      {error ? (
        <p className="cf-gps__error" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
