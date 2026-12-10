import type { ReactNode } from 'react';
import { SettingsSubnav } from '@/components/admin/SettingsSubnav';

// Enveloppe commune des pages `/admin/parametres/**` : ajoute la sous-navigation. Ce layout ne protège rien : chaque page vérifie elle-même
// la connexion (`requireAdminPage`), comme partout dans le back-office.
export default function SettingsLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <SettingsSubnav />
      {children}
    </>
  );
}
