'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { countdownTo } from '@/lib/rental/current-availability';

const pad = (value: number): string => String(value).padStart(2, '0');

/**
 * Décompte jusqu'à la remise en disponibilité d'une robe réservée : jours, heures, minutes, secondes. Le premier rendu part de l'heure du serveur
 * (aucun écart d'hydratation), puis l'horloge du téléphone prend le relais chaque seconde (chaque minute avec « réduire les animations »).
 * À zéro, la page se recharge : la robe repasse en « disponible ». Les lecteurs d'écran lisent la date (pas de lecture à chaque seconde).
 */
export function Countdown({ targetIso, nowIso }: { targetIso: string; nowIso: string }) {
  const router = useRouter();
  const target = useRef(new Date(targetIso));
  const offset = useRef(new Date(nowIso).getTime() - Date.now());
  const [now, setNow] = useState(() => new Date(nowIso));

  useEffect(() => {
    target.current = new Date(targetIso);
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const tick = () => setNow(new Date(Date.now() + offset.current));
    tick();
    const id = window.setInterval(tick, reduced ? 60_000 : 1000);
    return () => window.clearInterval(id);
  }, [targetIso]);

  const left = countdownTo(target.current, now);

  useEffect(() => {
    if (left.done) router.refresh();
  }, [left.done, router]);

  return (
    <div className="cdn" aria-label="Temps restant avant la remise en disponibilité" role="timer" aria-live="off">
      {[
        { value: String(left.days), label: 'j' },
        { value: pad(left.hours), label: 'h' },
        { value: pad(left.minutes), label: 'min' },
        { value: pad(left.seconds), label: 's' },
      ].map((part) => (
        <span key={part.label} className="cdn__part">
          <span className="cdn__value" aria-hidden="true">
            {part.value}
          </span>
          <span className="cdn__label" aria-hidden="true">
            {part.label}
          </span>
        </span>
      ))}
    </div>
  );
}
