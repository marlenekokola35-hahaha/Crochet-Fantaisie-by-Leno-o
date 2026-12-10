import { z } from 'zod';
import { EXPORT_FORMATS, EXPORT_SCOPES } from '@/lib/rental/desk/export';

// Paramètres d'adresse de l'export des réservations (CDC D-25, étape 7). La validité des dates (jour de calendrier réel, ordre, durée maximale)
// est vérifiée par `exportWindow` : le schéma ne fait que garantir la forme.

const day = (label: string) => z.string({ message: `${label} : choisis une date.` }).regex(/^\d{4}-\d{2}-\d{2}$/, `${label} : date invalide.`);

export const exportQuerySchema = z.object({
  from: day('Date de début'),
  to: day('Date de fin'),
  scope: z.enum(EXPORT_SCOPES, { message: 'Choisis les réservations à inclure.' }).default('active'),
  format: z.enum(EXPORT_FORMATS, { message: 'Choisis Excel ou PDF.' }),
});

export type ExportQuery = z.output<typeof exportQuerySchema>;
