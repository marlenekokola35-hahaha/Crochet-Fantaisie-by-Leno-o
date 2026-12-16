'use client';

import { useEffect, useRef } from 'react';
import { adminApi } from '@/lib/admin-api';
import { useAdminAction } from './use-admin-action';

/**
 * Ouvrir la fiche d'un message « Nouveau » le passe en « Lu », puis recharge la page : la pastille du menu baisse. Fait côté navigateur
 * (et non pendant l'affichage de la page) : un simple survol ou un préchargement du lien ne doit pas marquer un message comme lu.
 */
export function MessageOpener({ id, isNew }: { id: string; isNew: boolean }) {
  const action = useAdminAction((body: Parameters<typeof adminApi.messages.act>[1]) => adminApi.messages.act(id, body));
  const done = useRef(false);

  useEffect(() => {
    if (!isNew || done.current) return;
    done.current = true;
    void action.run({ action: 'read' });
    // `action.run` change à chaque rendu : la garde `done` évite un second appel.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isNew]);

  return null;
}
