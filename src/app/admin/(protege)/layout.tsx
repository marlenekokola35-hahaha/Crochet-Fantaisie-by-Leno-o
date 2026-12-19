import type { Metadata } from 'next';
import { AdminShell } from '@/components/admin/AdminShell';
import { FEEDBACK_ADMIN_PATH } from '@/lib/constants/feedback';
import { ADMIN_MESSAGES_PATH } from '@/lib/constants/messages';
import { requireAdminPage } from '@/server/auth/guards';
import { countNewContactMessages } from '@/server/services/contact-messages.service';
import { countNewFeedback } from '@/server/services/feedback.service';
import { AdminAccount } from './AdminAccount';
import { LogoutButton } from './LogoutButton';

export const metadata: Metadata = { robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

/**
 * Coque du back-office. Ordinateur : barre latérale (façon E-Carnet, repliable) + contenu. Téléphone et tablette : en-tête de la
 * landing (logo, bouton « Boutique », compte) et barre de navigation flottante en bas. Le rendu est dans AdminShell ; les styles
 * dans styles/admin.css.
 */
export default async function ProtectedAdminLayout({ children }: { children: React.ReactNode }) {
  // Vérification réelle de la session : le middleware ne fait qu'un tri rapide.
  const admin = await requireAdminPage();
  const isOwner = admin.role === 'OWNER';
  const initial = admin.name.trim().charAt(0) || '?';
  // Pastille du menu : messages « Nouveau ». Le compteur ne lève jamais d'erreur (0 si la base ne répond pas).
  const [newMessages, newFeedback] = await Promise.all([countNewContactMessages(), countNewFeedback()]);
  const badges = { [ADMIN_MESSAGES_PATH]: newMessages, [FEEDBACK_ADMIN_PATH]: newFeedback };

  return (
    <AdminShell isOwner={isOwner} badges={badges} name={admin.name} initial={initial} sidebarAccount={<AdminAccount name={admin.name} isOwner={isOwner} />} sheetAccount={<AdminAccount name={admin.name} isOwner={isOwner} variant="drawer" />} sheetFoot={<LogoutButton />}>
      {children}
    </AdminShell>
  );
}
