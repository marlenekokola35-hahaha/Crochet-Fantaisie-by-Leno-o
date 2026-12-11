# Crochet Fantaisie by Leno’o

Site de **location de robes événementielles à Bouaké** (réservation confirmée via WhatsApp). Projet repris de la boutique Meëra Kinks : le socle
technique est conservé (Next.js 14, Prisma, Neon, Resend, Cloudinary, back-office, analytique avec consentement) ; le cœur métier et le design sont
refaits d'après le cahier des charges v1.11 (`docs/cahier_des_charges_crochet_fantaisie_v1_17.md`) et le plan de modification du code
(`docs/plan_modification_code_meera_vers_crochet_fantaisie_maj_8.md`). Les parcours du site sont dessinés dans `docs/flows/` (SVG, voir `docs/flows/README.md`).

## État (voir `docs/ETAT-DU-PROJET.md`)
- **Étapes 0 à 7 faites, étape 8 commencée** (v0.6) : socle, charte (vert du logo, or champagne, ivoire ; Cormorant Garamond, Cinzel, Manrope), en-tête translucide, menu plein écran,
  pied de page, cookies en panneau du bas, **teaser**, page À propos, admin « Liste d'attente ».
- **Moteur de location** (`src/lib/rental/`) : disponibilités, battement de 24 h, réservations planifiées, tarifs par tranche de 24 h, acompte, annulation, retard,
  caution, statuts de paiement, **dates de la demande** (`request.ts`) et **devis** (`quote.ts`). Fonctions pures, testées (`tests/unit/rental-*.test.ts`).
- **Catalogue et calendrier** : pages `/collection` et `/robe/[slug]` (**ouvertes par défaut**), calendrier interactif, état « Réservé ».
- **Demande de réservation** : modal `#reserver` (formulaire, récapitulatif calculé par le serveur, confirmation, bouton WhatsApp prérempli), page
  `/reservation/confirmation`, routes `POST /api/v1/reservations/devis` et `POST /api/v1/reservations` : la demande est **enregistrée avant WhatsApp**, la robe est
  **bloquée dans la même transaction** (contrainte d'exclusion de la base), idempotence, libération à la volée des demandes expirées.
- **Écran admin « Robes »** (`/admin/robes`) : saisie du catalogue sans passer par la base (modèle, tarifs, caution, photos, exemplaires par taille, publication).
- **Back-office des réservations** (v0.4, `src/lib/rental/desk/` et `src/server/services/*-admin|blocks|creations|today*`) : écran « Aujourd'hui » (`/admin`), `/admin/reservations` et sa fiche (paiements
  par lignes, caution, annulation calculée, décompte du retour, photos de contrôle, contrat PDF figé, messages WhatsApp), `/admin/calendrier` (planning et blocages),
  `/admin/creations` (commandes de création), `/admin/parametres/paiements` (numéros de paiement, non publics).
- **Réglages, exports, expiration** (v0.5, étape 7) : `/admin/parametres/location` (dix réglages : acompte, annulation, pénalité de retard, avance des créations, délais minimum,
  échéances de la caution, durée de blocage, restitution), `/admin/exports` (réservations d'une période en **Excel** et en **PDF**, bouton « Exporter » de la liste des réservations),
  tâche planifiée `GET /api/cron/reservations` (expiration des demandes non payées ; **à brancher dans `vercel.json`**, voir ci-dessous). Réservés à la propriétaire.
- **Mise à jour du 6 déc. 2026** (v0.7) : teaser désactivé, nom et prénom complets, position GPS de livraison, caution en main propre, scène vidéo au scroll, migrations automatiques ; modules livrés, branchements dans `docs/BRANCHEMENTS-v0.7.md`.
- **Pages de contenu** (v0.6, étape 8) : `/comment-ca-marche`, `/faq`, `/conditions-de-location` (texte provisoire), `/photographes`, `/sur-mesure`, `/contact`, avec référencement local (titres, descriptions, fil d'Ariane, FAQPage, activité en zone desservie à Bouaké). Les pourcentages et délais qu'elles citent **sont lus dans les réglages de la location** : changer un réglage change les pages. Contenus : `src/content/` ; liste des pages : `src/lib/seo/content-pages.ts`.
- **Infrastructure** (v0.8, lot H) : `/admin/infrastructure` (propriétaire) montre la consommation de Neon, Cloudinary et Resend, avec alertes par e-mail ; une seule tâche quotidienne `/api/cron/daily` (expiration des demandes, collecte, e-mails, rétention). Guide : `docs/MONITORING.md`.
- **v0.15** : légal mis de côté (CGU et CGV retirées), lot G (analytique de la location), `.gitignore` corrigé.
- **v0.13** : étape 8, accueil complet en 13 blocs, menu et plan du site branchés.
- **v0.12** : lot J, bloc « Étapes » de l'accueil et défilement fluide Lenis (nouvelle dépendance `lenis` : lancer `npm install`).
- **v0.11** : structure d'accueil validée (chiffres, scène vidéo plein écran, aperçu À propos), mise en page éditoriale en deux colonnes, seed du catalogue réel sans démonstration.
- **v0.10** : accueil restructuré (chiffres, scène vidéo, aperçu À propos), À propos réécrite, pages Aide, Livraison, CGU, CGV.
- **À faire** (fin de l'étape 8) : accueil complet (photo du héros et textes attendus), branchement du menu, du pied de page et du plan du site (`contentLinks()`, `contentSitemapEntries()`), formulaire de contact de Meëra dans `/contact`, Google Business Profile et Search Console, recette sur téléphone, mise en ligne. Voir `docs/RECETTE-ET-LANCEMENT.md`. Ensuite : ouverture publique de la ligne sur mesure, mode photographe.

### Brancher la tâche d'expiration (une fois)
1. Dans le `vercel.json` **existant** (il contient déjà les tâches de Meëra : ne pas l'écraser), ajouter à `crons` : `{ "path": "/api/cron/reservations", "schedule": "*/15 * * * *" }`.
2. Définir `CRON_SECRET` sur Vercel (Vercel l'envoie en `Authorization: Bearer …`). Sans lui, la route répond 503 et ne fait rien.
3. Toutes les 15 minutes demande une offre Vercel Pro (prévue au cadre de la prestation). Sur l'offre gratuite, une exécution par jour au plus.

## Démarrer
```bash
cp .env.example .env.local        # remplir DATABASE_URL, DIRECT_URL, ADMIN_EMAIL, ADMIN_PASSWORD…
npm install
npx prisma migrate dev --name init   # PREMIÈRE migration : le dossier prisma/migrations a été volontairement retiré (nouvelle base Neon)
npm run db:seed
npm run dev
```
Contrôles : `npm run typecheck`, `npm run lint`, `npm test`.

## Interrupteurs (variables figées au build : republier après un changement)
| Variable | Effet |
|---|---|
| `NEXT_PUBLIC_RESERVATION_ENABLED` | **ouverte par défaut** (vide ou 1) : collection, fiches, calendrier et demande de réservation. **0 : teaser** (collection fermée, liste d'attente) : à poser explicitement sur Vercel pour la mise en ligne du teaser |
| `NEXT_PUBLIC_SALES_ENABLED` | vide ou 0 : vente fermée (V1) ; le code du panier et des commandes est conservé pour la V2 |
| `NEXT_PUBLIC_CONTACT_FORM_ENABLED`, `NEXT_PUBLIC_HOME_ANALYTICS_ENABLED` | inchangés (formulaire de contact Resend, mesure d'audience avec consentement) |

## Vérifier à la main : demande de réservation et robes
À faire sur une branche Neon de test, après `npx prisma migrate dev --name init` **et** l'application de `prisma/sql/occupation_no_overlap.sql`
(la contrainte d'exclusion n'est pas générée par Prisma) :
1. `npm run db:seed` (crée les robes de `prisma/seed-data/dresses.ts`, aucune démonstration), puis `/collection`nstration ; la troisième affiche « Tarif à confirmer » et un simple lien WhatsApp.
2. Fiche d'une robe : choisir des dates libres → « Demander cette réservation » → le récapitulatif s'affiche (calculé par le serveur) → envoyer → référence `LOC-…`,
   bouton WhatsApp, dates en rouge et bandeau « Réservé » sur la fiche. La ligne `Reservation` (statut Demandée), ses lignes et ses `Occupation` existent en base.
3. **Deux envois simultanés** sur les mêmes dates (deux onglets) : une seule demande est créée, l'autre reçoit « ces dates viennent d'être prises » (409), jamais deux occupations.
4. Double clic sur « Envoyer » : une seule réservation (idempotence).
5. Attendre la fin du blocage (ou mettre `holdUntil` dans le passé en base) : les dates redeviennent libres sur la fiche et une nouvelle demande les accepte ;
   l'ancienne passe en « Expirée » et son occupation est libérée.
6. `/admin/robes` : créer une robe avec deux exemplaires, la publier (photo, prix pour 24 h, caution requis), la retrouver dans `/collection`. Renommer la robe : l'ancien
   lien `/robe/<ancien-slug>` redirige vers le nouveau. Une robe déjà réservée ne peut qu'être archivée, jamais supprimée.

## Vérifier à la main : back-office des réservations (étape 6)
À faire sur la même branche Neon de test, avec `npm run db:seed` et le compte administrateur :
1. `/admin` (« Aujourd'hui ») : les quatre réservations de démonstration apparaissent dans les bons blocs (demande, livraison en retard, contrôle à faire). Le chiffre d'affaires du mois n'inclut jamais une caution.
2. Fiche `LOC-DEM00001` (demande) : enregistrer l'acompte → elle passe seule en « Confirmée », `holdUntil` est vidé, `paymentStatus` et `depositStatus` sont recalculés en base. Annuler cette ligne avec un motif → retour à « Demandée » avec un nouveau blocage de 48 h.
3. **Deux gestes simultanés** sur la même réservation (deux onglets, deux paiements du même acompte) : un seul passe (verrou `SELECT … FOR UPDATE`). Idem : bloquer des dates dans `/admin/calendrier` pendant qu'une demande se crée sur les mêmes dates : jamais deux occupations.
4. Fiche confirmée : la livraison reste grisée avec la raison tant que la caution, les frais de livraison, le solde, la pièce vérifiée, le contrat signé et 2 photos de départ ne sont pas réunis ; le serveur refuse aussi un appel direct à la route `actions`.
5. Photos : depuis un téléphone, ajouter 2 photos de départ (`ImageUploader`), puis 2 photos au retour avec l'issue « rendue sale » ; vérifier qu'elles sont bien chez Cloudinary et que la fiche les affiche.
6. Retour en retard (`LOC-DEM00003`) : « Marquer rendue », contrôle, décompte : la pénalité proposée est 10 % de la caution par jour ; valider, rendre la caution, clôturer. Revalider le décompte remplace l'ancien (lignes annulées avec motif).
7. Perte : issue « perdue » avec valeur de remplacement ; la caution est gardée en entier, la différence reste due jusqu'à un « complément payé ».
8. Annulation d'une robe disponible : caution + 25 % de l'acompte proposés ; s'écarter du calcul exige un motif ; les dates redeviennent libres sur la fiche publique.
9. Ligne sur mesure : créer une réservation avec une ligne `MADE_TO_MEASURE` (via la base, l'entrée publique n'existe pas encore) : à l'acompte, un exemplaire « En confection » inactif et son occupation sont créés ; il devient actif à la clôture si la robe revient en bon état.
10. Contrat : « Émettre le contrat » puis ouvrir le PDF (accents, montants, signatures) ; changer les frais de livraison → « Réémettre » est proposé ; une fois signé, plus de réémission.
11. `/admin/parametres/paiements` : saisir un numéro Wave → il apparaît dans le message « Confirmation et modalités de paiement » de la fiche, jamais sur le site.
12. `/admin/creations` : enregistrer une commande, avance → confection → vidéo → solde → livraison → clôture ; le solde est refusé avant la vidéo.

## Vérifier à la main : réglages, exports, expiration (étape 7)
1. **Tâche d'expiration** : après déploiement, `curl -i -H "Authorization: Bearer $CRON_SECRET" https://crochetfantaisie.com/api/cron/reservations` → 200 et `{"ok":true,"data":{"found":0,…}}` ; sans l'en-tête → 401 ; sur un environnement sans `CRON_SECRET` → 503.
2. **Expiration réelle** : sur la branche de test, mettre le `holdUntil` de `LOC-DEM00001` dans le passé (Prisma Studio ou SQL), appeler la route : `released: 1`, la fiche affiche « Expirée », les dates redeviennent libres sur la fiche publique, une ligne `hold.expire` apparaît dans le journal. Une demande **confirmée** (acompte reçu) n'est jamais touchée.
3. **Sous-navigation** : `/admin/parametres`, `/admin/parametres/location` et `/admin/parametres/paiements` montrent Boutique · Location · Paiements ; l'écran « Boutique » d'origine fonctionne comme avant (il n'a pas été modifié). S'il manque ou s'affiche en double, voir ETAT-DU-PROJET (écran d'origine).
4. **Réglages** : mettre l'acompte à 30 % puis enregistrer : un **nouveau** devis affiche 30 %, une réservation déjà créée garde son acompte ; une ligne `settings.rental` (avant / après) apparaît au journal. Saisir `0` en acompte, `12,5` ou un champ vide : refus avec un message clair, rien d'enregistré. L'exemple « caution de 40 000 FCFA » suit la pénalité saisie.
5. **Employée** (compte `STAFF`) : `/admin/parametres/location` et `/admin/exports` la renvoient à « Aujourd'hui », les routes répondent 403, le bouton « Exporter » n'est pas affiché.
6. **Export** (`/admin/exports`) : « Ce mois-ci » en Excel puis en PDF. Excel : ouvrir dans Excel **et** Google Sheets (dates lisibles, montants alignés, filtres, feuille « Résumé », un nom commençant par `=` reste du texte). PDF : lisible sur téléphone, plusieurs pages si besoin, totaux à la fin. Une période d'un jour, une période de plus de 366 jours (message), une période sans réservation (fichier valide).
7. **Chiffres** : comparer « Encaissé hors caution » d'un mois avec le chiffre d'affaires du mois de « Aujourd'hui » : ils peuvent différer (l'export compte ce qui a été reçu pour les locations **livrées** dans la période, « Aujourd'hui » compte ce qui a été **reçu** pendant le mois). La caution n'y figure jamais.
8. **Journal** : une ligne `export.reservations` (période, format, nombre de lignes) pour chaque export, sans nom ni téléphone.

## Vérifier à la main : pages de contenu (étape 8)
1. **Les six pages s'ouvrent** (`/comment-ca-marche`, `/faq`, `/conditions-de-location`, `/photographes`, `/sur-mesure`, `/contact`) dans le même en-tête et le même pied de page que le reste du site. Sinon, le dossier est dans le mauvais groupe de routes : le déplacer. Le contenu ne doit pas passer sous l'en-tête fixe (marge du haut : `padding-top` de `.cf-content`).
2. **Les nombres suivent les réglages** : mettre l'acompte à 30 % dans `/admin/parametres/location`, attendre dix minutes, recharger `/faq` et `/comment-ca-marche` : « 30 % ».
3. **`/faq` et `/contact`** : si votre dépôt avait des pages de Meëra à ces adresses, elles ont été remplacées. Pour `/contact`, rebrancher `ContactForm` dans l'emplacement `form` (commentaire en tête du fichier).
4. **Menu, pied de page, plan du site** : ajouter `contentLinks()` et `contentSitemapEntries(siteUrl, new Date())` ; ouvrir `/sitemap.xml` : les six adresses y sont.
5. **Texte provisoire** : `/conditions-de-location` montre le bandeau « en cours de validation » ; Leno'o relit chaque phrase. Quand son texte est validé, passer `RENTAL_TERMS_REVIEWED` à vrai (le contrat PDF suit aussi).
6. **Données structurées** : coller l'adresse de `/faq` et de `/contact` dans l'outil de test des résultats enrichis de Google : FAQ, fil d'Ariane et activité locale sans erreur.
7. **Téléphone** : texte agrandi à 150 %, lecture de chaque page jusqu'en bas, boutons WhatsApp qui ouvrent le bon message. Puis suivre `docs/RECETTE-ET-LANCEMENT.md`.

## Médias
Le logo et les icônes sont servis par le site lui-même (`public/brand/`, `public/favicon.ico`). `npm run media:sync` envoie `public/` vers Cloudinary
(`crochet-fantaisie/public/…`) pour les autres médias. La photo du héros s'ajoute dans `src/content/teaser.ts` (`heroImage`).

## Ce qui a été retiré de Meëra
Mini-jeu, scène 3D, titres « spaghetti », vitrine produits, reçu imprimable, page boutique et catégories, catalogue de soins, conditions de vente en ligne.
`delivery-delay.ts`, `weight.ts`, `search.ts` et `receipt-flag.ts` sont conservés (code de vente dormant, nettoyage prévu avec le catalogue de robes).

## Sécurité
Ne jamais commiter `.env` ni `.env.local`. Les numéros Wave et Orange Money ne sont jamais publics (RM-26).
