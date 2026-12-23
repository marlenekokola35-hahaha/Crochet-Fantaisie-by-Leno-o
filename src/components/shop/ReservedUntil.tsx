'use client';

import { useEffect, useState } from 'react';

/** Décompte jusqu’à la prochaine disponibilité (calculé après le montage). */
export function ReservedUntil({ iso }: { iso: string | null }) {
  const [left, setLeft] = useState<string | null>(null);
  useEffect(() => {
    if (!iso) return;
    const tick = () => {
      const s = Math.max(0, Math.floor((Date.parse(iso) - Date.now()) / 1000));
      setLeft(`${Math.floor(s / 86400)} j ${Math.floor(s / 3600) % 24} h ${Math.floor(s / 60) % 60} min ${s % 60} s`);
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [iso]);
  return <p className="dc__countdown">{left ? `Disponible dans ${left}` : 'Indisponible pour le moment'}</p>;
}
