'use client';

import { usePathname } from 'next/navigation';

/**
 * Bouton WhatsApp flottant (en bas à droite). Retiré de la page d'accueil (14 déc. 2026) : la landing page a déjà ses propres appels
 * à l'écrire (introduction, appel à l'action, contact). Il reste sur les autres pages.
 */
export function WhatsappFloat({ href }: { href: string }) {
  if (usePathname() === '/') return null;
  return (
    <a className="wa-float" href={href} target="_blank" rel="noopener noreferrer" data-track="whatsapp_page" aria-label="Écrire sur WhatsApp">
      WhatsApp
    </a>
  );
}
