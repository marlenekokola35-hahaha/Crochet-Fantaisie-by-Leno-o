import type { ReactNode } from 'react';
import { LegalHeader } from '@/components/shop/LegalHeader';

/** Gabarit des pages publiques : même entête et mêmes marges que les pages légales. */
export function PageShell({ title, intro, kicker, children }: { title: string; intro?: string; kicker?: string; children: ReactNode }) {
  return (
    <div className="legal-page">
      <LegalHeader kicker={kicker} title={title} intro={intro} />
      <div className="legal-body">{children}</div>
    </div>
  );
}
