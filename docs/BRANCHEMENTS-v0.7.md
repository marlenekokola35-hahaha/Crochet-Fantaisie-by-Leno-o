# Branchements de la v0.7 (à faire chez vous)

> **État (v0.8)** : les sections 1 et 2 (teaser, demande de réservation) sont **faites** dans le projet (lot A) ; elles restent ci-dessous comme historique. Deux décisions du 7 déc. 2026 les ont modifiées : le GPS est **facultatif** (la constante s'appelle `DELIVERY_POSITION_REQUIRED`, à `false`, dans `constants/reservation.ts`), et la **commune** est un champ à part (`deliveryCommune`), pas `DeliveryZone`. **Reste à faire ici : la section 3 (scène vidéo) et la section 4.**

Cette livraison apporte des **modules prêts et testés**, mais elle ne contient ni la demande de réservation (`request.ts`, le modal `#reserver`), ni `schema.prisma`, ni l'accueil `(boutique)/page.tsx`, ni le pied de page. Les branchements ci-dessous sont donc des **propositions** à adapter aux noms réels de votre dépôt. Références : plan de modification (maj 8), étape 2, étape 5 « Maj 7 », étape 9 lots A et I.

## 1. Teaser désactivé (étape 2)

1. Dans l'accueil, retirer la branche « teaser » (celle qui s'active avec `NEXT_PUBLIC_RESERVATION_ENABLED=0`) et le message « Bientôt ».
2. Décider ce que fait `NEXT_PUBLIC_RESERVATION_ENABLED=0` ensuite. Proposition : il ferme seulement la réservation (les boutons « Réserver » deviennent un lien WhatsApp), le site restant visible.
3. Fermer `POST /api/v1/liste-attente` (réponse 404 ou 503) et retirer « Liste d'attente » de la navigation admin. **Ne pas supprimer** `WaitlistEntry` : pas de migration. S'il y a déjà des inscrites, exporter la liste d'abord.
4. Vérifier que ni les métadonnées, ni les textes, ni `docs/RECETTE-ET-LANCEMENT.md` ne parlent encore d'un teaser.
5. La mise en ligne attend l'**accueil complet** (photo du héros et textes de Leno'o).

## 2. Nom et prénom, commune, adresse précise, GPS (étape 5)

### 2.1 Schéma Prisma

```prisma
model Reservation {
  // ... champs existants
  deliveryLatitude   Float?   // bouton GPS ; la paire est complète ou absente
  deliveryLongitude  Float?
}
```

D'après `docs/ETAT-DU-PROJET.md`, la migration `init` n'est pas encore générée : ces champs y entrent directement. Si elle l'est déjà : `npx prisma migrate dev --name reservation_delivery_position`.

### 2.2 Schéma de la demande (`request.ts`)

```ts
import { deliveryPositionShape, fullNameField, refineDeliveryPosition } from '@/lib/validation/reservation-contact.schema';

// À valider : true = GPS obligatoire avant l'envoi ; false = repli « GPS manquant » (la demande part sans position).
const GPS_REQUIRED = true;

export const reservationRequestSchema = z
  .object({
    // ... champs existants (téléphone, commune / zone, adresse précise, e-mail facultatif)
    fullName: fullNameField, // remplace l'ancien champ : deux mots au moins, aucune migration
    ...deliveryPositionShape,
  })
  .superRefine((value, ctx) => refineDeliveryPosition(value, ctx, GPS_REQUIRED));
```

`refineDeliveryPosition` refuse toujours une position incomplète, hors bornes ou illisible ; seule l'absence totale dépend de `GPS_REQUIRED`.

### 2.3 Service (`reservations.service.ts`)

```ts
import { parseDeliveryPosition } from '@/lib/rental/delivery-position';

const gps = parseDeliveryPosition(input.deliveryLatitude, input.deliveryLongitude);
const position = gps.ok ? gps.position : null; // déjà validée par le schéma ; arrondie à six décimales

// dans le `data` de la création :
deliveryLatitude: position?.latitude ?? null,
deliveryLongitude: position?.longitude ?? null,
```

### 2.4 Formulaire (modal `#reserver`)

```tsx
import '@/styles/gps-button.css'; // ou à l'endroit où vous importez content-pages.css
import { GpsButton } from '@/components/reservation/GpsButton';
import type { DeliveryPosition } from '@/lib/rental/delivery-position';

const [position, setPosition] = useState<DeliveryPosition | null>(null);

<GpsButton value={position} onChange={setPosition} error={fieldErrors.deliveryLatitude} disabled={submitting} />

// à l'envoi :
deliveryLatitude: position?.latitude ?? null,
deliveryLongitude: position?.longitude ?? null,
```

Le bouton ne demande la position **qu'au clic**. Il s'affiche près du champ « adresse précise ». La liste « commune » reprend `DeliveryZone` (elle porte les frais de livraison, RM-36).

### 2.5 Ce qu'il ne faut jamais faire

- Afficher les coordonnées sur une page publique, dans le JSON-LD, dans l'analytique ou dans les journaux (`logger`).
- Les mettre dans un message WhatsApp envoyé à la cliente elle-même sans nécessité.

### 2.6 Côté admin et rétention

- Fiche réservation : lien « Ouvrir dans la carte » avec `mapsUrl(position)` ; sans position, pastille « GPS manquant ».
- Anonymisation de la rétention (`customer-data.service.ts`) : remettre `deliveryLatitude` et `deliveryLongitude` à `null`.
- Page de confidentialité : ajouter la finalité (livrer la robe) et le consentement par le clic. CDC §11, « Collectées » : ajouter la position.

### 2.7 Tests à ajouter chez vous

Refus d'un nom à un seul mot ; paire GPS incomplète ou hors bornes ; demande sans GPS refusée (si `GPS_REQUIRED`) ou acceptée (sinon) ; coordonnées absentes des pages publiques et du JSON-LD ; fixtures mises à jour dans le même commit (leçon 7.1).

## 3. Scène vidéo au scroll (lot I)

```tsx
import '@/styles/scroll-video.css';
import { ScrollVideo, type ScrollVideoBeat } from '@/components/landing/ScrollVideo';

// Textes provisoires (étapes du bloc 3, CDC §17.2) : à remplacer par ceux de Leno'o. Constante HORS du composant.
const STEPS: readonly ScrollVideoBeat[] = [
  { at: 0, title: 'Choisissez votre robe' },
  { at: 0.17, title: 'Vérifiez les dates' },
  { at: 0.34, title: 'Envoyez votre demande' },
  { at: 0.5, title: 'Confirmez et réglez' },
  { at: 0.67, title: 'Livraison et essayage' },
  { at: 0.84, title: 'Portez, puis retournez la robe' },
];

<ScrollVideo
  label="Comment fonctionne la location"
  poster="/video/robe-poster.jpg"
  sources={{ portrait: '/video/robe-9x16.mp4', landscape: '/video/robe-16x9.mp4' }}
  beats={STEPS}
  lengthVh={500}
/>
```

À placer à la place du bloc 3 de l'accueil. Tant que la vidéo n'existe pas, mettre seulement l'image de repli : la scène s'affiche en liste, sans animation. Fiche de la vidéo, encodage et politique de sécurité : `docs/VIDEO-SCROLL.md`.

## 4. Déploiement automatique des migrations

Voir `docs/DEPLOIEMENT-AUTOMATIQUE.md`.
