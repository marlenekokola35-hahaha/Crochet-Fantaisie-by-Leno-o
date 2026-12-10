'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { ApiFieldErrors, ApiResult } from '@/lib/api-result';

/**
 * Envoie une action du back-office puis recharge la page serveur : l'écran affiche toujours ce que le serveur a réellement enregistré
 * (statuts recalculés comprise), jamais ce que le navigateur croit avoir fait. Les erreurs du serveur (règle métier, champ invalide) sont
 * gardées pour être affichées sous le formulaire.
 */
export function useAdminAction<Body>(send: (body: Body) => Promise<ApiResult<unknown>>) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<ApiFieldErrors>({});

  async function run(body: Body): Promise<boolean> {
    setPending(true);
    setError(null);
    setFields({});
    const result = await send(body);
    setPending(false);
    if (!result.ok) {
      setError(result.error.message);
      setFields(result.error.fields ?? {});
      return false;
    }
    router.refresh();
    return true;
  }

  const reset = (): void => {
    setError(null);
    setFields({});
  };

  return { run, pending, error, fields, reset, fieldError: (key: string): string | undefined => fields[key]?.[0] };
}
