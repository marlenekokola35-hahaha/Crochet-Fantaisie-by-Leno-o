# Plan de modification du code — de Meëra Kinks à Crochet Fantaisie

| | |
|---|---|
| **Base** | `boutique-4.zip` (Meëra Kinks) : Next.js 14.2, Prisma 5.22, Neon, Cloudinary, Resend, Vercel |
| **Cible** | Crochet Fantaisie by Leno'o : location de robes (2027), **sans teaser** (maj 7) |
| **Réserve de briques** | `boutique-14.zip` (Meëra Kinks, **projet terminé** : on n'y modifie plus rien, on copie des briques dans `crochet-fantaisie`) |
| **Référence** | `cahier_des_charges_crochet_fantaisie_v1_11.md` (les codes D-, P-, RM- renvoient à ce document ; à passer en v1.12 avec cette mise à jour, leçon 7.5) |
| **Date** | 7 décembre 2026 (**maj 11** : lot B fait côté code ; **maj 10** : lot A fait ; **maj 9** : décisions de Leno'o, relevé du projet complet ; **maj 8** : caution et paiements, accueil immersif, infrastructures, déploiement automatique ; **maj 7** : teaser et demande de réservation ; étape 8 commencée ; étape 7 livrée ; étape 6 livrée le 5 déc. ; étapes 3 et 5 livrées le 30 nov.) |

**Avancement au 7 déc. 2026 (v0.7, projet complet de 603 fichiers).** Étapes **0 à 4 faites**, étape **5 faite en mode événement**, **étape 6 faite** (back-office des réservations et commandes de création), **étape 7 faite** (réglages de la location, exports Excel et PDF, tâche d'expiration) ; **étape 8 commencée** (six pages de contenu, référencement local, dossier de recette et de lancement ; restent l'accueil complet, le branchement du menu, du pied de page et du plan du site, Google Business Profile, la recette et la mise en ligne). Chaque étape ci-dessous porte une ligne **État**. Schémas des parcours : `docs/flows/`. Détail de la vérification : `docs/ETAT-DU-PROJET.md`. Le **lot A est fait** (v0.8 : nom complet, commune puis quartier, GPS facultatif, teaser retiré) ; le **lot B est fait côté code** (v0.9 : paiement en ligne de l'acompte par SasPay, à essayer en bac à sable) ; la scène vidéo n'est toujours pas branchée ; `prisma/migrations` et `/api/cron/daily` n'existent pas encore.

**Décisions du 6 déc. 2026 (maj 7).** On travaille dans **By Leno'o** ; Meëra est terminé et ne sert que de réserve de code.

1. **Teaser désactivé.** Plus de page « Bientôt » ni de liste d'attente affichée : `/` est l'accueil complet (P-18). Le code de la liste d'attente (`WaitlistEntry`, route, écran admin) reste en place, dormant : rien à supprimer, rien à migrer. Conséquence : l'accueil complet devient le préalable à **toute** mise en ligne ; il attend toujours la photo du héros et les textes (CDC §14.1-30).
2. **Demande de réservation révisée** : nom et prénom complets, téléphone, commune, adresse précise et **bouton GPS** (latitude et longitude) à renseigner **avant** l'envoi de la demande, donc avant que la robe soit « Réservée ». L'e-mail reste facultatif (étape 5, « Maj 7 »).
3. **Caution en main propre** : elle ne passe pas par le paiement en ligne (§6 ; précisé en maj 8, point 5).
4. **Briques de Meëra ajoutées au périmètre** : promotions, e-mails d'événements (Resend), analytique, vidéos et liens YouTube / TikTok, newsletter, paiement en ligne SasPay (si possible). Voir §3.6 et l'étape 9.

**Suite du 6 déc. 2026 (maj 8).**

5. **Paiement et caution.** La vendeuse demande un montant à la réservation (l'acompte, signe de sérieux de la demande). La cliente paie en ligne **l'acompte** de sa réservation (précisé en maj 9, point 7) ; pour un **achat d'article** (V2), la totalité avec les frais de livraison ou d'expédition. La **caution est à part** : elle la remet **en main propre à la remise de la robe** et la **reprend en main propre quand elle rapporte la robe**, à la fin de la réservation. Jamais par le paiement en ligne.
6. **Accueil immersif** : une vidéo pilotée par le scroll. Emplacement proposé : le bloc 3, « Comment fonctionne la location ? » (lot I).
7. **Pied de page** : inscription à la newsletter (lot F).
8. **Infrastructures** : la page de surveillance des services de Meëra est reprise dans l'admin (Neon, Cloudinary, Resend), **sans la carte Vercel** dont l'usage est introuvable sur le plan Hobby (lot H).
9. **Déploiement** : `vercel.json` lance les migrations automatiquement en production, comme chez Meëra (étape 9, « Déploiement automatique »).
10. **Hébergement** : Hobby confirmé « pour le moment » le 7 déc. (maj 9, point 9, **avec une correction** : Vercel réserve Hobby à l'usage non commercial) ; sur Hobby, une seule tâche planifiée par jour.

**Décisions de Leno'o du 7 déc. 2026 (maj 9).** Réponses aux dix points ouverts de la maj 8 ; deux restent sans réponse.

| # | Point | Décision |
|---|---|---|
| 1 | Caution | **En main propre.** Pour réserver, **seul l'acompte** est payé : plus d'échéance de caution avant la remise |
| 2 | Retour de la robe | **La cliente la rapporte elle-même** |
| 3 | Commune ou quartier | **Les deux** : deux niveaux |
| 4 | GPS | **Facultatif** (repli « GPS manquant ») |
| 5 | Nom et prénom | **Un seul champ**, complet |
| 6 | `RESERVATION_ENABLED=0` | **Sans réponse** : proposition retenue par défaut (ferme seulement la réservation) |
| 7 | Paiement en ligne | **Acompte** pour les réservations ; pour un **achat d'article**, paiement en ligne **avec les frais de livraison ou d'expédition**, pour livrer ou expédier ensuite |
| 8 | Frais SasPay | **Déduits** : la cliente paie le montant affiché |
| 9 | Hébergement | **Hobby pour le moment**, Pro « quand le flux sera considérable » : **à corriger**, la règle de Vercel porte sur l'usage commercial, pas sur le trafic (étape 9, « Hébergement ») |
| 10 | Paiement tardif après expiration | **Sans réponse** : proposition retenue par défaut (ligne créée, alerte « à rembourser ») |

Conséquence : le **lot A est débloqué** (points 3, 4 et 5), et le lot B est cadré (points 1, 7 et 8). Le projet complet (7 déc.) montre aussi que `vercel.json` lance **déjà** les migrations en production ; ce qui manque est le dossier `prisma/migrations`.

**Légende.** ✅ garder tel quel · 🔁 adapter · ❌ retirer · 💤 garder désactivé pour la V2 · 🔶 nouveau · Taille : S (quelques heures), M (une à deux journées), L (plusieurs journées)

---

## 1. Verdict

**Oui, Meëra fournit tout le socle.** Authentification et back-office, upload Cloudinary, catalogue avec variantes et slugs, modals, en-tête et pied de page, WhatsApp prérempli, paiements par lignes avec statut calculé, journal des statuts, PDF figé, export Excel, analytique avec consentement, pages légales, SEO, limitation de débit, idempotence, tests et contrôle visuel : tout cela existe et se recolore ou se renomme.

**Ce qui est vraiment neuf, c'est le moteur de location** : calendrier par exemplaire avec contrainte anti-chevauchement, tarifs à la durée, caution séparée des revenus, annulation et retard calculés, contrôle photo au départ et au retour, contrat PDF. C'est là que va l'essentiel du temps de développement.

Le panier et les commandes de Meëra ne servent pas en V1 (seules les robes en location sont visibles à l'ouverture, D-03), mais ils couvrent presque entièrement les ventes crochet et accessoires de la V2 : on les garde **désactivés** plutôt que de les supprimer.

---

## 2. Étape 0 — Préparer le dépôt (S)

1. Créer un **nouveau dépôt** `crochet-fantaisie` à partir d'une copie de `boutique-4` (pas un fork lié : les deux projets vont diverger).
2. **Ne pas copier** : `.env` (présent dans l'archive Meëra, à ne jamais réutiliser ni zipper), `tsconfig.tsbuildinfo`, le fichier parasite `jj#U00e9`, `Cahier_des_charges_MAJ_v3_0.md`, `RAPPORT_MODIFICATIONS.md`, `MANIFEST.txt`, `TODO.md`, les anciens cahiers de `docs/`.
3. Repartir de `.env.example`, avec de **nouveaux comptes au nom de la cliente** (Neon, Cloudinary, Vercel ; Resend si activé). Aucune clé de Meëra n'est réutilisée.
4. **Repartir d'un historique de migrations neuf** : supprimer `prisma/migrations/`, adapter `schema.prisma` (§5), générer une migration initiale unique, puis ajouter à la main la migration SQL de la contrainte d'exclusion (CDC §9.3). Les migrations de Meëra (`store_name_meera_kinks`…) n'ont pas de sens sur une base neuve.
5. Mettre `package.json` à jour : nom, description ; **retirer `three` et `@types/three`**.
6. Rechercher et remplacer les mentions de marque : `Meëra`, `Meera`, `meera`, `Kinks` dans `src/content`, `src/lib/constants/store.ts`, `seo.ts`, `legal-*.ts`, `README.md`, le seed et les tests.
7. Vérifier que `npm test`, `tsc --noEmit` et `npm run build` passent **avant** toute modification fonctionnelle : c'est la ligne de base.

---

## 3. Inventaire des briques

### 3.1 Socle à garder ✅

| Brique | Fichiers Meëra | Remarque |
|---|---|---|
| Auth admin et sessions | `src/server/auth*`, `api/v1/admin/auth/*`, `admin/login`, `mot-de-passe`, `ChangePasswordForm`, modèles `AdminUser`, `AdminSession` | Compte unique de Leno'o (D-26) |
| Audit | `audit.service.ts`, `AdminAuditLog`, `constants/audit.ts` | Ajouter les actions de réservation |
| Limitation de débit | `rate-limit.ts`, `rate-limit.sql.ts`, `RateLimitBucket` | Appliquer à réservation et liste d'attente |
| Upload d'images | `cloudinary.ts`, `cloudinary-*.ts`, `api/v1/admin/uploads/sign`, `ImageUploader.tsx` | Réutilisé aussi pour les photos de contrôle |
| Analytique | `analytics*.ts`, `api/v1/track/*`, `AnalyticsTracker`, `ConsentGatedAnalytics`, `CookieBanner`, `CookieChoice`, `useConsent`, `consent.ts`, `admin/analytics`, `UtmLinkBuilder` | D-27 |
| Contact | `ContactForm`, `contact.service.ts`, `contact-email.ts`, `api/v1/contact`, `resend.ts` | Interrupteur `CONTACT_FORM_ENABLED` déjà présent |
| Emails | `notifications.service.ts`, `email-templates.ts`, `EmailNotification`, `api/cron/send-emails` | Facultatif (P-06) ; templates à réécrire |
| Rétention et anonymisation | `retention.ts`, `api/cron/retention`, `customer-data.service.ts`, `AnonymizeCustomerForm`, `donnees-clients` | Étendre aux réservations et aux mensurations |
| Utilitaires | `money.ts`, `phone.ts`, `PhoneInput`, `env.ts`, `api-result.ts`, `api-client.ts`, `admin-api.ts`, `admin-format.ts`, `slug.ts`, `Pagination`, `EmptyState` | Sans changement |
| SEO technique | `robots.ts`, `sitemap.ts`, `seo.ts`, `JsonLd.tsx`, `slug-redirects.service.ts`, `SlugRedirect` | Fusionner `json-ld.ts` et `product-json-ld.ts` (doublon connu de Meëra) |
| Sécurité | `config/security-headers.*`, `next.config.mjs` | Garder le refus de `E2E_FAKE_DATA` en production |
| Tests | `vitest`, `e2e/visual-check.mjs`, `e2e/fixtures.ts` | Retirer `game-check`, `burst-sheet`, `pots-sheet` |

### 3.2 À adapter 🔁

| Brique Meëra | Devient | Fichiers | Taille |
|---|---|---|---|
| Design tokens et polices | DA vert, or, ivoire ; Cormorant / Manrope (CDC §4) | `tokens.css`, `globals.css`, `titles.css`, `ui.css`, `app/layout.tsx` | S |
| Modals à rideaux | Recolorés, plus lents (P-12) | `CurtainModal`, `MenuModal`, `ModalLink`, `ModalRouteSync`, `useModal`, `modal-state.ts`, `motion.ts` | S |
| En-tête, pied de page | Logo CF, réseaux, filigrane CROCHET FANTAISIE, sans mini-jeu ; header translucide et menu plein écran (CDC §17.1) | `Header`, `Footer`, `FooterCredit`, `SocialIcons`, `socials.ts` | S |
| Bannière cookies | Panneau du bas : Accepter, Refuser, Voir les préférences, liens légaux (CDC §4.8) | `CookieBanner`, `CookieChoice` | S |
| Landing | Hero (photo plein écran, filigrane « By Leno'o », intro de marque), collection avec slider « Les plus demandées » (4 s), comment ça marche, occasions, aperçus photographes et sur mesure, galerie (si photos réelles), FAQ, appel final (CDC §17.2, P-18) ; **maj 7** : bannière de promotion, hero vidéo ou lien ; **maj 8** : scène vidéo pilotée par le scroll à la place du bloc 3 (lot I), inscription à la newsletter dans le pied de page (lot F) | `(boutique)/page.tsx`, `LandingSections`, `landing.ts`, `faq.ts`, `sections.ts` | M |
| Produit + variantes | **Modèle de robe + exemplaires** (tailles, mesures, ajustable, battement) et tarifs de location | `Product`, `ProductVariant`, `products.service.ts`, `product.schema.ts`, `ProductForm.tsx`, `admin/produits/*` → `admin/robes/*` | M |
| Fiche produit | **Fiche robe** : galerie, tarifs, caution, calendrier, réserver, essayage à domicile | `produit/[slug]` → `robe/[slug]`, `ProductGallery`, `ProductImage`, `product-display.ts`, `product-page.ts` | M |
| Catégories | Catégories par **type de pièce** ; le genre passe par `Product.audience` (P-17). Un seul niveau visible en V1, ouverture en V2 par interrupteur | `Category`, `categories.service.ts`, `CategoriesManager` | S |
| Devis panier | **Devis de réservation** (durée, photographe, acompte, caution, échéances) | `quote.service.ts`, `pricing.ts`, `api/v1/cart/quote` → `api/v1/reservations/devis` | M |
| Création de commande | **Création de réservation** : transaction, occupations, conflit 409, idempotence | `orders.service.ts` → `reservations.service.ts`, `order.schema.ts`, `api/v1/orders` → `api/v1/reservations` | L |
| Référence de commande | `LOC-XXXXXX` | `order-reference.ts` | S |
| Formulaire de commande | Formulaire de réservation (dates, type, occasion, sur mesure, livraison Bouaké, cases) | `CheckoutForm`, `CheckoutModal`, `checkout-form.ts` | M |
| Confirmation | Confirmation de réservation + WhatsApp prérempli | `ConfirmationModal`, `OrderConfirmation`, `confirmed-order.ts`, `commande/confirmation` → `reservation/confirmation`, `whatsapp.ts`, `order-message.ts` | S |
| Paiements par lignes | **Paiements de réservation** : nouveaux types (acompte, solde, caution, retenue, pénalité, essayage, remboursement) et modes (Wave, Orange Money, MTN, Moov, espèces) ; caution exclue du CA | `payments.ts`, `order-amounts.ts`, `PaymentPanel`, `api/v1/admin/orders/[id]/payments/*` | M |
| Statuts et journal | Statuts de réservation et de caution | `order-status.ts`, `order-admin.ts`, `OrderBadges`, `OrderActions`, `OrderSideForms`, `orders-admin.service.ts`, `OrderStatusHistory` | M |
| Admin commandes | Admin réservations (liste, fiche, notes) | `admin/commandes/*` → `admin/reservations/*`, `admin-orders.ts` | M |
| Reçu PDF figé | **Contrat de location PDF** (RM-38) | `pdf.ts`, `receipt-pdf.service.ts`, `receipt.service.ts`, `receipt.ts`, `api/v1/admin/orders/[id]/receipt` | M |
| Export commandes | Export réservations Excel + **PDF** (D-25) | ✅ *(v0.5)* écrit **sans** réutiliser `orders-export*.ts` (absents du zip reçu) : `src/lib/rental/desk/export.ts` (calculs purs), `src/server/export/xlsx.ts` et `pdf.ts`, `reservations-export.service.ts`, route `admin/exports/reservations`, écran `admin/exports`, `ReservationsExportForm` | S |
| Zones de livraison | Quartiers de Bouaké, frais de 500 à 1 000 FCFA selon le quartier | `DeliveryZone`, `delivery-zones.service.ts`, `DeliveryZonesManager`, `zones.ts`, `livraison.ts` | S |
| Clientes | Historique des réservations par cliente | `admin/clients/*`, `Customer` | S |
| Pages légales | Mentions, confidentialité, cookies, **conditions de location** | `legal-*.ts`, `privacy.ts`, `cookies.ts`, `LegalDocument`, `LegalPlaceholder`, `cgu`, `cgv` → `conditions-de-location` | S |
| Paramètres | Écran **Paramètres** sur `StoreSettings`. ⚠ *Le plan le disait absent de Meëra ; `admin-api.ts` (`adminApi.settings.update`, `StoreSettingsFormInput`) montre qu'un écran `/admin/parametres` existe probablement.* La v0.5 **n'y touche pas** et ajoute `admin/parametres/location` (réglages de la location) à côté | ✅ *(v0.5)* `StoreSettings`, `rental-settings.service.ts`, `RentalSettingsForm`, sous-navigation `parametres/layout.tsx` | M |
| Tableau de bord | Écran **Aujourd'hui** | `admin/(protege)/page.tsx` | M |
| Seed | 5 robes de démonstration, 1 compte admin | `prisma/seed.ts` | S |

### 3.3 À retirer ❌

| Brique | Fichiers |
|---|---|
| Mini-jeu Cosmetic Smash | `SmashGame.tsx`, `SmashIcons.tsx`, `src/lib/smash/`, `smash.css`, `e2e/game-check.mjs`, `e2e/burst-sheet.mjs`, `e2e/pots-sheet.mjs`, tests associés |
| 3D et scène | `ScrollStage.tsx`, `src/lib/stage/`, `stage.css`, dépendance `three` |
| Effet spaghetti | `Spaghetti.tsx`, `spaghetti.ts`, `spaghetti.css` |
| Mode vitrine photo | `ShowcaseCard`, `ShowcaseGrid`, `vitrine.ts`, `showcase.css` |
| Spécifique cosmétique | `weight.ts` et le champ `weightGrams`, `ProductBadges` (à refaire si besoin), contenus `avis.ts`, `instagram.ts` (remplacés) |
| Reçu ticket image | `ReceiptPrinter`, `receipt-ticket.ts`, `receipt-flag.ts` (le contrat PDF le remplace) |
| Ancienne page boutique | `(boutique)/boutique/page.tsx`, `categories`, `categorie/[slug]`, `ShopCatalog`, `ShopGrid`, `search.ts` (remplacée par la nouvelle page `/collection`, §3.5 ; l'ancienne route est supprimée, pas redirigée) |
| Délais de livraison Abidjan | `delivery-delay.ts` (pas de délai d'expédition en location) |
| Intro animée | `IntroLoader` (à garder seulement si elle reste sobre et courte) |

### 3.4 Dormant pour la V2 💤
Panier et commandes : `CartProvider`, `CartModal`, `CardCartControl`, `QuantityStepper`, `cart.ts`, `cart.schema.ts`, modèles `Order`, `OrderItem`, `Payment`, `Receipt`. Garder le code et le schéma, mais **fermer les routes et masquer l'interface** avec l'interrupteur `NEXT_PUBLIC_SALES_ENABLED` (même principe que `CHECKOUT_ENABLED` dans `features.ts`). Les ventes crochet « sur devis » (D-23) passeront par un bouton « Demander un devis » vers WhatsApp, sans panier.

> Si le dépôt doit rester très léger pour la V1, l'alternative est de **retirer** ces fichiers et de les reprendre du dépôt Meëra au moment de la V2. Dans les deux cas, ne pas les modifier en V1.

### 3.5 Nouveau 🔶

| Brique | Fichiers à créer | Taille |
|---|---|---|
| Calculs de location (purs, testés) | `src/lib/rental/pricing.ts` (durée, photographe), `deposit.ts` (acompte, caution, échéances), `cancellation.ts` (RM-28), `late-fee.ts` (P-02 : 10 % de la caution par jour de retard, et non du prix de location), `damage.ts` (retenues : réparation, entretien D-34, perte D-33 avec imputation de la location et de la caution), `lead-time.ts` (RM-12) | M |
| Disponibilités | `src/server/services/availability.service.ts` (lecture par mois, conflit 23P01 → 409), `api/v1/robes/[slug]/disponibilites` | M |
| Calendrier public | `AvailabilityCalendar.tsx` : sélection des dates, jours désactivés selon le délai minimum, le battement et la réservation suivante (RM-48 à RM-50), libre / occupé par jour, accessible au clavier | M |
| État « Réservé » | `ReservedBadge.tsx` (bandeau rouge, mot « Réservé » toujours écrit) et classe `is-reserved` dans `ui.css` (CSS `filter: grayscale(1)` sur `ProductImage`, sans transformation Cloudinary) ; `prefers-reduced-motion` respecté (RM-51) | S |
| Calendrier admin | `admin/calendrier/page.tsx`, `AdminPlanning.tsx` (exemplaires en lignes, jours en colonnes), `BlockForm.tsx`, `api/v1/admin/blocages/*` | L |
| Expiration des demandes | Passage à « Expirée » après 48 h sans acompte (RM-13), dans le cron existant `api/cron/retention` ou un nouveau `api/cron/reservations` | ✅ *(v0.5)* nouveau `api/cron/reservations` (`hold-expiry.service.ts`, `rental-cron-auth.ts`) ; à brancher dans `vercel.json` | S |
| Contrôle départ et retour | `Inspection`, `inspection.service.ts`, `InspectionForm.tsx` (photos depuis le téléphone, issue, montant), `api/v1/admin/reservations/[id]/inspections` | M |
| Caution | `DepositPanel.tsx` (attendue, reçue, à restituer, retenue), calcul du statut | M |
| Messages WhatsApp d'étape | `src/lib/rental/messages.ts` (confirmation, rappel caution, veille du retrait, retour, caution restituée) | S |
| Teaser | ✅ livré en v0.2, puis **désactivé (maj 7)** : `WaitlistForm.tsx`, `WaitlistEntry`, `api/v1/liste-attente` et `admin/liste-attente` restent dormants (route à fermer, écran à masquer de la navigation) ; la branche « teaser » de l'accueil est retirée | M |
| Pages de contenu | `comment-ca-marche`, `conditions-de-location`, `a-propos` (textes dans `src/content`) | S |
| Pages publiques dédiées | `collection/page.tsx` (grille réutilisant la carte robe de la landing), `photographes`, `sur-mesure` (parcours location et achat séparés), `faq` ; `contact` reprend `ContactForm` | M |
| Paramètres | `admin/parametres/page.tsx`, `settings.service.ts`, `settings.schema.ts` | ✅ *(v0.5)* livré sous des noms **distincts** pour ne rien écraser de Meëra : `admin/parametres/location/page.tsx`, `rental-settings.service.ts`, `rental-settings.schema.ts` | M |

> **Organisation livrée en v0.4 (étape 6).** Les calculs purs du back-office sont dans `src/lib/rental/desk/` : `ledger.ts` (statuts de paiement et de caution calculés, saisie refusée, chiffre d'affaires), `lifecycle.ts` (étapes et conditions de remise et de clôture), `cancellation.ts`, `late-fee.ts`, `settlement.ts` (entretien, réparation, perte), `amounts.ts` (remise, répartition), `messages.ts`, `contract.ts`, `planning.ts`, `today.ts`, `creation.ts`. Le zip de la v0.3 ne contenait que les fichiers modifiés : **si `src/lib/rental/` contient déjà des calculs d'annulation, de retard ou de statuts de paiement écrits en v0.2, il faut les comparer à `desk/` et n'en garder qu'une source** (leçon 7.3, pas de doublon de logique). Les routes admin reprennent le modèle « une porte d'écriture par ressource » (`actions`) plutôt qu'une route par geste.

### 3.6 Briques de Meëra à reprendre (maj 7) 🔁

Source : `boutique-14.zip`. Les noms de fichiers ci-dessous viennent de la liste du zip ; **chaque fichier est à relire au moment de sa reprise** (ce plan n'en suppose pas le contenu). On copie dans `crochet-fantaisie`, on ne modifie jamais `boutique-14`.

| Brique | Fichiers de Meëra | Devient dans By Leno'o | Taille |
|---|---|---|---|
| Paiement en ligne SasPay | `integrations/saspay.ts`, `online-payments.service.ts`, `constants/saspay.ts`, `lib/shop/online-payment.ts`, `api/v1/webhooks/saspay`, `PaymentPanel`, `PaymentReceivedProvider`, migration `online_payments`, `docs/PAIEMENT-EN-LIGNE.md` (cité par le A_LIRE du zip) | Acompte et solde de la location, avance et solde d'une commande de création. **Jamais la caution** | L |
| E-mails d'événements (Resend) | `integrations/resend.ts`, `email-templates.ts`, `email-assets.ts`, `notifications.service.ts`, `contact-email.ts`, `EmailNotification`, `api/cron/send-emails`, `OrderEmails` | E-mails d'étape de la réservation ; gabarits réécrits aux couleurs CF ; WhatsApp reste le canal principal (P-06) | M |
| Vidéos et liens | `VideoUploader`, `VideoDropZone`, `VideoLinkField`, `VideoPreview`, `lib/video-link.ts`, `integrations/video-link.ts`, `api/v1/admin/video-link`, `HeroManager`, `hero-media.service.ts`, `HeroVideo`, `HeroEmbed`, `EmbedFrame`, `embed.css`, migration `usage_video_and_hero_media` | Vidéo ou lien YouTube / TikTok / autre sur l'accueil (hero, galerie), la fiche robe et l'étape « vidéo » de la commande de création | M |
| Promotions | `promotions.service.ts`, `promotion.schema.ts`, `lib/shop/promotion-pricing.ts`, `promotion-dates.ts`, `constants/promotions.ts`, `content/promotions.ts`, `PromotionForm`, `PromotionsList`, `PromotionDetail`, `PromoClock`, `promo.css`, `admin/promotions/*`, `api/v1/admin/promotions/*` (dont `announce` et `stop`), migration `promotions` | Réduction sur le **tarif de location** (jamais sur la caution ni la livraison) ; bannière, prix barré ; annonce aux abonnées par la newsletter | M |
| Newsletter | `newsletter.service.ts`, `newsletter-campaign.service.ts`, `NewsletterForm`, `SubscribersList`, `CampaignPump`, `api/v1/newsletter/*` (inscription, confirmation, désabonnement), `api/v1/admin/newsletter/*`, pages `newsletter/confirmation` et `newsletter/desabonnement`, `content/newsletter.ts`, `newsletter.css`, migration `newsletter` | Inscription par e-mail avec confirmation ; campagnes envoyées par lots ; remplace la liste d'attente (dormante) | M |
| Analytique | `lib/analytics/*`, `analytics.service.ts`, `analytics-stats.service.ts`, `AnalyticsTracker`, `ConsentGatedAnalytics`, `consent.ts`, `CookieChoice`, `admin/analytics`, `lib/shop/analytics-event.ts` | Déjà au socle (§3.1) : reprendre la version à **cookies par catégories** et ajouter les évènements du parcours de location | S |
| Infrastructures (surveillance des services, maj 8) | `monitoring.service.ts`, `server/integrations/monitoring/*` (neon, cloudinary, resend ; **pas `vercel.ts`**), `lib/monitoring/*`, `lib/constants/service-limits.ts`, `components/admin/infrastructure/*` (**sans `VercelUsageForm.tsx`**), `admin/(protege)/infrastructure/page.tsx`, `api/v1/admin/monitoring/*`, migration `monitoring`, `docs/MONITORING.md` | Page admin « Infrastructures », réservée à la propriétaire : Neon, Cloudinary, Resend ; alertes par e-mail aux seuils ; historique de 30 jours | M |

Pour la page Infrastructures, **la carte Vercel n'est pas reprise** : son usage est introuvable sur le plan Hobby (Meëra retombait sur une saisie manuelle). Les chemins exacts sont à relire dans `boutique-14` au moment de la reprise.

---

## 4. Étapes détaillées

### Étape 1 — DA et habillage (S à M) · phase 0
**État : ✅ fait (v0.2).**
- Tokens : `--color-green: #0C2014` (vert du logo), `--color-gold: #C5A15B`, `--color-gold-text: #7A5C24`, `--color-ivory: #F8F5EF`, `--color-ink: #10241D`, `--color-muted: #5B6661`. **Interdire l'or champagne comme couleur de texte sur ivoire** (contraste 2,2:1). Ajouter le token d'état `--color-reserved: #9B1C1C` (rouge, 7,5:1 sur ivoire) réservé à l'état « Réservé » (RM-51), pas une couleur de marque. Favicon et icônes (`favicon.ico`, `icon-192.png`, `icon-512.png`, `apple-touch-icon.png`, livrés dans `logo-et-favicons.zip`) dans `public/`, déclarés dans `metadata.icons` ; logo principal dans `public/`.
- Polices via `next/font/google` : Cormorant Garamond (titres), Cinzel (surtitres, filigrane), Manrope (texte).
- Logo : intégrer la version fournie, préparer favicon et icônes à partir de l'icône seule.
- En-tête, pied de page, modals recolorés ; retraits du §3.3.
- **Fait quand** : l'accueil Meëra s'affiche aux couleurs CF sans jeu, sans 3D, sans vitrine, et le contrôle visuel passe.

### Étape 2 — Teaser et mise en ligne (M) · ~~décembre 2026~~ **abandonné (maj 7)**
**État : ✅ fait (v0.2), puis ❌ désactivé le 6 déc. 2026 (maj 7), ✅ retiré du code en v0.8 (lot A).** Décision : pas de teaser ; `/` affiche l'accueil complet (P-18). Ce qui avait été livré : accueil en mode teaser, formulaire de liste d'attente (`WaitlistEntry`, `api/v1/liste-attente`, écran admin) ; pages légales minimales, bannière cookies et analytique, domaine `crochetfantaisie.com` sur Vercel (ces trois derniers restent utiles).

**Fait en v0.8 (lot A), avec un écart.**
- L'accueil n'a plus de formulaire de liste d'attente (`Teaser.tsx`) ; `WAITLIST_OPEN = false` (la route `POST /api/v1/liste-attente` répond 503) ; le lien « Liste d'attente » est retiré du menu admin. **Gardés, dormants** : `WaitlistForm.tsx`, `waitlist.service.ts`, `lib/constants/waitlist.ts`, `WaitlistEntry`, l'écran admin (atteignable par son adresse) et l'export. Aucune migration.
- **Écart avec la maj 9** : la décision 6 est restée sans réponse, et rendre le catalogue visible quand la réservation est fermée demandait de refaire le calendrier et la fiche robe. `NEXT_PUBLIC_RESERVATION_ENABLED=0` garde donc son comportement d'avant, moins le formulaire : accueil avec message et WhatsApp, collection et fiches masquées, routes en 503. C'est une **vanne de fermeture**, plus un teaser. À reprendre si Leno'o veut le catalogue visible quand c'est fermé.
- À vérifier encore : que ni les métadonnées, ni les textes, ni `docs/RECETTE-ET-LANCEMENT.md` ne parlent d'un teaser ; la landing complète (étape 8) reste à construire.

### Étape 3 — Catalogue des robes (M) · phase 1
- Schéma : champs de location sur `Product`, champs d'exemplaire sur `ProductVariant` (§5).
- `ProductForm` → formulaire robe : tarifs, caution, valeur, consignes, exemplaires (taille, mesures, ajustable, battement).
- Fiche robe `/robe/[slug]` avec galerie, tarifs, caution, consignes d'entretien (à montrer au pressing, D-34) ; JSON-LD avec offre de location.
- Pas de bouton d'essayage : l'essayage a lieu à la livraison, après 100 % du paiement, gratuitement (RM-33, RM-34, D-39).
- Bouton « Commander cette création » (RM-52) : mène au parcours **Commande de création**, distinct de la réservation (RM-53) ; pas de calendrier ni de caution.
- Page `/collection` : grille des robes, une seule catégorie visible (P-17). Les champs `audience` et `kind` existent dès la V1, sans onglet ni filtre à l'écran.
- **Fait quand** : Leno'o crée une robe avec deux exemplaires depuis son téléphone et la voit en ligne.

**État : ✅ fait (v0.3).** `ProductForm` → `DressForm` (`/admin/robes`, `/nouveau`, `/[id]`) : tarifs, caution, valeur, consignes, photos, **exemplaires mis à jour par identifiant** (RM-59), publication conditionnée (photo, prix 24 h, caution, exemplaire, RM-56), redirection des anciens liens (RM-44), seed de robes de démonstration. Fiche et collection **ouvertes par défaut**. Entrées Commandes, Produits et Catégories du back-office masquées sans `NEXT_PUBLIC_SALES_ENABLED`. **Reste** : bouton « Commander cette création » (parcours distinct, étapes 6 et 8) ; JSON-LD à compléter avec l'offre de location ; test de bout en bout sur le téléphone de Leno'o (à vérifier à la main, README).

### Étape 4 — Disponibilités (L) · phase 1
- Modèle `Occupation` + migration SQL de la contrainte d'exclusion (CDC §9.3).
- Service de disponibilité : jours occupés d'un exemplaire ou d'un modèle sur un mois ; intercepter `23P01`.
- Calendrier public interactif (sélection de dates, jours désactivés par RM-12, RM-49 et RM-50), planning admin ; blocages.
- Une demande dont `holdUntil` est dépassé sans acompte est traitée comme **libérée à la volée** (lecture des disponibilités et création), le cron d'expiration ne sert que de filet : sans cela, le calendrier peut afficher libre une date que l'exclusion refuse encore.
- **Fait quand** : un test d'intégration lance deux créations simultanées sur les mêmes dates et une seule réussit.

**État : ✅ fait (blocages et planning livrés en v0.4, étape 6).** Moteur pur (`src/lib/rental/`), `Occupation`, `prisma/sql/occupation_no_overlap.sql`, calendrier public, `23P01` intercepté et traduit en 409, **libération à la volée** à l'affichage et à la création (RM-57, `releaseExpiredHolds`), borne de l'heure de remise par la location suivante (`latestPickupInstant`), sélection invalidée après rechargement (`isSelectionValid`). **Reste** : la route `GET …/disponibilites` n'est pas nécessaire en v0.3 (la fiche se recharge après chaque demande) ; **le test d'intégration avec deux créations simultanées n'a pas pu être exécuté hors ligne** : il est simulé dans `reservations.service.test.ts` et décrit dans « Vérifier à la main » du README, à faire sur une branche Neon.

### Étape 5 — Réservation publique (L) · phase 1
- Fonctions pures de `src/lib/rental/` avec leurs tests **avant** l'interface.
- Route de devis, route de création (transaction : cliente, réservation, lignes, occupations, `holdUntil`), référence `LOC-`, idempotence.
- Ligne **sur mesure pour la location** : enregistrée **sans exemplaire** ni occupation tant que la réservation n'est pas confirmée (RM-46).
- Modal de réservation ouvert avec les dates choisies dans le calendrier (RM-48), récapitulatif, confirmation, WhatsApp prérempli ; retour sur la fiche avec l'état « Réservé » (RM-51).
- **Fait quand** : une réservation à deux robes crée deux occupations, le récapitulatif correspond au calcul serveur, et WhatsApp s'ouvre avec le bon message.

**État : ✅ fait en mode événement (v0.3).** `request.ts` et `quote.ts` avec tests avant l'interface ; `POST /api/v1/reservations/devis` et `POST /api/v1/reservations` (origine, interrupteur, limites par IP et par téléphone, champ piège, idempotence RM-16, transaction unique, 409 sur chevauchement, référence `LOC-XXXXXXXX`) ; modal `#reserver` (heure de livraison RM-55, récapitulatif serveur, règles en bref), confirmation dans le modal et page `/reservation/confirmation`, WhatsApp prérempli, retour sur la fiche avec « Réservé » (RM-51). « Fait quand » vérifié **avec une base simulée** : une demande à deux robes crée deux lignes et deux occupations, les montants viennent du serveur, le message WhatsApp porte la référence. **Reste** : **ouverture publique** de la ligne sur mesure (l'exemplaire naît à la confirmation : le back-office sait déjà la traiter depuis la v0.4, RM-66 ; il manque son entrée dans le formulaire, étape 8) ; **mode photographe** (étape 8, montants P-11) ; courriel facultatif à Leno'o (P-06) ; lien « conditions de location » (étape 8) ; frais de livraison par quartier (« à confirmer » en attendant, RM-03).

**Maj 9 — champs de la demande (RM-20 révisé ; décisions de Leno'o du 7 déc.).** *État : ✅ fait en v0.8 (lot A) ; les migrations (`init`, contrainte) restent à générer chez vous.*
- **Identité** : **un seul champ** « nom et prénom » : c'est déjà `Customer.fullName` dans le schéma. La règle « au moins deux mots de deux lettres » est livrée (`fullNameField`, v0.7). Aucune migration.
- **Téléphone** inchangé ; e-mail **facultatif**. D'après le guide de Meëra, SasPay exige un e-mail et la boutique transmet son adresse de contact quand la cliente n'en a pas laissé : à reprendre au lot B.
- **Commune et quartier : deux niveaux** (décision 3) : deux listes liées (la commune, puis les quartiers de cette commune), plus l'**adresse précise** (obligatoire : rue, repère). Relevé du schéma : `Reservation.deliveryAddress` regroupe aujourd'hui « quartier et adresse » (RM-20) et `DeliveryZone` appartient aux commandes de la boutique (`Order`), pas aux réservations. On ajoute `Reservation.deliveryCommune` (texte, figé à la demande) ; **le quartier reste dans `deliveryAddress`** (« quartier ⏎ adresse », RM-20) : une colonne de plus n'apportait rien et tout l'affichage existant continue de marcher. **Les listes (communes de Bouaké, quartiers de chacune) sont à fournir par Leno'o** ; sans elles, le quartier se saisit librement avec des suggestions. Les frais de livraison restent fixés par Leno'o (`deliveryFee`, « à confirmer » tant qu'ils ne sont pas fixés, RM-03), sauf si elle donne une grille par quartier.
- **Bouton GPS facultatif** (décision 4) : « Utiliser ma position », appelé **au clic seulement**, remplit `deliveryLatitude` et `deliveryLongitude`. La demande part **sans position** si la cliente ne l'utilise pas : pastille « GPS manquant » dans l'admin, et Leno'o peut demander la position par WhatsApp avant la remise. Donc `DELIVERY_POSITION_REQUIRED = false` (`src/lib/constants/reservation.ts`). Une position **incomplète ou invalide** reste refusée.
- **Serveur** : latitude entre −90 et 90, longitude entre −180 et 180, les deux ensemble ou aucune ; le serveur ne fait jamais confiance au navigateur pour le reste (montants, dates).
- **Vie privée** : les coordonnées sont des données personnelles : jamais affichées publiquement, jamais dans les données structurées (JSON-LD), l'analytique ou les journaux ; visibles seulement dans la fiche admin (lien « Ouvrir dans la carte »). **Attention : la rétention actuelle (`customer-data.service.ts`) ne couvre pas les réservations** (voir « Restent à trancher », point 9) : pour l'instant, le GPS n'est jamais effacé. À ajouter à la page de confidentialité et au CDC §11 (« Collectées »).
- **Contrat figé (RM-38)** : l'adresse du contrat reprend commune, quartier et adresse précise.
- **Fichiers** : `schema.prisma`, `src/lib/rental/request.ts` (schéma de la demande, avec `reservation-contact.schema.ts` de la v0.7), `reservations.service.ts`, `POST /api/v1/reservations`, le modal `#reserver`, la fiche admin, `GpsButton.tsx` (livré). `prisma/seed.ts` et les fixtures de test créent des réservations : à mettre à jour **dans le même commit** (leçon 7.1).
- **Tests** : nom à un seul mot refusé ; paire GPS incomplète ou hors bornes refusée ; demande **sans** GPS acceptée et marquée ; commune et quartier présents sur le contrat ; coordonnées absentes des pages publiques et du JSON-LD.

### Étape 6 — Back-office des réservations (L) · phase 1
- Statuts de réservation et de caution, journal ; paiements par lignes avec les nouveaux types et modes ; CA hors caution.
- À la confirmation d'une ligne sur mesure : **création de l'exemplaire** « En confection » et de son occupation, dans la même transaction (RM-46).
- Remise de la robe **bloquée** tant que la caution n'est pas reçue (D-32).
- Annulation calculée (RM-28), pénalité de retard de retour (10 % de la caution par jour, selon la dernière précision cliente), retenue d'entretien (D-34) et calcul de perte (D-33) **proposés** puis validés par Leno'o. La tolérance éventuelle avant pénalité reste à confirmer. La pénalité liée au retard de paiement du solde ne doit pas être codée tant que son taux, sa base et son déclenchement ne sont pas précisés.
- Contrôles photo au départ et au retour ; contrat PDF ; messages WhatsApp d'étape ; écran « Aujourd'hui ».
- **Fait quand** : une réservation complète passe de « Demandée » à « Clôturée » avec caution restituée, et le CA du mois n'inclut pas la caution.

**État : ✅ fait (v0.4).** *Écrans* : « Aujourd'hui » (`/admin`, blocs par urgence, chiffre d'affaires du mois hors caution), `/admin/reservations` (filtres, recherche) et fiche `/admin/reservations/[id]` (étape suivante avec conditions affichées, paiements par lignes annulables avec motif, remise et frais de livraison, pièce d'identité et contrat, photos de départ et de retour, décompte du retour, caution, annulation calculée, messages WhatsApp d'étape, historique, note), `/admin/calendrier` (planning du mois et blocages), `/admin/creations` (liste, nouvelle commande, fiche), `/admin/parametres/paiements` (numéros de paiement non publics). *Serveur* : `reservations-admin.service` (une porte d'écriture, verrou de ligne, règles revérifiées, statuts recalculés, confirmation automatique à la réception de l'acompte, création de l'exemplaire sur mesure, journal d'audit), `blocks.service`, `creations.service`, `today.service`, `contract-pdf.service` (PDF réel avec `pdf-lib`, contrat figé), `payment-numbers.service` ; routes `…/reservations/[id]/actions`, `…/contrat`, `…/blocages`, `…/creations`, `…/payment-numbers`. *Schéma* : champs de réservation (livraison, remise, dates réelles, contrat, décompte), `cleaningAmount` et issue « rendue sale », `EXTRA_CHARGE_PAID`, `depositRefundHours`, `CreationOrder`/`CreationPayment`/`CreationStatusHistory`, un contrôle par robe et par étape. *Seed* : `SEED_DEMO=1` ajoute quatre réservations à des étapes variées. « Fait quand » vérifié **avec une base simulée en mémoire** : une réservation passe de « Demandée » à « Clôturée » avec caution restituée (et le cas d'une perte, d'un retard, d'une annulation), le chiffre d'affaires du mois n'inclut pas la caution. **Reste** : vérifier sur PostgreSQL réel (README) ; les points ❓ du CDC §14.1 (24 à 26) ; exporter les réservations (étape 7).

### Étape 7 — Paramètres, export, finitions (M) · phase 1
- Écran Paramètres ; export Excel et PDF des réservations ; liste d'attente exportable ; expiration automatique des demandes.

**État : ✅ fait (v0.5).** Numéros de paiement : ✅ depuis la v0.4 (`/admin/parametres/paiements`). Liste d'attente exportable : ✅ déjà livrée (v0.2). Expiration automatique : ✅ route planifiée `GET /api/cron/reservations` (RM-70), qui appelle la fonction `releaseExpiredHolds` sans filtre ; **à brancher chez vous** : entrée dans `vercel.json` et variable `CRON_SECRET`. Réglages de la location : ✅ `/admin/parametres/location` (RM-71, dix réglages, réservé à la propriétaire). Export Excel et PDF : ✅ `/admin/exports` (RM-72).

**Organisation livrée en v0.5 (étape 7).** Calculs purs : `src/lib/rental/desk/settings.ts` (champs, bornes, défauts, différences, exemples) et `src/lib/rental/desk/export.ts` (chiffres d'une réservation, tableau neutre `ExportTable`, période, mise en forme). Rendus : `src/server/export/xlsx.ts` (classeur sans dépendance : archive ZIP, XML, `node:zlib`) et `src/server/export/pdf.ts` (`pdf-lib`, même nettoyage de texte que le contrat). Services : `rental-settings.service.ts`, `reservations-export.service.ts`, `hold-expiry.service.ts`, `rental-access.ts` (garde propriétaire), `rental-cron-auth.ts`. Routes : `PUT admin/rental-settings`, `GET admin/exports/reservations`, `GET cron/reservations`. Écrans : `admin/parametres/location`, `admin/exports`, sous-navigation `SettingsSubnav` posée par `admin/parametres/layout.tsx` (**ajoute** un fichier, ne modifie pas la page d'origine). Aucun changement du schéma Prisma.

**Écarts avec ce plan.** (1) L'export Excel n'utilise pas `write-excel-file` (CDC §8.1, §14.2 point 16). (2) Les réglages vivent dans `admin/parametres/location` et non dans `admin/parametres`, pour ne pas écraser l'écran d'origine (§14.2 point 18). (3) Le lien vers l'export est un bouton sur la liste des réservations, pas une entrée de plus dans la navigation (déjà chargée sur téléphone).

### Étape 8 — Contenus, SEO, recette, lancement (M) · 2027
- Landing complète (P-18), Comment ça marche, Photographes, Sur mesure, conditions de location, à propos, FAQ, contact ; SEO local Bouaké ; Google Business Profile et Search Console.
- Recette sur le téléphone de Leno'o ; `npm test`, `tsc --noEmit`, `npm run build`, contrôle visuel au vert.

**État : 🔶 commencée (v0.6).**
- ✅ **Pages de contenu** : `/comment-ca-marche`, `/faq`, `/conditions-de-location` (texte provisoire), `/photographes`, `/sur-mesure`, `/contact`, rangées dans `src/app/(boutique)/`. Contenus dans `src/content/` (`site-rules`, `how-it-works`, `rental-faq`, `rental-conditions`, `studio-pages` ; `faq.ts` est la FAQ boutique de Meëra, conservée pour la V2) : **les nombres sont lus dans les réglages de la location** (étape 7), le reste est écrit une fois. Vues pures dans `src/components/content/ContentViews.tsx`, briques et JSON-LD dans `ContentParts.tsx`, feuille de style autonome `src/styles/content-pages.css`, service `site-info.service.ts` (jamais les numéros de paiement).
- ✅ **Référencement local** : liste unique `CONTENT_PAGES` (`src/lib/seo/content-pages.ts`) qui donne titres, descriptions, adresses, priorités, menu et plan du site ; fil d'Ariane, FAQPage et activité en zone desservie à Bouaké (`content-json-ld.ts`) ; métadonnées (`content-metadata.ts`).
- ✅ **Recette et lancement** : `docs/RECETTE-ET-LANCEMENT.md` (recette sur téléphone, mise en ligne, Search Console, Google Business Profile, contenus attendus, décisions à confirmer).
- ✅ **Accueil complet et branchements (v0.13, maj 15)** : 13 blocs (`src/components/landing/`, textes dans `src/content/home.ts`), menu (`buildMenuItems`), plan du site (`contentSitemapEntries`), pied de page ; tests `menu`, `seo-indexation`, `home-blocks` mis à jour ou ajoutés.
- 🔶 **Reste** : **photographie plein écran du héros** (`TEASER.heroImage`) et validation de l'accroche ; lien « conditions » dans le récapitulatif de réservation ; formulaire de contact de Meëra dans l'emplacement `form` de `/contact` ; fiche Google Business Profile et Search Console ; recette ; mise en ligne.
- ⚠ `/faq` et `/contact` **remplacent** les pages de Meëra de même adresse si elles existent (tableau du §5 du CDC : « repris de Meëra »).

### Étape 9 — Briques de Meëra : paiement en ligne, e-mails, vidéos, promotions, newsletter, analytique (L) · maj 7
**État : 🔶 à faire.** Source : `boutique-14.zip` (§3.6). **Ordre proposé** (du plus urgent au plus dépendant) ; chaque lot se livre seul, avec ses tests, sans toucher aux autres :

| Lot | Contenu | Taille | Dépend de |
|---|---|---|---|
| A | Formulaire de demande (nom complet, commune et quartier, adresse précise, GPS facultatif) + retrait du teaser + migrations (`init`, contrainte d'exclusion) | S à M | ✅ **fait en v0.8**, sauf les migrations, à générer chez vous (`npm run db:occupation`) |
| B | Paiement en ligne SasPay | L | A : ✅ **B1 (acompte) fait côté code en v0.9** ; B2 (achats d'articles, V2) à faire |
| C | E-mails Resend | M | A |
| D | Vidéos et liens | M | rien |
| E | Promotions | M | rien (l'annonce par e-mail attend F) |
| F | Newsletter | M | C |
| G | Analytique du parcours | S | A, D |
| H | Infrastructures (admin) : Neon, Cloudinary, Resend | M | rien |
| I | Accueil immersif : vidéo pilotée par le scroll | S à M | la vidéo (à produire) |

**Lot B — SasPay (paiement en ligne).** *(cadré par les décisions du 7 déc. ; **B1 : code fait en v0.9**, guide `docs/PAIEMENT-EN-LIGNE.md` ; reste la mise en route et l'essai en bac à sable ; B2 non fait)*
- **B1 · Réservations (V1)** : la cliente paie en ligne **l'acompte seulement** (50 %), qui est aussi **la seule somme exigée pour réserver**. Le solde reste payé à Leno'o (espèces, Wave, Orange Money…) comme aujourd'hui ; le solde en ligne n'est pas retenu (à rouvrir si utile).
- **B2 · Achats d'articles (V2, quand `SALES_ENABLED` s'ouvre)** : paiement en ligne de la **totalité, frais de livraison ou d'expédition compris**, pour que Leno'o livre ou expédie ensuite. Pas de paiement en ligne tant que le total n'est pas connu (RM-03 : frais « à confirmer », jamais inventés). Le projet contient déjà `Order`, `Payment` (`providerRef` unique, « prévu pour le futur webhook ») et `DeliveryZone` (à adapter aux zones de Crochet Fantaisie : ses valeurs actuelles viennent de Meëra) : c'est la reprise la plus directe du code de Meëra.
- **Caution** : **jamais en ligne** (en main propre, §6).
- **Frais SasPay** : **déduits** (`SASPAY_FEE_MODE=DEDUCTED`, décision 8) : la cliente paie exactement le montant affiché ; les frais sont pris sur l'encaissement de Leno'o.
- **Principe (B1)** : la demande est créée comme aujourd'hui (« Demandée », blocage de 48 h). La cliente ouvre le lien de paiement depuis la confirmation. Le webhook de succès crée la ligne `DOWN_PAYMENT` (méthode en ligne), ce qui déclenche la **confirmation automatique déjà en place** (v0.4). Un échec ne crée rien. Le montant vient toujours du serveur.
- **Fait en v0.9** : `RentalPaymentMethod.SASPAY` ; `ReservationPayment.providerRef` unique ; modèle `ReservationPaymentAttempt` ; variables `SASPAY_*` (facultatives) ; l'enregistrement passe par la même porte que la saisie de Leno'o (`recordOnlineDownPaymentTx` : verrou, `checkManualPayment`, confirmation automatique). L'e-mail exigé par SasPay est remplacé, à défaut de celui de la cliente, par l'adresse de contact de la boutique.
- **Reprise** : `saspay.ts`, `online-payments.service.ts`, la route du webhook (signature et tolérance d'horloge de la version de Meëra), les constantes, `docs/PAIEMENT-EN-LIGNE.md`. **Adaptation** : sessions rattachées à `Reservation` ; la logique de rapprochement et de vérification reste celle de Meëra.
- **E-mail** : d'après le guide de Meëra, SasPay exige un e-mail ; à défaut de celui de la cliente, on transmet l'adresse de contact de la boutique.
- **À calibrer au premier essai** : le même guide signale que le rapprochement du webhook avec la commande (les indices lus dans la notification) restait **à calibrer au premier essai réel**. Prévoir un essai en bac à sable avant toute ouverture.
- **Idempotence** : un webhook rejoué ne crée pas deux lignes (clé : `providerRef` unique).
- **Piège propre à la location** : une demande expirée peut avoir libéré ses dates, qu'une autre demande a reprises (contrainte d'exclusion, `23P01`). Un paiement reçu après expiration ne peut pas toujours être honoré : créer la ligne de paiement et lever une alerte « à rembourser » plutôt que de rouvrir les dates en force (*décision 10 sans réponse : proposition retenue*).
- **Mise en route** : compte marchand SasPay au nom de la cliente ; webhook `https://crochetfantaisie.com/api/v1/webhooks/saspay` ; clés dans les variables Vercel, **jamais dans un zip, un dépôt ou une conversation**. Le paiement en ligne reste inactif tant que les variables `SASPAY_*` ne sont pas renseignées (réversible).
- **Fait quand** : un acompte payé en bac à sable confirme la réservation sans intervention ; un webhook rejoué ne double rien ; aucune ligne de caution n'est jamais créée par le paiement en ligne.

**Lot C — E-mails Resend.**

> **État (v0.16, 10 déc. 2026) : fait.** Huit e-mails (`RESERVATION_*`) dans la file `EmailNotification`, rattachés à la réservation (migration `20261210170000_reservation_emails`). Mis en file DANS la transaction de l'action, envoi immédiat juste après, reprises par `/api/cron/daily` (nouvelle étape « rappels » avant l'envoi). À Leno'o : nouvelle demande, acompte payé en ligne, paiement à vérifier (point 13 réglé). À la cliente, si sa fiche a une adresse : demande reçue, réservation confirmée, rappel de livraison avec le solde restant (le « solde à régler » est dans ce rappel : le solde se paie avant l'essayage, P-01), rappel du retour, remerciement. Contenu composé à l'envoi (rien de personnel stocké dans la file), aucun GPS, caution « en main propre à la livraison ». Fiche réservation : section « E-mails automatiques » avec « Renvoyer ». Détails : docs/EMAILS-LOCATION.md.
- **À Leno'o** : nouvelle demande, acompte reçu. Cela règle le point « courriel de notification à Leno'o » resté ouvert (CDC §14.2 point 10).
- **À la cliente, seulement si elle a donné un e-mail** (facultatif) : demande reçue (référence `LOC-`, récapitulatif, lien vers les conditions), réservation confirmée, solde à régler, veille de livraison, retour prévu, remerciement après la clôture.
- **Règles** : WhatsApp reste le canal principal ; l'e-mail ne remplace rien ; un e-mail en échec ne bloque **jamais** une réservation (file avec reprise, comme `EmailNotification`). Gabarits aux couleurs CF, sans or champagne en texte sur ivoire (contraste 2,2:1, étape 1). Domaine d'envoi `crochetfantaisie.com` à vérifier chez Resend (DNS).
- **Reprises** : sur Hobby, la file d'attente n'est reprise qu'**une fois par jour** (voir « Tâches planifiées »). Vérifier dans `notifications.service.ts` que le premier envoi part bien à l'action et que la tâche ne sert qu'aux reprises.
- **Fait quand** : une demande envoie un e-mail à Leno'o ; une cliente avec e-mail reçoit l'accusé ; une cliente sans e-mail n'est jamais bloquée.
- **À Leno'o** : nouvelle demande, acompte reçu. Cela règle le point « courriel de notification à Leno'o » resté ouvert (CDC §14.2 point 10).
- **À la cliente, seulement si elle a donné un e-mail** (facultatif) : demande reçue (référence `LOC-`, récapitulatif, lien vers les conditions), réservation confirmée, solde à régler, veille de livraison, retour prévu, remerciement après la clôture.
- **Règles** : WhatsApp reste le canal principal ; l'e-mail ne remplace rien ; un e-mail en échec ne bloque **jamais** une réservation (file avec reprise, comme `EmailNotification`). Gabarits aux couleurs CF, sans or champagne en texte sur ivoire (contraste 2,2:1, étape 1). Domaine d'envoi `crochetfantaisie.com` à vérifier chez Resend (DNS).
- **Reprises** : sur Hobby, la file d'attente n'est reprise qu'**une fois par jour** (voir « Tâches planifiées »). Vérifier dans `notifications.service.ts` que le premier envoi part bien à l'action et que la tâche ne sert qu'aux reprises.
- **Fait quand** : une demande envoie un e-mail à Leno'o ; une cliente avec e-mail reçoit l'accusé ; une cliente sans e-mail n'est jamais bloquée.

**Lot D — Vidéos et liens.**
- **Deux sources** : fichier envoyé (Cloudinary) ou lien (YouTube, TikTok, autre ; liens reconnus à relire dans `video-link.ts`).
- **Où** : hero de l'accueil, galerie (bloc 7, seulement s'il existe de vraies vidéos), fiche robe (robe portée), commande de création (étape « vidéo envoyée »).
- **Pièges** : la politique de sécurité (`frame-src` pour YouTube et TikTok dans `config/security-headers`) ; le consentement (un lecteur tiers dépose des cookies : ne le charger qu'après clic ou consentement) ; le poids sur Cloudinary (privilégier les liens ou des vidéos courtes) ; lecture automatique muette seulement, et arrêt avec `prefers-reduced-motion`.
- **Fait quand** : Leno'o colle un lien TikTok ou YouTube depuis son téléphone et le voit sur la fiche d'une robe.

**Lot E — Promotions.**
- **Règles** : réduction sur le tarif 24 h et le jour supplémentaire (et sur les formules photographe quand leurs montants existeront) ; **jamais** sur la caution ni sur la livraison ; période datée ; arrêt manuel. Le devis serveur applique la promotion et **fige** le prix et la promotion dans la réservation (comme `pricePerExtraDaySnapshot`) ; le contrat figé les reprend. La remise manuelle de Leno'o (v0.4) reste distincte.
- **Affichage** : bannière, prix barré sur les cartes, la fiche et le récapitulatif, avec l'ancien prix annoncé aux lecteurs d'écran.
- **À vérifier** : les offres évoquées par la cliente (premières clientes, fidélité, photographes partenaires) demandent-elles des codes ou des segments ? Voir dans `promotions.service.ts` ce que gère Meëra.
- **Fait quand** : une promotion datée change le devis serveur, le prix barré s'affiche, et le contrat d'une réservation déjà faite ne bouge pas.

**Lot F — Newsletter.**
- **Inscription** par e-mail avec consentement et confirmation, désabonnement en un clic (routes et pages de Meëra), campagnes envoyées par lots. Emplacement : **le pied de page** (décision du 6 déc., maj 8) ; l'appel final (bloc 9) peut le répéter. **Pas de 11ᵉ bloc** (P-18).
- La liste d'attente dormante ne se migre pas : elle ne contient pas d'e-mail.
- Pages légales : confidentialité (finalité, désinscription) et cookies à compléter.
- **Fait quand** : une inscription reçoit son e-mail de confirmation, se désabonne en un clic, et Leno'o envoie une annonce de promotion à ses abonnées.

**Lot G — Analytique.** *(✅ livré, maj 17)* Parcours de location (fiche robe vue → dates choisies → demande envoyée), 18 boutons suivis, scène vidéo (départ, moitié, fin), onglet Analytics adapté (demandes et acomptes lus dans les réservations). Fichiers : `src/lib/analytics/events.ts`, `client.ts`, `track.schema.ts`, `analytics.service.ts`, `analytics-stats.service.ts`, `AnalyticsTracker.tsx`, `ScrollVideo.tsx`, `DressBooking.tsx`, `ReservationModal.tsx`, composants marqués `data-track`, page admin Analytics ; tests `analytics-targets`, `analytics-classify`, `analytics.service`, `analytics-stats.service`. **Reste** : relire politique de confidentialité et cookies (légal en pause) ; vérifier en réel qu'un visiteur ayant accepté apparaît dans l'onglet Analytics.

**Lot H — Infrastructures (admin).** *(maj 8)*
- **Page** `/admin/infrastructure`, **réservée à la propriétaire**, reprise de celle de Meëra (`docs/MONITORING.md` de `boutique-14`) avec trois services : **Neon** (taille de la base, heures de calcul, transfert), **Cloudinary** (crédits du mois) et **Resend** (e-mails envoyés et abandonnés, comptés dans notre base : Resend n'a pas d'API de consommation).
- **Sans Vercel** : on ne reprend ni la collecte Vercel, ni `VercelUsageForm`, ni les variables `VERCEL_*`, ni le rappel « Hobby non commercial » lié à `VERCEL_PLAN`. L'usage Vercel est introuvable sur Hobby.
- **Niveaux et alertes** : Normal, Attention, Avertissement, Critique, Limite atteinte ; une alerte par niveau, par mesure et par mois, envoyée par e-mail à l'adresse de notification ; historique de 30 jours ; bouton « Actualiser ».
- **À relire avant reprise** : `service-limits.ts` porte les plafonds des offres gratuites tels que Meëra les a vérifiés le 1ᵉʳ décembre 2026. Les fournisseurs changent leurs offres, et les comptes de la cliente (§2, étape 0) auront leurs propres limites : les revérifier.
- **Branchement** : la collecte entre dans la tâche quotidienne (voir « Tâches planifiées »).
- **Fait quand** : la page affiche trois cartes (aucune mention de Vercel) ; franchir un seuil envoie un e-mail à Leno'o ; les employées n'y ont pas accès.

**Lot I — Accueil immersif : vidéo pilotée par le scroll.** *(maj 13, 10 déc. 2026 ; remplace maj 8 et maj 12)*
- **Structure validée** : hero → chiffres → scène vidéo plein écran → aperçu « Leno'o » → collection → … Le bloc « Comment fonctionne la location ? » **reste** (la vidéo raconte la création) et passera en **grille d'étapes avec Lenis (lot J)**.
- **Fait** : `ScrollVideo` plein écran (images de repli portrait/paysage, légendes éditoriales) ; `EditorialSection` + `editorial.css` ; `StatsBand` (chiffres lus en base : `home-stats.service.ts`, règle pure `src/lib/home-stats.ts`, test `home-stats.test.ts`) ; `AboutTeaser` ; `/a-propos` en deux colonnes ; vidéos ré-encodées `-g 1` (≈ 2 Mo) ; Cormorant Garamond 300 ajoutée.
- **Reste** : nombres de départ de Leno'o (`STATS_CONFIG`) ; exports vidéo haute définition ; essai sur vrai iPhone ; `npm install && npm run typecheck && npm test` (rien exécuté ici).
- **Fait quand** : la scène avance au doigt en plein écran, recule quand on remonte, se lit en liste sans JavaScript ; aucun chiffre non vérifié publié.

**Lot J — Étapes de location en grille avec défilement fluide (Lenis).** *(✅ livré, maj 14, 10 déc. 2026)* `HowItWorksBlock` (serveur) + `StepGrid` (client, mise en avant au défilement) + `SmoothScroll` (Lenis, accueil seulement) ; `howItWorksGlance` dans `src/content/how-it-works.ts` (RM-79) ; styles dans `editorial.css` ; test ajouté à `tests/unit/content-pages.test.ts`. **Dépendance** : `lenis` (`^1.3.4`, à verrouiller par `npm install`). **Reste** : `npm install` puis typecheck (l'import dynamique de `lenis` n'a pas pu être vérifié) ; essai sur Mac/PC avec molette et sur iPhone (scène vidéo collée + Lenis) ; placer le bloc après la collection quand elle existera.

**Étape 8 — accueil complet.** *(✅ code livré, maj 15)* Voir §17.2 du CDC v1.15. Blocs : `CollectionBlock` + `FeaturedSlider` (client), `HowItWorksBlock`, `OccasionsBlock`, `PhotographersTeaser`, `CustomTeaser`, `GalleryBlock` (retiré tant que `HOME_GALLERY` est vide), `FaqExtract`, `FinalCta` ; requête `listHomeDresses` ; styles `landing.css`.

**Lot L — CGU et CGV.** *(⏸ mis de côté le 10 déc. 2026)* La fondatrice n'a pas de régime légal : le brouillon des CGU et CGV est **retiré** (aucune page, aucun lien). Le légal entier est en pause (voir `docs/CONFORMITE-LEGALE.md` §8) ; à reprendre avec le Juriste AKATech une fois le statut choisi.

**Lot K — Catalogue réel au déploiement.** *(nouveau)* `prisma/seed-data/dresses.ts` + `public/robes/` ; démos supprimées ; `build:vercel` lance le seed. **Reste** : Leno'o envoie photos et informations des robes (référence, nom, description, occasions, tailles et mesures, prix 24 h, jour supplémentaire, caution, valeur de remplacement, entretien) ; **la migration `init` à générer** (bloquant).

**Déploiement automatique des migrations.** *(lot A ; guide : `docs/DEPLOIEMENT-AUTOMATIQUE.md`)*
- **État du projet complet (7 déc.)** : `vercel.json` a **déjà** un `buildCommand` (en production : `npm run build:vercel`, sinon `npm run build`) et une tâche quotidienne `/api/cron/send-emails` à 06:00. `build:vercel` vaut `prisma generate && prisma migrate deploy && next build`. Les migrations s'appliquent donc déjà automatiquement en production, **mais `prisma/migrations` n'existe pas** : `migrate deploy` ne créerait aucune table.
- **À faire** : (1) générer la migration `init` sur une branche Neon (`npx prisma migrate dev --name init`) et la committer ; (2) transformer la **contrainte d'exclusion** (`prisma/sql/occupation_no_overlap.sql`, CDC §9.3) en vraie migration, avec une date postérieure à `init` ; (3) **seed** : `prisma/seed.ts` est idempotent (`upsert`), refuse `SEED_DEMO` en production et réaligne le compte propriétaire sur `ADMIN_EMAIL` et `ADMIN_PASSWORD`. *Proposition* : l'ajouter à `build:vercel` comme chez Meëra (`... prisma migrate deploy && (prisma db seed || echo "ATTENTION : seed échoué") && next build`) pour que le compte propriétaire existe dès le premier déploiement ; sinon le lancer une fois à la main ; (4) `DATABASE_URL` et `DIRECT_URL` disponibles à la construction de l'environnement Production ; (5) base déjà préparée à la main : `prisma migrate resolve --applied <nom>` avant le premier déploiement.
- **Prudence** : jamais `migrate dev` ni `migrate reset` en production ; l'« Instant Rollback » de Vercel remet l'ancien code, pas l'ancienne base, donc des migrations **additives** ; une migration destructive se prépare sur une branche Neon.

**Hébergement : Hobby pour développer, Pro dès l'usage commercial.** *(décision 9, avec vérification du 7 déc.)*
- **Décision de Leno'o** : Hobby pour le moment, Pro quand le site aura un flux considérable.
- ⚠ **Correction** : la règle de Vercel **ne dépend pas du trafic**. D'après ses règles d'usage équitable (page consultée le 7 déc. 2026), les équipes Hobby sont limitées à un **usage personnel non commercial** ; tout usage commercial exige un plan Pro ou Enterprise (`https://vercel.com/docs/limits/fair-use-guidelines`). Un site qui prend des réservations et des paiements pour une entreprise est un usage commercial.
- **Conséquence** : Hobby convient au **développement et à la recette** (aperçus, essais SasPay en bac à sable). **Avant la première vraie réservation ou le premier vrai paiement**, passer en Pro, avec le compte au nom de la cliente (CDC §14.2 point 1). Date à fixer avec Leno'o.
- Sur Pro, les tâches planifiées plus fréquentes redeviennent possibles (l'expiration des demandes toutes les 15 minutes, RM-70).

**Tâches planifiées.** Aujourd'hui seule `/api/cron/send-emails` est planifiée ; `/api/cron/reservations` (expiration) et `/api/cron/retention` existent mais ne sont pas planifiées ; `/api/cron/daily` n'existe pas.
- Sur Hobby : **une seule tâche par jour** (d'après le A_LIRE de Meëra) ; **ne pas ajouter** l'entrée `*/15 * * * *` prévue à l'étape 7.
- **Une seule route** `/api/cron/daily` (`0 6 * * *`), comme chez Meëra (`daily-job.service.ts`), qui enchaîne, une étape en échec n'empêchant pas les suivantes : (1) expiration des demandes (`releaseExpiredHolds`, RM-70) ; (2) collecte des infrastructures (lot H) ; (3) e-mails en attente (lot C) ; (4) newsletter (lot F) ; (5) rétention.
- Le calendrier reste juste même avec une expiration quotidienne : une demande échue est **libérée à la volée** à l'affichage et à la création (RM-57) ; seul le statut « Demandée » peut rester affiché jusqu'au passage suivant.
- Les trois routes restent utilisables **à la main** (`curl` avec `CRON_SECRET`).

**Restent à trancher (maj 9).**
1. **`RESERVATION_ENABLED=0`** (décision 6, sans réponse) : proposition retenue par défaut, à confirmer.
2. **Paiement tardif** après expiration (décision 10, sans réponse) : proposition retenue par défaut, à confirmer.
3. **Listes de communes et de quartiers de Bouaké** : à fournir par Leno'o.
4. **Retour de la robe** : adresse et horaires où la cliente la rapporte ; D-38 et RM-55 à reformuler au CDC v1.12.
5. **Caution** : puisqu'elle est remise à la remise de la robe, recaler `depositDueAt` et le réglage « échéances de la caution » (étape 7) sur la remise.
6. **Frais de livraison et d'expédition** : une grille (par quartier pour les réservations, par destination pour les achats V2) est nécessaire pour proposer le paiement complet en ligne ; sinon « à confirmer » et pas de paiement en ligne de l'article.
7. **Date de passage en Pro** (avant la première vraie réservation).
8. **Solde en ligne** : non retenu pour les réservations ; à rouvrir si Leno'o le demande.
9. **Rétention des réservations** *(découvert pendant le lot A)* : `customer-data.service.ts` ne couvre que les commandes de la boutique. L'adresse, la position GPS et le contrat figé des clientes de location ne sont jamais anonymisés, et un client sans commande ancien pourrait être anonymisé malgré une réservation ouverte. À construire avant la mise en ligne ; **durées à valider** (obligations de conservation des contrats et de la comptabilité).
10. **Caution due à la remise** *(conséquence de la décision 1)* : la règle RM-27 (caution due 14 jours avant, `depositDueAt`, `isDueImmediately`, messages, contrat, réglages) touche environ 20 fichiers ; la recaler sur « à la remise » est un chantier à part, à faire avant la mise en ligne.
12. **Mise en route SasPay** *(lot B)* : compte marchand au nom de Leno'o, webhook, essai en bac à sable (liste dans `docs/PAIEMENT-EN-LIGNE.md`), **puis Vercel Pro avant le premier vrai paiement**.
13. **Alerte « paiement à vérifier »** : pour l'instant seulement le bandeau sur la fiche et les journaux ; l'e-mail à Leno'o vient avec le lot C. Souhaitez-vous aussi une page listant tous les paiements à vérifier ?
11. **Textes de retour** : « le retour a lieu à la même heure » (RM-55, confirmation, message WhatsApp, conditions) à reformuler puisque la cliente rapporte la robe ; adresse et horaires du retour à fournir.

---

## 5. Schéma Prisma : résumé des changements

```prisma
// Product (= modèle de robe) — champs ajoutés
kind               ProductKind @default(RENTAL) // RENTAL | SALE | QUOTE (SALE et QUOTE : V2)
audience           ProductAudience @default(WOMEN) // WOMEN | MEN (MEN : V2, P-17)
reference          String?     @unique          // R001…
price24h           Int?
pricePerExtraDay   Int?
pricePhotoShoot    Int?
pricePhotoHalfDay  Int?
pricePhotoExtraHour Int?
depositAmount      Int?        // caution, 30 000 à 50 000
replacementValue   Int?
careInstructions   String?
// retiré : weightGrams

// ProductVariant (= exemplaire) — champs ajoutés
size          String
measurements  Json?
isAdjustable  Boolean @default(false)
condition     String?  // dont « En confection » pour un exemplaire sur mesure (RM-46)
bufferHours   Int     @default(24)
occupations   Occupation[]

model Occupation {
  id                String    @id @default(cuid())
  variantId         String
  variant           ProductVariant @relation(fields: [variantId], references: [id])
  startsAt          DateTime
  blockedUntil      DateTime  // retour + battement
  type              OccupationType // RESERVATION | BLOCK
  reservationItemId String?
  reason            String?
  releasedAt        DateTime?
  createdAt         DateTime  @default(now())
  @@index([variantId, startsAt])
}
// + contrainte EXCLUDE en SQL brut (CDC §9.3)

model Reservation { /* CDC §9.2 */ }
model ReservationItem { /* CDC §9.2 */ }
model ReservationPayment { /* CDC §9.2, RM-23 */ }
model ReservationStatusHistory { /* repris de OrderStatusHistory */ }
model Inspection { /* CDC §9.2 */ }
model WaitlistEntry { /* CDC §9.2 */ }

enum ReservationStatus { REQUESTED CONFIRMED IN_PRODUCTION READY PICKED_UP RETURNED CLOSED EXPIRED CANCELLED }
enum DepositStatus { NOT_DUE EXPECTED RECEIVED REFUNDED PARTLY_WITHHELD FULLY_WITHHELD }
enum RentalPaymentKind { DOWN_PAYMENT BALANCE DEPOSIT_RECEIVED DEPOSIT_REFUNDED DAMAGE_WITHHELD CLEANING_WITHHELD LOSS_COMPENSATION LATE_PENALTY REFUND EXTRA_CHARGE_PAID }
enum RentalPaymentMethod { WAVE ORANGE_MONEY MTN_MONEY MOOV_MONEY CASH OTHER }
enum RentalMode { EVENT PHOTO_SHOOT PHOTO_HALF_DAY }
enum ReservationLineKind { AVAILABLE MADE_TO_MEASURE }
enum ProductAudience { WOMEN MEN }
```

**Ajouts de l'étape 6 (v0.4).**

```prisma
// Reservation — champs ajoutés
deliveryFee           Int?       // null = « à confirmer » (RM-03), jamais compté comme 0
discountReason        String?
pickedUpAt, returnedAt, closedAt  DateTime?
contractIssuedAt, contractSignedAt  DateTime?
settlementValidatedAt DateTime?  // décompte du retour validé (RM-64)
depositRefundDueAt    DateTime?  // retour + depositRefundHours (RM-62)
@@index([status, returnAt]) @@index([depositRefundDueAt])

// Inspection : cleaningAmount Int? ; @@unique([reservationItemId, stage])
enum InspectionOutcome { GOOD DIRTY DAMAGE LOSS }          // DIRTY : rendue sale (D-34)
enum RentalPaymentKind { …, EXTRA_CHARGE_PAID }            // complément payé (RM-60)
// StoreSettings : depositRefundHours Int @default(24)

model CreationOrder { /* reference CRE-…, customerId, title, modelName, details, totalAmount, advanceAmount, shipping,
                         deliveryAddress, promisedAt, status, videoSentAt, deliveredAt, cancelledAt, cancelReason, internalNote */ }
model CreationPayment { /* kind ADVANCE | BALANCE | REFUND, method, amount, receivedAt, providerRef, recordedById, note, voidedAt, voidReason */ }
model CreationStatusHistory { /* fromStatus, toStatus, actorId, note */ }
enum CreationOrderStatus { REQUESTED ADVANCE_RECEIVED IN_PRODUCTION VIDEO_SENT BALANCE_RECEIVED DELIVERED CLOSED CANCELLED }
```

Les noms d'enums réellement utilisés dans le schéma (`DepositStatus`, `RentalPaymentKind`) sont ceux du fichier `prisma/schema.prisma` ; le bloc d'enums ci-dessus (étape 0) reste indicatif.

**Ajouts (maj 7 à 9).** Relevé sur `prisma/schema.prisma` du projet complet (7 déc.) : `prisma/migrations` n'existe pas, ces ajouts entrent donc dans la migration `init`.

```prisma
// Reservation : commune et position facultative (lot A, FAIT en v0.8)
deliveryCommune       String?  // commune ; le quartier reste dans deliveryAddress (« quartier ⏎ adresse »)
deliveryLatitude      Float?   // bouton GPS, facultatif ; la paire est complète ou absente
deliveryLongitude     Float?

// Lot B, FAIT en v0.9 :
//   ReservationPayment.providerRef  String? @unique      (anti-doublon de webhook)
//   RentalPaymentMethod             … | OTHER | SASPAY
//   enum PaymentAttemptStatus       PENDING | SUCCEEDED | FAILED | REVIEW
//   model ReservationPaymentAttempt (réservation, montant figé, session, identifiant de transaction, motif « à vérifier »)
// B2 (achats d'articles, V2) : une table sur le même modèle, rattachée à Order, à ajouter à ce moment-là.
```

Les modèles des lots C à F et H (promotions, newsletter, médias du hero et vidéos, courriels, surveillance des services) viennent des migrations `promotions`, `newsletter`, `usage_video_and_hero_media`, `online_payments` et `monitoring` de `boutique-14` : **relire leur `schema.prisma` avant de les copier** et les ajouter à la migration initiale tant qu'elle n'est pas générée. `WaitlistEntry` ne change pas (dormant).

`StoreSettings` : ajouter les paramètres du CDC §9.2, retirer `waveNumber` et `depositAmount` (remplacés par `paymentNumbers` et `downPaymentPercent`), garder `sellerWhatsApp`, réseaux et textes. Prévoir des paramètres explicites pour la pénalité de retard de retour (10 % de la caution par jour), les frais de livraison par quartier (500 à 1 000 FCFA) et le délai maximal de restitution de la caution (24 h après retour et contrôle). Ne pas ajouter de taux pour le retard de paiement du solde avant validation.

---

## 6. Ajustements métier à intégrer après les dernières précisions cliente

Ces règles sont plus récentes que certaines hypothèses du plan initial. Elles doivent être reflétées dans les fonctions métier, les paramètres administrables, les tests et les textes affichés.

| Sujet | Règle à appliquer | Impact technique |
|---|---|---|
| Retard de retour | 10 % par jour, calculés sur le montant de la caution et non sur le prix de location | `src/lib/rental/late-fee.ts`, tests unitaires, détail de réservation et ligne de paiement `LATE_FEE`. Vérifier la règle d'arrondi et le calcul par jour avec Leno'o. |
| Tolérance de retard | Aucun délai de grâce confirmé | Ne pas coder la tolérance proposée dans une ancienne version. Prévoir un paramètre seulement après décision de la cliente. |
| Restitution de caution | Au plus tard 24 h après le retour, après vérification de la robe | Statut de caution, tâche/alerte admin, échéance de restitution et tests. Une retenue justifiée doit être enregistrée séparément. |
| Sur mesure destiné à l'achat | Prix fixe par modèle | Fiche modèle et bouton d'achat sur mesure : afficher le prix défini pour le modèle. Ce parcours n'utilise ni calendrier de location, ni caution, ni occupation. |
| Livraison à Bouaké | 500 à 1 000 FCFA selon le quartier | Renseigner les zones et frais dans `DeliveryZone` ; le montant doit être déterminé selon le quartier choisi, pas inventé par le front-end. |
| Expédition à Abidjan | Expédition par les gares disponibles ; livraison finale éventuelle si une représentante est trouvée | À prévoir pour les produits vendus / créations crochet en V2. Ne pas étendre la location de robes hors de Bouaké. |
| Retard de paiement du solde | Une pénalité existe, mais ses modalités ne sont pas connues | Garder la règle non activée et non calculée tant que taux, base de calcul, date d'exigibilité et éventuelle tolérance ne sont pas confirmés. |
| Paiement et caution *(7 déc., maj 9)* | **Pour réserver, seul l'acompte est payé** (en ligne si possible). **Caution en main propre** : remise par la cliente à la remise de la robe, rendue en main propre quand elle rapporte la robe. Jamais par SasPay | Lignes `DEPOSIT_RECEIVED` et `DEPOSIT_REFUNDED` (espèces) saisies par Leno'o, comme depuis la v0.4 ; D-32 bloque la remise tant que la caution n'est pas saisie comme reçue ; **la caution n'est plus attendue avant la remise** : `depositDueAt` et le réglage « échéances de la caution » (étape 7) sont à recaler sur la remise. Le paiement en ligne ne crée jamais de ligne de caution. |
| Retour par la cliente *(7 déc., maj 9)* | **La cliente rapporte la robe elle-même** à Leno'o et reprend sa caution sur place (point CDC §14.1-23 réglé) | Restent à fixer l'adresse et les horaires du retour. D-38 et RM-55 (« la robe est livrée chez la cliente, le retour a lieu à la même heure ») sont à reformuler au CDC v1.12 : livraison chez la cliente, retour par la cliente. |
| Plus de teaser *(6 déc.)* | `/` est l'accueil complet ; la liste d'attente est dormante | Étape 2 : route fermée, écran masqué, pas de migration. La mise en ligne attend la photo du héros et les textes. |
| Coordonnées de livraison *(6 déc., maj 9)* | Latitude et longitude capturées par le bouton GPS, **facultatif** ; ce sont des données personnelles | Étape 5 « Maj 9 » : validation serveur, jamais publiques, anonymisées avec le reste, page de confidentialité complétée ; pastille « GPS manquant » dans l'admin. |

### 6.1 Distinction impérative des parcours

- **Location d'une robe :** disponible à Bouaké uniquement ; calendrier, acompte de 50 %, caution, contrat, retrait et retour.
- **Achat d'un modèle sur mesure :** prix fixe par modèle ; demande de commande via WhatsApp selon le processus validé ; aucun calendrier de location ni caution.
- **Vente de produits crochet / accessoires :** fonctionnalité commerciale prévue en V2 ; expédition à Abidjan par gare et livraison finale conditionnelle à la disponibilité d'une représentante.

Ne pas confondre l'expédition des produits vendus avec la livraison ou la location de robes.

### 6.2 Tests à ajouter ou à corriger

*Couverts en v0.4 (`desk-*.test.ts`, `reservations-admin.service.test.ts`, `creations.service.test.ts`, `blocks.service.test.ts`)* : pénalité sur la caution jamais sur la location, un jour de retard = 10 %, retenue d'entretien ou de réparation distincte de la pénalité, caution à restituer sous 24 h (échéance et alerte), aucune pénalité de retard de solde, gel des montants du contrat, annulation disponible / en confection / mixte, perte (D-33), remise bloquée sans caution. Restent à écrire : zone de livraison déterminée par la zone configurée (le montant est aujourd'hui saisi à la main avec des suggestions), absence de location hors Bouaké (étape 8), prix fixe du sur mesure à l'achat (étape 8).

- Vérifier que la pénalité de retard de retour est calculée sur la caution, jamais sur le prix de location.
- Vérifier qu'un retard d'un jour applique la règle de 10 % selon la convention de calcul validée.
- Vérifier que le montant de caution à restituer est traité au plus tard dans le délai de 24 h après le retour et le contrôle.
- Vérifier qu'une retenue d'entretien ou de réparation est distincte de la pénalité de retard.
- Vérifier que le prix fixe d'un modèle sur mesure à l'achat n'active pas de caution ni de réservation.
- Vérifier que les frais de livraison de Bouaké sont déterminés à partir de la zone configurée.
- Vérifier qu'aucune option de location hors de Bouaké n'est proposée.
- Vérifier qu'aucune pénalité de retard de solde n'est calculée tant que ses paramètres ne sont pas validés.
- Vérifier qu'une robe louée 24 h le 27 est occupée les 27 et 28 et de nouveau disponible le 29 (battement de 24 h, RM-49).
- Vérifier qu'une période qui ne laisse pas le battement avant la réservation suivante est refusée côté serveur et désactivée dans le calendrier (RM-50).
- Vérifier que l'état « Réservé » apparaît dès l'enregistrement d'une demande, disparaît à son expiration et ne révèle ni statut ni nom (RM-51, RM-14).

### 6.3 Retours de la cliente du 11 décembre 2026 (maj 19) — chantiers

Détail des réponses et décisions : CDC v1.18, §26. **Rien de ce tableau n'est codé en v0.17** (correction du dépôt et documents seulement) ; les lots D et F, préparés à part, ne sont pas touchés.

| # | Sujet | Chantier | Taille | Où |
|---|---|---|---|---|
| R1 | Numéro WhatsApp de la marque | Mettre **+225 07 09 06 25 50** dans « Réglages » (la valeur vit en base) ; l'ancien numéro, indiqué personnel, ne doit plus s'afficher (site, contrat PDF, messages). Aucun code. | S | back-office Réglages |
| R2 | Aucune tolérance de retard | Rien à coder (déjà sans tolérance) ; retirer la mention de tolérance des textes et de P-02 | S | CDC, `/conditions-de-location` |
| R3 | Photos de contrôle à la livraison facultatives | Ne plus exiger 2 photos minimum pour remettre la robe (RM-29, RM-63) ; garder l'ajout de photos | M | `reservations-admin.service`, fiche, tests |
| R4 | Annulation 72 h, puis 80 % / 20 % après solde | Étendre RM-28 : **attendre Q-R2** (cas entre 72 h et le solde) avant de coder | M | calcul d'annulation, fiche, tests |
| R5 | Paiement reçu après expiration | Enregistrer l'opération et lever l'alerte « À rembourser », sans réactiver (aujourd'hui : tentative « à vérifier », rien d'enregistré) ; réutiliser l'e-mail d'alerte du lot C | M | `reservation-online-payments.service`, fiche, `RESERVATION_PAYMENT_REVIEW_SELLER` |
| R6 | Livraison à Abidjan | Zone Abidjan (dès 1 500 FCFA) dans `DeliveryZone` et le formulaire ; **attendre Q-R1** pour la location | M | zones de livraison, formulaire |
| R7 | Frais de livraison facturés séparément | Ligne distincte au solde, hors loyer (§14.1 n° 24, Q-R12) | S | registre des paiements |
| R8 | Dates de référence | Export et chiffres : livraisons à la date effective de livraison, recettes à la date de réception du paiement (RM-60, RM-72) | M | `export`, « Aujourd'hui » |
| R9 | Catalogue de 5 robes | Saisir les robes à réception ; ne présenter les 3 modèles transmis ni comme catalogue ni comme robes à louer (Q-R6) | S | back-office Robes, textes |
| R10 | Textes des conditions | Réserver un mois à l'avance (conseil), essayage insatisfaisant, durée minimale 1 jour, caution rendue quelques heures après vérification, livraison payante séparément | S | pages de contenu (réglages) |
| R11 | Identité légale | Nom, immatriculation, adresse de l'entreprise (légal mis de côté) | S | Réglages, mentions légales |
| R12 | Chiffres de l'accueil | « Plus de 50 clientes » si la cliente valide (RM-78, Q-R8) | S | bandeau de chiffres |
| R13 | Témoignages | Section d'avis ; captures WhatsApp = données de clientes : accord et masquage (Q-R9) | M | accueil, contenus |

---

## 7. Leçons de Meëra à ne pas reproduire
1. **Un test en échec n'est jamais livré.** Dans Meëra, le changement de schéma du formulaire de commande (case de vérification) avait laissé les tests du service de commandes en échec, faute d'avoir mis à jour leur jeu de données. Chaque changement de schéma `zod` met à jour les fixtures dans le même commit.
2. **Une route déplacée est supprimée**, pas seulement redirigée : l'ancienne page `/boutique` était restée dans le code après son déplacement sur la landing.
3. **Pas de doublon de logique** : un seul module JSON-LD, une seule source pour les montants.
4. **Archives propres** : jamais de `.env` dans un zip ; le dossier `public/` (logo, polices, favicons) toujours inclus quand on livre le projet complet.
5. Le cahier des charges suit le code : chaque livraison met à jour le CDC (§16, journal) avec ce qui est réellement fait.

---

## 8. Avant chaque livraison
- [ ] `npm test` au vert
- [ ] `npx tsc --noEmit` sans erreur
- [ ] `npm run build` réussi
- [ ] Contrôle visuel Playwright sur accueil, fiche robe, réservation, admin mobile
- [ ] Migrations appliquées sur une branche Neon de test
- [ ] Aucun secret dans le dépôt ni dans l'archive
- [ ] CDC mis à jour (décisions, statuts ✅ / 🔶, journal)
- [ ] Liste « Vérifier à la main » du README exécutée sur une branche Neon (contrainte d'exclusion, deux demandes simultanées, expiration)
- [ ] Schémas `docs/flows/` mis à jour si un parcours change
- [ ] Aucun fichier de `boutique-14` modifié : les briques de Meëra sont copiées dans `crochet-fantaisie`, jamais éditées à la source
- [ ] Aucune clé (SasPay, Resend, Cloudinary) dans le dépôt, dans un zip ni dans une conversation
- [ ] Migrations essayées sur une branche Neon avant le déploiement automatique (`docs/DEPLOIEMENT-AUTOMATIQUE.md`)
- [ ] Aucune tâche planifiée plus fréquente qu'une fois par jour (Vercel Hobby)

---

## 9. Mises à jour
| Date | Changement |
|---|---|
| 26 nov. 2026 | Première version |
| 27 nov. 2026 | Compléments de la cliente (CDC v1.1) : `damage.ts` (entretien, perte avec imputation), types `CLEANING_RETENTION` et `LOSS_COMPENSATION`, exemplaire sur mesure créé à la confirmation, remise bloquée sans caution, bouton d'achat sur mesure vers WhatsApp. Dernières précisions : pénalité de retour à 10 % de la caution par jour, restitution de caution sous 24 h après contrôle, prix fixe par modèle sur mesure à l'achat, livraison Bouaké à 500–1 000 FCFA selon le quartier ; expédition Abidjan réservée aux produits vendus en V2. Pénalité de retard de solde et tolérance de retard de retour encore à préciser. |
| 27 nov. 2026 (suite) | Landing à 10 blocs et pages dédiées (`/collection`, `/photographes`, `/sur-mesure`, `/faq`, `/contact`) ; champs `audience` et `kind` (RENTAL / SALE / QUOTE) ; un seul niveau de catégorie visible en V1. Contenu de la collection homme et règle d'adresses V2 laissés ouverts. |
| 27 nov. 2026 (suite 2) | Calendrier interactif sur la fiche robe (RM-48 à RM-51) : sélection des dates, remise en disponibilité après 24 h, réservations planifiées sur une même robe, état « Réservé » (bandeau rouge, photo en noir et blanc) ; libération à la volée des demandes expirées ; token `--color-reserved` ; tests ajoutés (§6.2). |
| 27 nov. 2026 (suite 3) | Références d'interface (CDC §4.8) : header translucide, menu plein écran, hero avec filigrane, slider 4 s, barre d'onglets entre collections (V2), bannière cookies en panneau du bas. |
| 28 nov. 2026 | Logo reçu : token `--color-green: #0C2014` (vert du logo) à la place de l'émeraude ; favicon et icônes fournis. Le projet Meëra sera repris en ne changeant que le cœur métier et en redessinant selon By Leno'o. |
| 28 nov. 2026 (2) | Nouvelles décisions (CDC v1.6) : essayage à domicile (D-36), deux parcours séparés (D-37), **commande de création** (RM-52 : avance, confection, vidéo, solde, livraison) à suivre dans le back-office avec ses paiements : nouveau modèle `CreationOrder` et lignes de paiement d'avance et de solde, écran « Commandes de création » (étape 6) ; `fittingFee` devient « à confirmer » (RM-34) ; coordonnées de la marque dans les réglages. |
| 28 nov. 2026 (3) | Réponses de la cliente (CDC v1.7) : essayage à la livraison après 100 % du paiement et gratuit ; **livraison chez la cliente, plus de retrait** (`Fulfillment` et `fulfillment` supprimés, `deliveryAddress` obligatoire) ; `fittingFee` et le type de paiement `FITTING_FEE` supprimés ; `creationAdvancePercent` (50) ajouté aux réglages ; création : avance de 50 %, solde avant la livraison. |
| 30 nov. 2026 | **Étapes 3 et 5 livrées** (CDC v1.8) : écran « Robes » (`DressForm`, `dresses-admin.service`, exemplaires par identifiant, publication conditionnée, redirection des anciens liens) ; demande de réservation (`request.ts`, `quote.ts`, `reservations.service`, routes devis et création, modal `#reserver`, page de confirmation, libération à la volée). `NEXT_PUBLIC_RESERVATION_ENABLED` **ouvert par défaut** (seul `0` ferme) ; menu et pied de page limités aux pages existantes ; accueil « Découvrir la collection ». `ReservationItem.pricePerExtraDaySnapshot` facultatif. Seed : robes de démonstration (les produits démo de Meëra seraient devenus des robes sans tarif). Schémas des parcours dans `docs/flows/`. Non vérifié hors ligne : build, typecheck complet, lint, Prisma, PostgreSQL réel. |
| 5 déc. 2026 | **Étape 6 livrée** (CDC v1.9) : back-office des réservations (« Aujourd'hui », liste, fiche, paiements par lignes, caution, annulation calculée, décompte du retour, contrôle photo, contrat PDF figé, messages WhatsApp, planning, blocages, ligne sur mesure à la confirmation) et commandes de création ; numéros de paiement dans `/admin/parametres/paiements`. Schéma : champs de réservation, `cleaningAmount`, issue « rendue sale », `EXTRA_CHARGE_PAID`, `depositRefundHours`, trois modèles de création. Calculs purs dans `src/lib/rental/desk/` (à comparer aux calculs v0.2 s'ils existent, §3.5). Vérifié avec le vrai Vitest et les vrais types Prisma (client généré sans moteur) ; non vérifié : build, lint, typecheck du dépôt complet, PostgreSQL réel. |
| 6 déc. 2026 | **Étape 7 livrée** (CDC v1.10) : expiration automatique des demandes (`GET /api/cron/reservations`, RM-70), écran « Réglages de la location » (RM-71), export Excel et PDF des réservations d'une période (RM-72), accès propriétaire et traces d'audit (RM-73). Aucun changement du schéma Prisma. Classeur Excel écrit sans `write-excel-file` ; réglages posés dans `admin/parametres/location` pour ne pas écraser l'écran d'origine. Vérifié sur un banc d'essai minimal compatible Vitest (pas le vrai Vitest), TypeScript strict avec déclarations de remplacement, classeur relu par `openpyxl`, PDF relu par `pdftotext` ; non vérifié : build, lint, typecheck du dépôt complet, vrai Vitest, types Prisma réels, PostgreSQL réel, tâche sur Vercel. |
| 6 déc. 2026 | **Étape 8 commencée** (CDC v1.11) : six pages de contenu alimentées par les réglages (RM-74), garde-fou « rien d'inventé » testé (RM-75), conditions provisoires signalées (RM-76), référencement local (RM-77), dossier de recette et de lancement. Aucune migration, aucune dépendance. Le menu, le pied de page, le plan du site et l'accueil n'étaient pas dans les fichiers reçus : ils se branchent en deux lignes (CDC §14.2 point 19). Vérifié sur le banc d'essai minimal compatible Vitest (pas le vrai Vitest) ; non vérifié : build, lint, typecheck des composants, rendu dans le vrai en-tête, Lighthouse. |
| 6 déc. 2026 (maj 7) | **On travaille dans By Leno'o ; Meëra est terminé** (réserve de briques : `boutique-14.zip`). **Teaser désactivé** (liste d'attente dormante, accueil complet préalable à toute mise en ligne). **Demande de réservation révisée** : nom et prénom complets, téléphone, commune, adresse précise, bouton GPS (latitude et longitude) avant l'envoi, e-mail toujours facultatif. **Caution en main propre**, hors paiement en ligne. **Étape 9** : briques de Meëra (SasPay, Resend, vidéos et liens, promotions, newsletter, analytique), lots A à G ; point d'hébergement sur les tâches planifiées. Aucun fichier de code touché par cette mise à jour ; CDC à passer en v1.12. |
| 6 déc. 2026 (maj 8) | **Paiement et caution** : acompte demandé à la réservation, paiement en ligne partiel ou total, **caution à part en main propre** (remise à la remise de la robe, rendue au retour) ; retour par la cliente (à confirmer). **Accueil immersif** : vidéo pilotée par le scroll au bloc 3 (lot I, code livré en v0.7). **Pied de page** : newsletter. **Infrastructures** : page admin de Meëra reprise sans Vercel (lot H). **Déploiement** : migrations automatiques en production via `vercel.json` (guide livré en v0.7). **Hébergement** : Hobby, une seule tâche quotidienne `/api/cron/daily`, l'entrée `*/15` de l'étape 7 abandonnée. **Livré en v0.7** : nom et prénom complets, position GPS (modules, bouton, adaptateur zod), scène vidéo, trois guides ; 42 tests. Branchements, SasPay, e-mails, promotions, newsletter et infrastructures restent à faire. |
| 7 déc. 2026 (maj 9) | **Décisions de Leno'o** : caution en main propre (pour réserver, seul l'acompte) ; la cliente rapporte la robe ; commune et quartier ; GPS facultatif ; nom complet en un champ ; paiement en ligne de l'acompte (et de l'article avec livraison ou expédition en V2) ; frais SasPay déduits ; Hobby « pour le moment ». **Relevé du projet complet** : `vercel.json` lance déjà les migrations en production, mais `prisma/migrations` n'existe pas ; `DeliveryZone` appartient aux commandes, pas aux réservations (commune et quartier = deux nouveaux champs) ; `ReservationPayment.providerRef` n'est pas unique et aucune méthode « en ligne » n'existe ; seed idempotent. **Corrections** : les types de paiement de la caution sont `DEPOSIT_RECEIVED` et `DEPOSIT_REFUNDED` (la maj 8 écrivait `DEPOSIT_IN` et `DEPOSIT_REFUND`) ; les listes d'enums du §5 sont alignées sur `schema.prisma` ; Vercel réserve Hobby à l'usage non commercial, quel que soit le trafic. Sans réponse : `RESERVATION_ENABLED=0` et paiement tardif (propositions retenues par défaut). |
| 7 déc. 2026 (maj 10) | **Lot A fait (v0.8)** : nom complet (deux mots), commune puis quartier (`deliveryCommune`, le quartier reste dans `deliveryAddress`), GPS facultatif (`DELIVERY_POSITION_REQUIRED = false`, jamais dans la page publique), teaser retiré (liste d'attente dormante, route en 503, vanne `RESERVATION_ENABLED=0` conservée), aide `npm run db:occupation`. **Découvert** : la rétention ne couvre pas les réservations ; la caution due 14 jours avant (RM-27) touche environ 20 fichiers ; `vercel.json` lançait déjà les migrations en production (la maj 8 demandait de les ajouter à tort). **Écarts** : pas de colonne `deliveryNeighborhood` ; `0` ne rend pas le catalogue visible (décision 6 sans réponse). |
| 7 déc. 2026 (maj 11) | **Lot B fait côté code (v0.9)** : paiement en ligne de l'acompte par SasPay (frais déduits, caution jamais en ligne), garde-fous (montant du registre, webhook signé puis vérification, montant et devise, idempotence, « à vérifier » plutôt que d'enregistrer au hasard), bloc « Payer l'acompte en ligne » sur la confirmation, bandeau « paiement en ligne à vérifier » sur la fiche admin, guide `docs/PAIEMENT-EN-LIGNE.md`. **Vérifié ici** : 41 tests purs, 23 scénarios du service sur base simulée, aucune régression. **Non vérifié** : Prisma et la base, le format réel des webhooks (à calibrer en bac à sable), le navigateur. **À faire** : mise en route SasPay, Vercel Pro avant l'argent réel, e-mail d'alerte (lot C), B2. |

## Mise à jour maj 18 (10 déc. 2026, v0.16)
- Lot C fait (voir ci-dessus et docs/EMAILS-LOCATION.md) ; lot G (légal de côté) fusionné.
- Site public : thème vert (fonds verts, textes blancs, survol or), en-tête FIXE sans fond en haut de page puis vert au défilement, un seul
  logo (monogramme sans fond, en-tête, pied de page, menu, cookies), héros et titres de la maquette « Aria Verde » (capitales Bodoni Moda,
  une ou deux lettres Pinyon Script sur TOUS les titres de section, même taille partout), textes et titres jusqu'à la marge (gouttière de
  Meëra), landing en deux colonnes sur ordinateur et une colonne sur téléphone.
- Slogan : « Robe événementielle à Bouaké » ; accroche : « Tissées avec passion, portées avec élégance. »
- Scène « atelier » : séquence de 120 images WebP par format (portrait / paysage) découpée dans les deux nouvelles vidéos, pilotée par le
  scroll dans un canvas (technique de Meëra) ; la vidéo n'est plus téléchargée par la page.

## Mise à jour maj 19 (11 déc. 2026, v0.17)
- **Correction du build** : les pages CGU et CGV et leurs fichiers (retirés par le lot G) étaient restés dans le dépôt, d'où l'échec de compilation (`TERMS_TEXTS_VALIDATED`). Suppression listée dans `MANIFESTE-v0.17.txt` et `scripts/nettoyage-v0.17.sh`.
- **Retours de la cliente du 11 déc.** intégrés au CDC v1.18 (§26) et au plan (§6.3, chantiers R1 à R13). **Lot H** : déjà livré (page `/admin/infrastructure`, propriétaire seulement, Neon, Cloudinary, Resend, alertes e-mail), non retravaillé.
