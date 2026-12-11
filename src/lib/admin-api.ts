// Contrat des routes /api/v1/admin côté navigateur : un composant appelle `adminApi.*`, jamais une URL.
import { deleteJson, postJson, putJson } from '@/lib/api-client';
import { ADMIN_ORDERS_API_PATH } from '@/lib/constants/admin-orders';
import { ADMIN_BLOCKS_API_PATH, ADMIN_CREATIONS_API_PATH, ADMIN_PAYMENT_NUMBERS_API_PATH, ADMIN_RENTAL_SETTINGS_API_PATH, ADMIN_RESERVATIONS_API_PATH } from '@/lib/constants/reservation-admin';
import { MONITORING_REFRESH_API_PATH } from '@/lib/constants/service-limits';
import type { UploadKind } from '@/lib/constants/images';
import type { DeliveryStatusValue } from '@/lib/constants/order-status';
import type { CategoryFormInput } from '@/lib/validation/category.schema';
import type { DeliveryNotesFormInput, DeliveryZoneFormInput } from '@/lib/validation/delivery-zone.schema';
import type { BlockPayload } from '@/lib/validation/block.schema';
import type { CreationActionPayload, CreationPayload } from '@/lib/validation/creation.schema';
import type { PaymentNumbersPayload } from '@/lib/validation/payment-numbers.schema';
import type { RentalSettingsPayload } from '@/lib/validation/rental-settings.schema';
import type { ServiceKey } from '@/lib/monitoring/metrics';
import type { DressFormInput } from '@/lib/validation/dress.schema';
import type { ReservationActionPayload } from '@/lib/validation/reservation-admin.schema';
import type { ProductFormInput } from '@/lib/validation/product.schema';
import type { StoreSettingsFormInput } from '@/lib/validation/settings.schema';
import type { DeliveryChangeResult, FeeResult, PaymentResult } from '@/server/services/orders-admin.service';
import type { ActionResult as ReservationActionResult } from '@/server/services/reservations-admin.service';

/** Ce que le navigateur envoie pour un paiement (la date et la note sont facultatives). */
export interface PaymentFormInput {
  kind: 'DEPOSIT' | 'BALANCE' | 'FULL' | 'REFUND';
  method: 'WAVE' | 'CASH' | 'OTHER';
  amount: number;
  receivedAt?: string;
  note?: string;
}

export interface UploadSignature {
  cloudName: string;
  apiKey: string;
  timestamp: number;
  folder: string;
  allowedFormats: string;
  /** Type de média signé : détermine l'adresse d'envoi chez Cloudinary (/image/upload ou /video/upload). */
  resourceType: UploadKind;
  signature: string;
}

/** Résultat de « Actualiser » : état de chaque service et nombre d'alertes créées (lot H). */
export interface MonitoringRefreshResult {
  collectedAt: string;
  services: { service: ServiceKey; state: 'ok' | 'partial' | 'not_configured' | 'error'; message: string | null }[];
  alertsCreated: number;
}

const BASE = '/api/v1/admin';

export const adminApi = {
  // Surveillance des services (écran /admin/infrastructure, propriétaire). La collecte interroge trois fournisseurs : on laisse 60 s.
  monitoring: {
    refresh: () => postJson<MonitoringRefreshResult>(MONITORING_REFRESH_API_PATH, {}, { timeoutMs: 60_000 }),
  },
  // Robes de location et leurs exemplaires (écran /admin/robes).
  dresses: {
    create: (input: DressFormInput) => postJson<{ id: string; slug: string }>(`${BASE}/robes`, input),
    update: (id: string, input: DressFormInput) => putJson<{ id: string; slug: string }>(`${BASE}/robes/${encodeURIComponent(id)}`, input),
    remove: (id: string) => deleteJson<Record<string, never>>(`${BASE}/robes/${encodeURIComponent(id)}`),
  },
  products: {
    create: (input: ProductFormInput) => postJson<{ id: string; slug: string }>(`${BASE}/products`, input),
    update: (id: string, input: ProductFormInput) => putJson<{ id: string; slug: string }>(`${BASE}/products/${encodeURIComponent(id)}`, input),
    remove: (id: string) => deleteJson<Record<string, never>>(`${BASE}/products/${encodeURIComponent(id)}`),
  },
  categories: {
    create: (input: CategoryFormInput) => postJson<{ id: string; slug: string }>(`${BASE}/categories`, input),
    update: (id: string, input: CategoryFormInput) => putJson<{ id: string; slug: string }>(`${BASE}/categories/${encodeURIComponent(id)}`, input),
    remove: (id: string) => deleteJson<Record<string, never>>(`${BASE}/categories/${encodeURIComponent(id)}`),
  },
  // Zones de livraison et textes de délais (écran /admin/livraison, propriétaire).
  deliveryZones: {
    create: (input: DeliveryZoneFormInput) => postJson<{ id: string }>(`${BASE}/delivery-zones`, input),
    update: (id: string, input: DeliveryZoneFormInput) => putJson<{ id: string }>(`${BASE}/delivery-zones/${encodeURIComponent(id)}`, input),
    remove: (id: string) => deleteJson<Record<string, never>>(`${BASE}/delivery-zones/${encodeURIComponent(id)}`),
  },
  deliveryNotes: {
    update: (input: DeliveryNotesFormInput) => putJson<Record<string, never>>(`${BASE}/delivery-notes`, input),
  },
  // Paramètres de la boutique (écran /admin/parametres, propriétaire).
  settings: {
    update: (input: StoreSettingsFormInput) => putJson<{ changed: number }>(`${BASE}/settings`, input),
  },
  orders: {
    resendEmail: (id: string, emailId: string) => postJson<{ queued: true }>(`${ADMIN_ORDERS_API_PATH}/${encodeURIComponent(id)}/emails/${encodeURIComponent(emailId)}/resend`),
    changeStatus: (id: string, status: DeliveryStatusValue, note?: string) =>
      postJson<DeliveryChangeResult>(`${ADMIN_ORDERS_API_PATH}/${encodeURIComponent(id)}/status`, { status, ...(note ? { note } : {}) }),
    recordPayment: (id: string, input: PaymentFormInput) => postJson<PaymentResult>(`${ADMIN_ORDERS_API_PATH}/${encodeURIComponent(id)}/payments`, input),
    voidPayment: (id: string, paymentId: string, reason: string) =>
      postJson<PaymentResult>(`${ADMIN_ORDERS_API_PATH}/${encodeURIComponent(id)}/payments/${encodeURIComponent(paymentId)}/void`, { reason }),
    setDeliveryFee: (id: string, fee: number) => putJson<FeeResult>(`${ADMIN_ORDERS_API_PATH}/${encodeURIComponent(id)}/delivery-fee`, { fee }),
    setNote: (id: string, note: string) => putJson<{ note: string | null }>(`${ADMIN_ORDERS_API_PATH}/${encodeURIComponent(id)}/note`, { note }),
  },
  // Location : une seule porte d'écriture par réservation (étape, paiement, annulation, contrôle photo, décompte…), le champ `action` choisit.
  reservations: {
    act: (id: string, action: ReservationActionPayload) => postJson<ReservationActionResult>(`${ADMIN_RESERVATIONS_API_PATH}/${encodeURIComponent(id)}/actions`, action),
    /** Relance un e-mail abandonné de la réservation (lot C). */
    resendEmail: (id: string, emailId: string) => postJson<{ queued: true }>(`${ADMIN_RESERVATIONS_API_PATH}/${encodeURIComponent(id)}/emails/${encodeURIComponent(emailId)}/resend`),
  },
  // Blocages manuels d'un exemplaire (écran /admin/calendrier).
  blocks: {
    create: (input: BlockPayload) => postJson<{ id: string }>(ADMIN_BLOCKS_API_PATH, input),
    release: (id: string) => deleteJson<Record<string, never>>(`${ADMIN_BLOCKS_API_PATH}/${encodeURIComponent(id)}`),
  },
  // Commandes de création (écran /admin/creations).
  creations: {
    create: (input: CreationPayload) => postJson<{ id: string; reference: string }>(ADMIN_CREATIONS_API_PATH, input),
    act: (id: string, action: CreationActionPayload) => postJson<{ reference: string; status: string }>(`${ADMIN_CREATIONS_API_PATH}/${encodeURIComponent(id)}/actions`, action),
  },
  // Numéros de paiement (Wave, Orange Money…) des messages WhatsApp : jamais publics (RM-26).
  paymentNumbers: {
    update: (input: PaymentNumbersPayload) => putJson<Record<string, never>>(ADMIN_PAYMENT_NUMBERS_API_PATH, input),
  },
  // Réglages de la location (pourcentages et délais) : écran /admin/parametres/location (étape 7).
  rentalSettings: {
    update: (input: RentalSettingsPayload) => putJson<{ changed: number }>(ADMIN_RENTAL_SETTINGS_API_PATH, input),
  },
  uploads: {
    sign: (kind: UploadKind = 'image') => postJson<UploadSignature>(`${BASE}/uploads/sign`, { kind }),
  },
};
