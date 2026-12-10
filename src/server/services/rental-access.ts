import { HttpError } from '@/server/http';

// Accès réservé à la propriétaire (CDC D-26, enum `AdminRole`). Les écrans de réglages et d'export contiennent des règles de prix et des données
// personnelles : une employée (rôle STAFF) n'y accède pas. Même principe que l'entrée « propriétaire seulement » de AdminNav.
// La garde d'authentification renvoie le compte connecté ; on ne suppose pas sa forme exacte (comme `actorIdOf`) : seul un rôle STAFF explicite
// est refusé. Si le dépôt a déjà `requireOwnerApi` / `requireOwnerPage`, on peut les utiliser à la place de ce fichier.

export function isStaffOnly(admin: unknown): boolean {
  return typeof admin === 'object' && admin !== null && (admin as { role?: unknown }).role === 'STAFF';
}

export function assertOwner(admin: unknown): void {
  if (isStaffOnly(admin)) throw new HttpError(403, 'FORBIDDEN', 'Cette action est réservée à la propriétaire du site.');
}
