// Liste d'attente : limites de débit (même esprit que le formulaire de contact).
export const WAITLIST_RATE_LIMITS = {
  perIp: { limit: 5, windowSeconds: 600 },
  perPhone: { limit: 3, windowSeconds: 3600 },
} as const;

/**
 * Liste d'attente FERMÉE depuis le 6 déc. 2026 (le teaser est abandonné, décision de Leno'o). Le code, la table et l'export restent en place,
 * dormants : `true` rouvre l'inscription (la route répond de nouveau, le formulaire existe toujours dans `WaitlistForm`).
 */
export const WAITLIST_OPEN = false;

export const ADMIN_WAITLIST_PATH = '/admin/liste-attente';
export const ADMIN_WAITLIST_EXPORT_PATH = '/api/v1/admin/waitlist/export';
