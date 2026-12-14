'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

type Kind = 'order' | 'reservation' | 'creation' | 'customer';
const ICON = (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
    <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" />
  </svg>
);

function useTrash(kind: Kind, restore: boolean) {
  const router = useRouter();
  return async (ids: string[], purge = false) => {
    if (ids.length === 0) return;
    const confirmed = purge
      ? window.prompt(`Suppression DÉFINITIVE de ${ids.length} élément(s), paiements compris. Impossible à annuler. Tape SUPPRIMER pour confirmer.`) === 'SUPPRIMER'
      : window.confirm(restore ? `Restaurer ${ids.length} élément(s) ?` : `Mettre ${ids.length} élément(s) à la corbeille ?`);
    if (!confirmed) return;
    const response = await fetch('/api/v1/admin/corbeille', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ kind, ids, trashed: !restore, purge }) }).catch(() => null);
    const json = await response?.json().catch(() => null);
    if (!response?.ok) window.alert(json?.error?.message ?? 'Action impossible (réservée au propriétaire).');
    else if ((json?.data?.refused ?? 0) > 0) window.alert(purge ? `${json.data.refused} élément(s) gardé(s) : supprime d’abord leurs dossiers.` : `${json.data.refused} élément(s) en cours gardé(s) : termine ou annule-les d’abord.`);
    router.refresh();
  };
}

const boxes = (kind: Kind) => Array.from(document.querySelectorAll<HTMLInputElement>(`input[data-trash="${kind}"]`));

export function TrashRow({ kind, id, restore = false }: { kind: Kind; id: string; restore?: boolean }) {
  const run = useTrash(kind, restore);
  return (
    <span className="trash-row">
      <input type="checkbox" data-trash={kind} value={id} aria-label="Sélectionner" />
      <button type="button" onClick={() => run([id])} aria-label={restore ? 'Restaurer' : 'Mettre à la corbeille'}>
        {restore ? '↺' : ICON}
      </button>
      {restore ? (
        <button type="button" onClick={() => run([id], true)} aria-label="Supprimer définitivement">
          {ICON}
        </button>
      ) : null}
    </span>
  );
}

export function TrashBar({ kind, restore = false }: { kind: Kind; restore?: boolean }) {
  const run = useTrash(kind, restore);
  const [all, setAll] = useState(false);
  return (
    <div className="trash-bar">
      <label>
        <input type="checkbox" checked={all} onChange={(event) => { setAll(event.target.checked); boxes(kind).forEach((box) => { box.checked = event.target.checked; }); }} /> Tout cocher
      </label>
      <button type="button" onClick={() => run(boxes(kind).filter((box) => box.checked).map((box) => box.value))}>
        {restore ? 'Restaurer la sélection' : 'Supprimer la sélection'}
      </button>
      {restore ? (
        <button type="button" onClick={() => run(boxes(kind).filter((box) => box.checked).map((box) => box.value), true)}>
          Supprimer définitivement
        </button>
      ) : null}
      {restore ? null : <Link href="/admin/corbeille">Voir la corbeille</Link>}
    </div>
  );
}
