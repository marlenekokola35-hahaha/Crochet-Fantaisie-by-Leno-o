# État du projet — Crochet Fantaisie (v0.17)

Ce qui a été fait dans cette livraison, ce qui n'a PAS pu être vérifié, et la suite. Références : cahier des charges v1.11, plan de modification (maj 8), `docs/RECETTE-ET-LANCEMENT.md`.
Les parcours sont dessinés dans `docs/flows/` (SVG ; 01, 03, 06, 07 et 10 mis à jour en v0.4, 01 de nouveau en v0.5).

## Livraison v0.17 — formulaire de contact de l'accueil + fusion avec la branche « menu mobile, loader, carrousel »

**Formulaire de contact minimal, dans la section Contact de l'accueil (`#contact`). Il n'y a pas de page Contact à part : le menu et l'en-tête pointent vers `/#contact`.**
- Quatre champs : nom, **WhatsApp ou e-mail** (un seul champ : « @ » = e-mail, sinon numéro ivoirien), message, case de consentement. Sujet fixé à « Autre chose ». Même ligne de style que le reste de la page (champs soulignés, filet or, pilule `Envoyer`). Composant `src/components/landing/LandingContactForm.tsx`, logique pure `src/lib/contact-minimal.ts`, feuille `src/styles/contact-minimal.css` (préfixe `.cx`).
- Il appelle la route existante `POST /api/v1/contact` : même origine obligatoire, limite par adresse IP et par contact, champ piège (`companyFax`), validation zod partagée avec le serveur, clé d'idempotence, aucune donnée stockée (le message part par Resend vers Leno'o). Ajouts de cette livraison : **plafond global de 25 messages par jour** (`CONTACT_RATE_LIMITS.global`, il protège les 100 e-mails/jour gratuits de Resend, partagés avec les e-mails de réservation ; au-delà, le formulaire renvoie vers WhatsApp) et refus des caractères Unicode qui inversent le sens du texte (`U+202A–202E`, `U+2066–2069`).
- Le formulaire est en `POST` et son bouton reste inactif tant que la page n'est pas hydratée : sans JavaScript, il ne peut rien envoyer d'incomplet ; un texte `noscript` renvoie vers WhatsApp. Il disparaît si `NEXT_PUBLIC_CONTACT_FORM_ENABLED=0`.
- La page `/contact` du lot précédent **n'a pas été supprimée** (elle existe encore dans `src/app/(boutique)/contact/`) : plus aucun lien du site n'y mène. À supprimer ou à rediriger vers `/#contact` si vous la jugez inutile.

**Fusion avec la branche v0.16 « lot G, transition, loader, menu mobile, carrousel WebGL, logo WebP »** (zip `v0.16-fichiers-modifies`). Les deux branches étaient parallèles : celle-ci n'avait ni le thème vert, ni la scène « atelier », ni le lot C.
- **Apporté tel quel** : transition de page à deux traits, loader de première visite, menu plein écran du téléphone (< 700 px), carrousel WebGL des robes (accueil et `/photographes`, OGL), logos WebP, tests correspondants, dépendance `ogl`.
- **Adapté à l'en-tête du thème vert** : sur téléphone, le bouton à deux traits remplace le bouton de gauche (logo au centre, comme dans la maquette) ; de 700 à 960 px, l'ancien menu à rideaux reste ; au-dessus de 960 px, les liens sont dans l'en-tête. Bloc de fin de `src/styles/mobile-menu.css`.
- **Analytique fusionnée à la main** (lot G des deux côtés) : étapes `dress_view`, `dates_selected`, `request_started`, `request_submitted`, `deposit_paid`, plus `video_play` (sans émetteur tant que le lot D n'existe pas) ; la scène « atelier » et tous les boutons suivis de la branche principale sont conservés ; `request_sent` est remplacé par `request_submitted`. Reprises de l'autre branche : première requête simultanée sans erreur Prisma (`createMany` + `skipDuplicates`), liste des visiteurs paginée, `/reservation` jamais mesurée. Le bloc « côté boutique » (demandes et acomptes lus dans les réservations) est conservé : il compte aussi l'acompte remis en main propre.
- **Non repris** : le pied de page, le héros et les titres de l'autre branche (ils reviennent en arrière sur le thème vert), les liens vers les CGU et CGV (mises de côté), le nom d'identifiants `home_whatsapp` & co (les noms de la branche principale sont gardés).
- **Vérifié ici** : tests ciblés (analytique, menu, loader, transition, carrousel, contact, accueil) tous au vert ; suite complète : les mêmes 72 tests échouent avant et après la fusion (anciennes commandes Meëra, SQL réel, textes légaux : ils attendent le client Prisma généré) ; typecheck sans erreur nouvelle ; dans Chromium : en-tête et menu du téléphone (ouverture, croix, logo qui referme, Échap, barre verte après défilement), tablette, grand écran, loader. **Non vérifié** : `next build`, vrais appareils, carrousel WebGL avec de vraies robes, envoi réel par Resend, polices Bodoni et Pinyon (remplacées par des polices de secours dans le contrôle visuel).

## Lot H — Infrastructure, v0.8 (plan maj 9, étape 9)
Page `/admin/infrastructure` réservée à la propriétaire : consommation de **Neon, Cloudinary et Resend** (sans Vercel, sans saisie manuelle), anneaux et historique de 30 jours, alertes par e-mail (une par niveau, par mesure et par mois), bouton « Actualiser ». Repris de Meëra Kinks (lot 4, `boutique-23.zip`) puis adapté ; guide : `docs/MONITORING.md`.
- **Tâche quotidienne unique** : `/api/cron/daily` (6 h UTC) enchaîne expiration des demandes non payées (RM-70), collecte de surveillance, envoi des e-mails, rétention. `vercel.json` ne planifie plus que celle-là (elle remplace `/api/cron/send-emails` ; les routes `reservations`, `send-emails` et `retention` restent pour relancer une étape à la main). Compatible Vercel Hobby (un passage par jour).
- **Rappel d'hébergement** : tant que `HOSTING_PLAN` vaut `'hobby'` (`service-limits.ts`), la page rappelle de passer en Pro avant la première vraie réservation ou le premier vrai paiement.
- **Schéma Prisma** : `enum ServiceName` (NEON, CLOUDINARY, RESEND), `enum UsageSource`, tables `ServiceUsageSnapshot` et `ServiceAlert`, valeur `MONITOR_ALERT` de `EmailType`. Comme la migration `init` n'existe pas encore, ces ajouts entreront dedans ; sur une base déjà créée, `npx prisma migrate dev` (ou `db push` en dev) les applique.
- **Environnement** (facultatif) : `NEON_API_KEY`, `NEON_PROJECT_ID` (ajoutées à `env.ts` et `.env.example`).
- **Menu** : entrée « Infrastructure » (propriétaire seulement). **Journal** : actions `MONITORING_COLLECTED` et `DAILY_JOB_RUN`.
- **Tests** : 9 fichiers repris de Meëra et adaptés (anneaux, niveaux, collecteurs, service, routes, alerte par e-mail, tâche quotidienne, affichage) ; tous au vert sur le banc d'essai hors ligne, sauf **un** cas de `monitoring.routes` (la route cron répond 401 au lieu de 503 sans secret) : il dépend d'une réinitialisation des modules que le banc ne sait pas faire, comme le cas équivalent déjà présent dans `cron.route.test`. `cron.route.test` a été mis à jour (la tâche planifiée est maintenant `/api/cron/daily`).
- **Non vérifié** : aucun appel réel à l'API Neon ni à l'API Cloudinary ; `npm run typecheck`, `build`, le vrai Vitest ; l'envoi réel d'une alerte par Resend ; le rendu de la page sur téléphone (les composants viennent de Meëra et suivent sa charte graphique : couleurs de l'admin non retouchées). Les limites des offres gratuites sont celles relevées par Meëra le 1er décembre 2026 : à relire.
- **À faire chez vous** : définir `CRON_SECRET` et (facultatif) `NEON_API_KEY`/`NEON_PROJECT_ID` sur Vercel ; ouvrir `/admin/infrastructure` avec le compte propriétaire et cliquer « Actualiser » ; vérifier l'adresse e-mail de notification des paramètres (sans elle, aucune alerte n'est envoyée).
- **Pas encore touché** : lot A (formulaire de demande, teaser, branchements, migration `init`), B (SasPay), C (e-mails Resend à la cliente), D (vidéos et liens), E (promotions), F (newsletter), G (analytique du parcours), I (vidéo au scroll), l'accueil complet et la recette.

## Fusion complète v0.1 → v0.7 (7 déc. 2026)
Ce projet est l'assemblage, dans l'ordre, de `crochet-fantaisie-v0_2.zip` (qui contient déjà la v0.1), puis des livraisons v0.3, v0.4, v0.5 (étape 7), v0.6 et v0.7. 603 fichiers ; aucun `node_modules`, `.next` ni `.env`. Les anciens documents remplacés (cahiers des charges ≤ 1.10, plans ≤ maj 7, manifestes) ont été retirés : restent `docs/cahier_des_charges_crochet_fantaisie_v1_17.md` et `docs/plan_modification_code_meera_vers_crochet_fantaisie_maj_8.md`.
- **Un défaut de fusion trouvé et corrigé** : la v0.6 avait remplacé `src/content/faq.ts` (FAQ boutique de Meëra) ; `tests/unit/delivery-delay.test.ts` en dépendait et échouait. `faq.ts` est restauré à l'identique, la FAQ de location devient `src/content/rental-faq.ts`. Les 16 tests de `delivery-delay` repassent.
- **Un test périmé corrigé** : `contact-email.test.ts` attendait « Ma commande » alors que le libellé du sujet est « Ma réservation » depuis la reprise de Meëra (`src/content/landing.ts`). Le courriel écrit toujours « Commande : » devant la référence : reliquat de Meëra à adapter si on le souhaite.
- **Service d'expiration aligné sur le vrai code** : `releaseExpiredHolds` renvoie le nombre de demandes libérées et sélectionne `holdUntil <= maintenant` ; `hold-expiry.service.ts` utilise désormais ce nombre et la même condition.
- **Hypothèses des v0.5 et v0.6 contrôlées sur le vrai code** : `DEFAULT_RENTAL_SETTINGS` porte bien les réglages (plus `bufferHours`) ; les codes d'erreur `FORBIDDEN` et `SERVICE_UNAVAILABLE` existent ; `withApi` accepte une `Response` ; `whatsappLink(numéro, message?)` ; `HttpError` accepte `fields` ; `StoreSettings` porte les champs lus ; le groupe de routes `(boutique)` existe et son `layout.tsx` aussi ; `/admin/parametres` (Meëra) existe bien et reste intact ; `requireOwnerApi` existe (la garde propriétaire des écrans compare `role !== 'OWNER'`).
- **Tests** : 123 fichiers de test. Sur le banc d'essai hors ligne (mini-Vitest maison, avec quelques remplacements de paquets), **96 passent**. Les 27 autres échouent ou ne démarrent pas à cause des limites de ce banc (réinitialisation des modules d'environnement, simulation partielle de modules, rendu DOM, paquets absents comme `@vercel/analytics`, `write-excel-file`, `fflate`, `pglite`) : **non diagnostiqués comme défauts du projet**, à relancer avec le vrai Vitest. Aucun typecheck ni build n'a pu être exécuté (pas de `node_modules`, pas de réseau).
- `prisma/migrations` : voir la section « Premières commandes » du README avant le premier déploiement.

## Fait
| Étape du plan | Contenu |
|---|---|
| 0. Socle | Projet repris sans `.env`, sans migrations Meëra, sans mini-jeu, scène 3D, spaghetti, vitrine, reçu imprimable, boutique/catégories, catalogue ; marque remplacée ; `package.json` renommé |
| 1. Habillage | Tokens (vert du logo `#0C2014`, or `#C5A15B`, ivoire `#F8F5EF`, rouge d'état `#9B1C1C`), polices par `next/font`, en-tête translucide, menu plein écran, pied de page, cookies en panneau du bas, logo et favicons dans `public/` |
| 2. Teaser *(désactivé le 6 déc., maj 7)* | Accueil teaser, formulaire de liste d'attente (zod partagé, limites de débit, champ piège, numéro unique), route `POST /api/v1/liste-attente`, modèle `WaitlistEntry`, page admin « Liste d'attente » (propriétaire) et export CSV |
| 3. Catalogue et calendrier | Schéma Prisma de la location ; `prisma/sql/occupation_no_overlap.sql` ; pages `/collection` et `/robe/[slug]` ; calendrier interactif (RM-48 à RM-51) ; écran admin « Robes », redirection des anciens liens (RM-44), seed de robes de démonstration |
| 4. Disponibilités | Moteur de location pur `src/lib/rental/` (RM-01 à RM-14, RM-48 à RM-50), `request.ts`, `quote.ts` ; **v0.4 : planning du mois et blocages manuels** (RM-67) |
| 5. Réservation publique | `POST /api/v1/reservations/devis` et `POST /api/v1/reservations` (idempotence, limites, 409 sur chevauchement y compris `23P01`), modal `#reserver`, page de confirmation, état « Réservé » |
| 6. Back-office des réservations (v0.4) | Voir « Étape 6 » ci-dessous |
| 7. Réglages, exports, expiration (v0.5) | Voir « Étape 7 » ci-dessous |
| **8. Contenus, SEO, recette, lancement (v0.6, commencée)** | Voir « Étape 8 » ci-dessous |

### v0.7 — ce qui existe maintenant (plan maj 8)
Décisions du 6 déc. 2026 : **teaser désactivé**, demande de réservation révisée (nom et prénom complets, téléphone, commune, adresse précise, **bouton GPS**), **caution en main propre**, accueil immersif, briques de Meëra (étape 9). Cette livraison apporte les **modules prêts et testés** ; les branchements sont à faire chez vous (`docs/BRANCHEMENTS-v0.7.md`).
- **Position de livraison** : `src/lib/rental/delivery-position.ts` (lecture de la paire latitude / longitude : absente, incomplète, hors bornes, illisible ; arrondi à six décimales ; affichage à quatre ; lien carte ; messages en français), `src/components/reservation/GpsButton.tsx` (position demandée **au clic seulement**), `src/styles/gps-button.css`.
- **Nom et prénom complets** : `src/lib/validation/full-name.ts` (au moins deux mots de deux lettres, sans chiffres ; pas de migration). Adaptateur zod : `src/lib/validation/reservation-contact.schema.ts` (`fullNameField`, `deliveryPositionShape`, `refineDeliveryPosition`, avec l'option « GPS obligatoire » ou « repli GPS manquant »).
- **Scène vidéo au scroll** : `src/components/landing/ScrollVideo.tsx`, `src/lib/scroll-video.ts`, `src/styles/scroll-video.css` ; fiche de la vidéo : `docs/VIDEO-SCROLL.md`.
- **Déploiement automatique des migrations et tâche quotidienne unique** : `docs/DEPLOIEMENT-AUTOMATIQUE.md` (lignes à ajouter à `package.json` et `vercel.json`, qui ne sont pas dans ce zip).
- **Pas encore fait** : branchement dans la demande et l'accueil, champs Prisma, suppression de la branche teaser, SasPay, e-mails Resend, promotions, newsletter et pied de page, page Infrastructures, vidéos et liens gérés depuis l'admin (étape 9, lots B à H).

### Étape 6 — ce qui existe maintenant
- **« Aujourd'hui »** (`/admin`, remplace le tableau de bord de Meëra) : retours en retard, cautions à rendre, contrôles à faire, demandes à traiter, livraisons et retours du jour, soldes et cautions attendus, commandes de création en cours, chiffre d'affaires du mois **hors caution**. Les blocs vides n'apparaissent pas.
- **Réservations** (`/admin/reservations`, `/[id]`) : liste filtrée et recherchable ; fiche avec *étape suivante* (boutons grisés + raison), paiements par lignes (annulables avec motif), remise et frais de livraison, pièce d'identité et contrat, photos de départ et de retour, décompte du retour, caution, annulation calculée, messages WhatsApp, historique, note.
- **Calendrier** (`/admin/calendrier`) : planning du mois, une ligne par exemplaire ; blocages manuels (entretien, retouche, confection…).
- **Créations** (`/admin/creations`, `/nouvelle`, `/[id]`) : avance 50 %, confection, vidéo, solde, livraison, paiements.
- **Numéros de paiement** (`/admin/parametres/paiements`) : non publics, repris par les messages WhatsApp.
- **Contrat PDF** (`GET /api/v1/admin/reservations/[id]/contrat`) : vrai PDF A4 (`pdf-lib`), figé à la première émission.
- Navigation admin : *Aujourd'hui, Réservations, Calendrier, Créations, Robes…* (les entrées de la boutique d'origine restent masquées sans `NEXT_PUBLIC_SALES_ENABLED`).
- Seed `SEED_DEMO=1` : en plus des 3 robes, **4 réservations de démonstration** (demande, confirmée, livrée en retard, rendue à contrôler), références `LOC-DEM0000x`.

### Étape 7 — ce qui existe maintenant (v0.5)
- **Réglages de la location** (`/admin/parametres/location`) : les dix réglages lus par le moteur (acompte, part rendue à l'annulation, pénalité par jour de retard, avance des créations, délais minimum, échéances de la caution, durée de blocage, restitution de la caution), avec bornes, aide et un exemple chiffré pour la pénalité. N'écrit que ce qui change, journalise l'avant et l'après. **Propriétaire seulement.**
- **Export des réservations** (`/admin/exports`, bouton « Exporter » sur la liste) : une période (livraisons entre deux dates incluses), en **Excel** (17 colonnes, filtres, feuille « Résumé ») ou en **PDF** (A4 paysage, 12 colonnes, totaux). « Encaissé hors caution » ne contient jamais la caution ; les cautions encore détenues sont totalisées à part. 366 jours et 2 000 réservations au plus. **Propriétaire seulement**, réponse non mise en cache, une ligne au journal par export.
- **Expiration automatique** (`GET /api/cron/reservations`) : fait passer en « Expirée » les demandes non payées dont le blocage est échu, avec la fonction `releaseExpiredHolds` déjà utilisée à l'affichage et à la création. Protégée par `CRON_SECRET`.
- **Sous-navigation** Boutique · Location · Paiements au-dessus des trois pages `/admin/parametres/**`, posée par un `layout.tsx` ajouté (la page « Boutique » d'origine n'est pas modifiée).
- Aucun changement du schéma Prisma, aucune migration.

## À mettre en place chez vous pour l'étape 7
1. **`vercel.json`** : ~~ajouter `/api/cron/reservations` à `*/15 * * * *`~~ **ne plus le faire** (plan maj 8) : Vercel Hobby n'accepte qu'un passage par jour et refuserait le déploiement. Voir `docs/DEPLOIEMENT-AUTOMATIQUE.md` : une seule tâche quotidienne `/api/cron/daily`. En attendant, la route `/api/cron/reservations` se lance à la main (`curl` avec `CRON_SECRET`) et la libération à la volée (RM-57) garde le calendrier juste.
2. **`CRON_SECRET`** défini sur Vercel (sinon la route répond 503 et ne fait rien).
3. Supprimer à la main les anciens documents remplacés : `docs/cahier_des_charges_crochet_fantaisie_v1_9.md` et `docs/plan_modification_code_meera_vers_crochet_fantaisie_maj_4.md`.
4. Ouvrir `/admin/parametres` : vérifier que la page d'origine s'affiche bien sous la sous-navigation et noter ce qu'elle édite (voir « Écran d'origine » plus bas).

## Règles que le code applique à l'étape 7 (CDC §3.15, RM-70 à RM-73)
- Une exécution de la tâche sans demande périmée n'écrit rien ; sinon une ligne `hold.expire` (nombre libéré). Le résultat signale `remaining` si des demandes restent périmées.
- Un réglage enregistré ne recalcule rien d'ancien : acompte, échéances et blocage déjà posés restent, un contrat déjà émis garde ses règles. Les calculs faits plus tard suivent le nouveau réglage (annulation, décompte du retour, échéance de restitution fixée au retour de la robe).
- L'export compte tout ce qui a été reçu pour les réservations **livrées** dans la période. Le chiffre d'affaires du mois de « Aujourd'hui » compte ce qui a été **reçu** pendant le mois : les deux peuvent différer, c'est voulu et expliqué dans le fichier.
- Le « reste à recevoir » est 0 pour une demande expirée ou annulée. Frais de livraison inconnus : « à confirmer », jamais 0.
- Un nom de cliente qui ressemble à une formule (`=…`) reste du texte dans le classeur.

## Choix de l'étape 7 (à valider)
- **Période par date de livraison** (CDC §14.1-27) : à confirmer avec Leno'o et sa comptable.
- **Excel écrit sans `write-excel-file`** : le code d'export de Meëra n'était pas dans le zip et la version installée est inconnue. Module sans dépendance (`src/server/export/xlsx.ts`) ; un seul fichier à remplacer si vous préférez la bibliothèque.
- **Réglages dans `/admin/parametres/location`** et non dans `/admin/parametres`, pour ne rien écraser de l'écran d'origine.
- **Pas d'entrée « Exports » dans la navigation** (déjà chargée sur téléphone) : un bouton sur la liste des réservations.
- **Colonnes du PDF** : 12 sur 17 (le détail complet, dont téléphone et remise, est dans l'Excel).

## Écran d'origine « Boutique » (à vérifier)
Le plan disait l'écran Paramètres absent de Meëra, mais `admin-api.ts` appelle `PUT /api/v1/admin/settings` avec `StoreSettingsFormInput` : un écran `/admin/parametres` existe donc probablement. Il n'est pas dans le zip et n'a pas été touché. À regarder : ce qu'il édite, et s'il propose encore `waveNumber` et `depositAmount` de Meëra (le CDC §9.2 demande de les retirer ; ils sont toujours dans `schema.prisma`).

## Étape 8 (première partie) — ce qui existe maintenant (v0.6)
- **Six pages de contenu**, rangées dans `src/app/(boutique)/` : `/comment-ca-marche` (huit étapes et six règles à connaître), `/faq` (treize questions repliables), `/conditions-de-location` (texte **provisoire**, bandeau « en cours de validation »), `/photographes` (aucun tarif), `/sur-mesure` (deux parcours distincts, deux boutons WhatsApp), `/contact` (WhatsApp, réseaux renseignés, zone de service).
- **Les nombres suivent les réglages** de la location (étape 7) : acompte, blocage, pénalité de retard, part rendue à l'annulation, restitution de la caution, avance des créations. Changer un réglage change les pages, au plus tard dix minutes après. Si la base est vide ou indisponible, les pages s'affichent avec les valeurs par défaut du moteur.
- **Référencement local** : titres de 60 caractères au plus, descriptions de 80 à 160, adresses canoniques, aperçus de partage ; fil d'Ariane, `FAQPage` et activité en **zone desservie à Bouaké** (sans adresse ni téléphone) en données structurées.
- **Une seule liste de pages** (`src/lib/seo/content-pages.ts`) pour les métadonnées, le menu, le pied de page et le plan du site.
- **`docs/RECETTE-ET-LANCEMENT.md`** : recette sur le téléphone de Leno'o, mise en ligne, Search Console, Google Business Profile, contenus attendus, décisions à confirmer.
- Aucune migration, aucune dépendance nouvelle, aucun changement du schéma Prisma.

## À mettre en place chez vous pour l'étape 8
1. **Brancher le menu, le pied de page et le plan du site** (fichiers non fournis) : `contentLinks()` donne `{ href, label }` pour les six pages ; `contentSitemapEntries(siteUrl, new Date())` donne les entrées de `sitemap.ts`. Tant que ce n'est pas fait, les pages existent mais personne n'y arrive.
2. **`/faq` et `/contact`** : ces pages n'existaient pas chez Meëra (vérifié). Le formulaire `ContactForm` existe (`@/components/shop/ContactForm`) mais n'est pas affiché sur `/contact` : il envoie un courriel par Resend, pas encore configuré. Pour l'afficher : si l'ancienne page montrait `ContactForm` (variable `NEXT_PUBLIC_CONTACT_FORM_ENABLED`), le rebrancher avant de publier : `<ContactView links={…} form={<ContactForm />} />` (voir le commentaire du fichier).
3. **Lien « conditions de location »** dans le récapitulatif du formulaire de réservation (composant non fourni).
4. Vérifier que les pages sont bien dans **le groupe de routes qui porte l'en-tête et le pied de page** (ici `(boutique)`, d'après le plan). Sinon déplacer le dossier.
5. Supprimer à la main les anciens documents remplacés : `docs/cahier_des_charges_crochet_fantaisie_v1_10.md`, `docs/plan_modification_code_meera_vers_crochet_fantaisie_maj_5.md` et `MANIFESTE-v0.5.txt`.

## Règles que le code applique à l'étape 8 (CDC §3.16, RM-74 à RM-77)
- Aucune page n'affirme ce qui n'est pas décidé : pas de tarif photographe, pas de prix de création, pas de tolérance de retard, pas de date limite d'annulation, pas de lieu de retour, pas d'adresse de passage. Des tests le contrôlent (et ont été vérifiés en cassant volontairement un texte).
- Le site et le contrat disent les mêmes chiffres : un test les compare pour les mêmes réglages.
- La caution est dite « entre 30 000 et 50 000 FCFA selon la robe » et la livraison « de 500 à 1 000 FCFA selon le quartier » (CDC §20) : seuls montants écrits en dur, une seule fois.
- Les pages ne lisent jamais les numéros de paiement, le numéro Wave, l'adresse ni l'identité légale.

## Choix de l'étape 8 (à valider)
- **Vouvoiement** des clientes (CDC §14.1-28).
- **Essayage gratuit et livraison facturée selon le quartier**, dits ensemble : D-39 dit « le déplacement est gratuit », D-38 et §20 parlent de frais de livraison par quartier (CDC §14.1-29).
- **Photographes** : « à l'heure ou à la demi-journée », sans durée incluse ni prix (P-11 n'a pas de montants). Pas de réservation en ligne : WhatsApp.
- **Sur mesure à acheter** : « environ un mois » est dit **seulement** pour la robe confectionnée en location ; aucun délai pour une création à acheter (non fourni).
- **Pas de formulaire de contact** sur `/contact` tant que `ContactForm` n'est pas rebranché.
- **Pas d'accueil complet** : il attend la photo du héros et les textes de la cliente (CDC §14.1-30).
- **Pages à l'adresse sans barre finale**, titres en `absolute` (pas de doublon avec un modèle de titre éventuel).

## Règles que le code applique (CDC §3.14, RM-60 à RM-69)
- Les statuts de paiement et de caution **ne se saisissent pas** : ils se calculent à partir des lignes (RM-22). Une ligne se corrige en l'annulant avec un motif.
- **Confirmation automatique** à la réception de l'acompte (sans elle, une demande payée expirerait au bout de 48 h).
- **Remise de la robe bloquée** sans : caution reçue, frais de livraison fixés, location payée à 100 %, pièce vérifiée (type seulement), contrat signé, 2 photos de départ par robe. Le serveur refuse, pas seulement le bouton.
- **Décompte du retour proposé puis validé** : retard 10 % de la caution par jour, entretien et réparation saisis, perte `max(valeur − location, caution)`. Les charges sont prises d'abord sur la caution ; le surplus reste dû.
- **Annulation calculée** (caution + 25 % de l'acompte) ; s'écarter du calcul exige un motif ; les dates se libèrent.
- **Chiffre d'affaires** : acomptes + soldes + compléments + part des charges retenue sur la caution − remboursements ; jamais la caution.
- Chaque geste sensible : verrou de ligne, règles revérifiées, **journal d'audit**.

## Choix de l'étape 6 (à valider avec Leno'o)
- **Pénalité de retard** : tranche de 24 h **commencée** après l'heure prévue = un jour, **aucune tolérance**, arrondi à l'entier le plus proche (CDC §14.1-2). Elle est proposée ; Leno'o la corrige avant de valider.
- **Frais de livraison inclus dans ce que la cliente doit avant l'essayage**, donc dans le chiffre d'affaires (§14.1-24). Tant qu'ils ne sont pas fixés (« à confirmer »), la remise est bloquée.
- **Solde déjà payé à l'annulation** : signalé, proposé à 0 (§14.1-25).
- **Photos de départ obligatoires** (2 minimum par robe) pour livrer (§14.1-26) : à assouplir si Leno'o refuse.
- **Contrat** : texte **provisoire** (règles déjà décidées uniquement) en attendant celui de la cliente (§14.1-10).
- Un contrôle refait **remplace** le précédent ; les anciennes photos restent sur Cloudinary (seules les adresses sont gardées).
- Une robe sur mesure rejoint le stock à la clôture si elle revient en bon état ou seulement sale (D-35). Son **entrée publique** (formulaire) reste à faire, étape 8 ; le back-office la traite déjà.
- Hypothèses sur des modules **absents du zip reçu** (qui ne contenait que les fichiers modifiés) : `computeAmounts({ rental, deposit }, settings)`, `rentalSlots`, `splitDeliveryAddress`, `assertImagesAreOurs`, `normalizePhone(dialCode, phone)`, `productImageSchema` = `{ url, publicId, alt }`, props de `ImageUploader` (`images`, `onChange`, `defaultAlt`, `error`), forme de `HttpError(status, code, message, { fields })`, retour de `requireAdminApi()` (utilisé seulement comme identité, vérifiée en base avant d'être écrite dans le journal). Si l'un d'eux diffère, `npm run typecheck` le dira tout de suite.
- **Hypothèses nouvelles de l'étape 8** : les pages vont dans le groupe `(boutique)` ; `@/lib/shop/whatsapp` expose `whatsappLink(numéro, texte)` (déjà utilisé par `messages.ts`) ; `StoreSettings` porte `sellerWhatsApp`, `city`, les liens de réseaux et `contactEmail` (champs visibles dans `schema.prisma`) ; `NEXT_PUBLIC_SITE_URL` donne l'adresse du site ; l'en-tête fixe tient dans 6 rem ; le composant de formulaire s'appelle `ContactForm` (nom du plan, chemin inconnu).
- **Hypothèses nouvelles de l'étape 7** (modules du dépôt absents du zip) : `DEFAULT_RENTAL_SETTINGS` de `@/lib/rental/rules` porte les neuf clés de réglages (le service de la v0.4 l'étale déjà dans `RentalSettings`) ; `HttpError` accepte le code `'FORBIDDEN'` (seul code nouveau) ; `withApi` accepte un gestionnaire qui renvoie une `Response` brute (comme la route du contrat) ; `releaseExpiredHolds(tx, now, undefined)` accepte l'absence de filtre ; le résultat d'un appel client réussi expose `.data` (comme `CreationForm`) ; le compte renvoyé par `requireAdminApi()` / `requireAdminPage()` porte `role` (sinon la garde propriétaire laisse passer : un compte sans `role` n'est jamais refusé).

## Changements de comportement à connaître
- **v0.6** : `src/app/(boutique)/faq/page.tsx` et `contact/page.tsx` sont des pages **nouvelles** (vérifié à la fusion : Meëra n'avait pas de page à ces adresses). Attention : la livraison v0.6 avait écrasé `src/content/faq.ts` (la FAQ boutique de Meëra) avec la FAQ de location ; **corrigé dans le projet complet** : `faq.ts` est restauré, la FAQ de location est dans `src/content/rental-faq.ts` (`rentalFaqItems`).
- **v0.5 — fichiers existants modifiés** : `src/lib/constants/reservation-admin.ts` (constantes et actions d'audit, ajouts seulement), `src/lib/admin-api.ts` (`adminApi.rentalSettings`), `src/app/admin/(protege)/reservations/page.tsx` (bouton « Exporter » masqué aux employées), `src/styles/admin.css` (bloc ajouté à la fin), `docs/flows/01-plan-du-site.svg`. **Fichier ajouté qui touche des pages existantes** : `src/app/admin/(protege)/parametres/layout.tsx` enveloppe désormais **toutes** les pages `/admin/parametres/**`, y compris celle de Meëra.
- **`src/app/admin/(protege)/page.tsx` est remplacé** (l'ancien tableau de bord de Meëra n'est plus affiché ; ses composants deviennent orphelins et peuvent être supprimés).
- **`src/lib/rental/desk/` contient des calculs qui existent peut-être déjà dans votre `src/lib/rental/`** (annulation, retard, statuts de paiement, écrits en v0.2 et absents du zip reçu). À comparer et à fusionner : une seule source (plan §7.3).
- **Schéma Prisma modifié** (la première migration `init` n'existe pas encore : à générer avec ces ajouts) : champs de `Reservation`, `Inspection.cleaningAmount` + unicité par robe et par étape, issue `DIRTY`, type `EXTRA_CHARGE_PAID`, `StoreSettings.depositRefundHours`, trois modèles de création.
- Message d'erreur de la route `actions` : 409 pour une règle métier (étape impossible, condition manquante), 422 pour une saisie refusée (montant, motif), 404 pour une réservation inconnue.
- `NEXT_PUBLIC_RESERVATION_ENABLED` reste ouvert par défaut ; **pour le teaser de décembre, poser `NEXT_PUBLIC_RESERVATION_ENABLED=0` sur Vercel.**

## Vérifié ici (v0.5)
- **65 nouveaux tests, tous au vert, sur un banc d'essai minimal compatible Vitest** — **ce n'est pas le vrai Vitest** (le registre npm n'était pas joignable) : une mini-implémentation de `describe`, `it`, `expect`, `vi.fn`, `vi.mock`, `vi.hoisted`, vérifiée par un contrôle négatif (elle sait échouer). Les fichiers suivent le style des tests existants (mêmes `vi.mock`, mêmes imports dynamiques) : `desk-settings`, `desk-export`, `export-xlsx`, `export-pdf`, `rental-cron-auth`, `hold-expiry.service`, `rental-settings.service`, `reservations-export.service`. Ils couvrent : bornes et défauts des réglages (dont l'égalité avec `schema.prisma`), chiffres de l'export (même chiffre d'affaires que le rejeu des lignes, RM-25), période (jour de calendrier réel, bornes), archive ZIP relue et son CRC-32 vérifié, PDF multipages, caractères refusés par la police, refus 403 / 422 / 503, journal d'audit.
- **Fichiers réels relus par d'autres outils** : un classeur de 60 réservations ouvert avec **`openpyxl`** (deux feuilles, filtre, volet figé, dates natives, la somme de la colonne « Encaissé hors caution » égale le total du résumé) ; un PDF de 3 pages relu avec **`pdftotext`** et regardé en image (en-tête répété, totaux, noms longs coupés proprement). Un défaut trouvé et corrigé ainsi : les heures Excel dérivaient de quelques millisecondes.
- **TypeScript strict** (`noUncheckedIndexedAccess`) sans erreur sur les modules purs, le schéma, les deux rendus, les trois services et les trois routes, **avec des déclarations de remplacement** pour Prisma et pour les modules absents du zip (les callbacks Prisma y sont typés `any` : les noms de champs Prisma ne sont donc pas contrôlés). Les composants React et les pages : **syntaxe seulement**.
- **Non-régression** : 4 fichiers de test de la v0.4 relancés (66 tests : retard, paiements, étapes, décompte), sans changement. **9 autres fichiers de la v0.4 n'ont pas pu être exécutés ici** (ils importent `@/lib/money`, `@/lib/rental/format`, `availability`, `request` ou `@prisma/client`, absents du zip) : à lancer chez vous.
- Schéma des parcours `01-plan-du-site.svg` mis à jour et regardé en image.

## Vérifié ici (v0.6, étape 8)
- **71 nouveaux tests, tous au vert, sur le même banc d'essai minimal compatible Vitest** (pas le vrai Vitest) : `content-pages` (30 : nombres qui suivent les réglages, treize questions dans l'ordre, rien d'inventé, cohérence avec le contrat, listes de pages, plan du site, données structurées), `content-views` (30 : une seule `h1`, liens internes qui existent, liens externes sûrs, bouton WhatsApp absent sans numéro, FAQ sans JavaScript), `content-routes` (7 : les six pages appelées comme Next les appelle, métadonnées, données structurées lues dans le HTML, base vide ou en panne), `site-info.service` (4 : jamais les numéros de paiement).
- **Contrôle par mutation** : en ajoutant volontairement « Forfait 20 000 FCFA, tolérance de 15 minutes » dans la page Photographes, trois tests tombent ; retiré ensuite.
- **TypeScript strict** sans erreur sur les contenus, le référencement et le service (déclarations de remplacement pour Prisma et Next). Les composants et les pages : **syntaxe seulement** (les types React étaient absents).
- **Rendu** : les six pages ont été rendues avec leur feuille de style et regardées à 390 px de large (étapes, cartes de règles, FAQ). Contraste mesuré sur l'ivoire : 15:1 pour le texte, 6,5:1 pour le texte atténué.
## Vérifié ici (v0.7)
- **42 nouveaux tests, tous au vert, sur le même banc d'essai minimal compatible Vitest** (pas le vrai Vitest) : `delivery-position` (14 : paire valide arrondie, chaînes de formulaire et virgule décimale, bornes exactes, absente, incomplète, illisible, hors bornes, jamais `-0`, lien carte, messages), `full-name` (9 : accents, tirets, apostrophes, un seul mot, initiales, chiffres, longueur), `scroll-video` (19 : progression de la section, instant de la vidéo, amortissement qui converge, légende active, choix du format).
- **Un défaut trouvé par les tests et corrigé** : `sectionProgress` renvoyait `-0` quand la section touchait exactement le haut de l'écran.
- **TypeScript strict** (`noUncheckedIndexedAccess`) sans erreur sur les trois modules purs. `GpsButton.tsx`, `ScrollVideo.tsx` et l'adaptateur zod : **syntaxe seulement** (transpilation), les types React et zod étaient absents.

## NON vérifié
- **v0.7** : ni `GpsButton` ni `ScrollVideo` n'ont été **affichés** (aucun navigateur, aucune vidéo). À essayer sur un vrai iPhone (Safari) et sur Android : amorçage de la vidéo muette, fluidité du défilement, `position: sticky` dans la vraie mise en page, mode « réduire les animations ». L'adaptateur zod n'a pas été exécuté. `GPS_REQUIRED`, le champ « commune » et le choix « un ou deux champs pour le nom » restent à décider (plan maj 8, « À trancher »).
- `npm run build`, `npm run lint`, le **typecheck du dépôt complet** et le **vrai Vitest** : à lancer chez vous (`npm run typecheck && npm test`). Les 9 fichiers de test de la v0.4 listés plus haut en font partie.
- Les **types Prisma réels** : un nom de champ faux dans mes requêtes (`reservation.findMany`, `storeSettings`) ne serait pas vu ici.
- **PostgreSQL réel** et surtout la **tâche d'expiration sur Vercel** (planification, en-tête `Authorization`, durée d'exécution) ; le comportement de `releaseExpiredHolds` sans filtre n'a été testé que comme fonction simulée.
- Le **rendu des écrans** `/admin/parametres/location` et `/admin/exports` sur téléphone (jamais affichés ; classes CSS reprises de l'existant et un bloc ajouté à `admin.css`), le **téléchargement d'un fichier par `fetch` sur iPhone** (Safari), et l'ouverture du classeur dans **Excel** lui-même (relu avec `openpyxl`, pas avec Excel).
- La sous-navigation au-dessus de l'écran « Boutique » d'origine, que je n'ai pas vu.
- Premières commandes chez vous (inchangées) : `npm install && npx prisma migrate dev --name init && psql -f prisma/sql/occupation_no_overlap.sql && SEED_DEMO=1 npm run db:seed && npm run typecheck && npm test && npm run dev`.
- **Étape 8** : rendu dans le **vrai en-tête et le vrai pied de page** (6 rem de marge en haut est une estimation) ; polices Cormorant Garamond et Manrope (le rendu vérifié utilisait des polices de secours) ; titres avec le vrai modèle de titre du site ; `metadataBase` ; Lighthouse ; résultats enrichis de Google ; indexation réelle. `ContactForm` n'est pas branché.

## Décisions du 28 nov. (CDC v1.7)
- Pas de boutique. La robe est **livrée chez la cliente** ; l'**essayage a lieu à la livraison**, après 100 % du paiement, **gratuitement**.
- **Deux parcours séparés** : location et commande de création (avance de **50 %**, confection, vidéo, solde, livraison) ; la commande de création a maintenant son modèle, ses paiements et ses écrans (v0.4).
- Restent ouverts avec Leno'o (CDC §14.1) : délai de confection et remise hors Bouaké (20), robe qui ne convient pas à l'essayage (22), lieu du retour (23), et les points 24 à 26 ajoutés en v1.9.

## Écarts avec le plan
- `delivery-delay.ts`, `weight.ts`, `search.ts`, `receipt-flag.ts` conservés (code de vente dormant).
- `lib/validation/text-fields.ts` duplique les briques de texte de `order.schema.ts` (code de vente dormant) : à fusionner à l'ouverture de la V2.
- Étape 6 : routes `actions` (une porte d'écriture par ressource) plutôt qu'une route par geste ; calculs purs regroupés dans `rental/desk/`.

## À faire ensuite
1. Section « À mettre en place chez vous pour l'étape 8 » (branchements, `/faq` et `/contact`, groupe de routes), puis `npm run typecheck && npm test && npm run build`.
2. Brancher la tâche d'expiration (étape 7) et dérouler `docs/RECETTE-ET-LANCEMENT.md` sur le téléphone de Leno'o.
3. Obtenir de Leno'o ce qui manque (RECETTE-ET-LANCEMENT §9) : photo du héros, slogan, histoire, montants photographe, prix des créations, texte définitif des conditions, liens des réseaux, identité légale.
4. **Accueil complet** (P-18, dix blocs) dès que la photo et les textes sont là ; **ouverture publique de la ligne sur mesure** ; **mode photographe** de la réservation (P-11).
5. Fiche **Google Business Profile** et **Search Console** au lancement.
6. Regarder l'écran « Boutique » d'origine (étape 7) et retirer `waveNumber` et `depositAmount` s'ils y figurent encore.
7. **Étape 9 (plan maj 8)** : lots A (branchements de cette livraison, teaser, migrations automatiques) puis B (SasPay), C (e-mails), D (vidéos et liens), E (promotions), F (newsletter et pied de page), G (analytique), H (page Infrastructures sans Vercel), I (vidéo au scroll : il manque la vidéo). Pour câbler directement : `schema.prisma`, `request.ts`, `reservations.service.ts`, le modal `#reserver`, `(boutique)/page.tsx`, le pied de page, `package.json` et `vercel.json`.
Aussi : logo vectoriel, retrait de `wasm-unsafe-eval` des en-têtes CSP si plus aucun module WebAssembly.

## v0.10 — fusion lot H + lot I restructuré (10 déc. 2026)
Fusion : projet v0.9 + lot H (infrastructure). Lot I : accueil = hero → chiffres → scène vidéo « L'atelier » → aperçu À propos ; À propos réécrite ; pages Aide, Livraison, CGU, CGV (attente de texte). Vidéos encodées dans `public/video/`. Non exécuté : npm install, typecheck, tests, build. Questions : Q-23 retour de la robe, Q-24 territoire de livraison, Q-25 « croquis de Famich ».

## v0.11 — structure d'accueil validée, mise en page éditoriale (10 déc. 2026)
Accueil : hero → chiffres (base + valeur de départ) → scène vidéo plein écran → aperçu « Leno'o ». À propos en deux colonnes (Passion, Vision, Matière, Robes). Livraison Bouaké + expédition Côte d'Ivoire. Seed du catalogue réel (aucune démo). Questions ouvertes : Q-23 retour, Q-26 modalités d'expédition, Q-27 zones de livraison héritées d'Abidjan (`prisma/seed.ts`, `ZoneType.ABIDJAN`) à remplacer par les quartiers de Bouaké, Q-28 nombres de départ. Non exécuté : npm install, typecheck, tests, build.

## v0.12 — lot J : étapes de location (10 déc. 2026)
Bloc « Étapes » sur l'accueil (grille de huit étapes, mise en avant au défilement) + Lenis (accueil seulement, désactivé avec « réduire les animations »). Nouvelle dépendance : `lenis`. Non exécuté : npm install, typecheck, tests, build ; rendu de la grille vérifié dans un navigateur sur aperçu statique (desktop et mobile).

## v0.13 — étape 8 : accueil complet et branchements (10 déc. 2026)
Accueil en 13 blocs (collection avec curseur 4 s, étapes, moments, shooting, sur mesure, galerie conditionnelle, FAQ, contact), menu et plan du site branchés, pied de page complété, héros avec accroche. Livraison : robes à Bouaké, créations expédiées en Côte d'Ivoire (Q-26 à confirmer). Non exécuté : npm install, typecheck, tests, build ; rendu des blocs vérifié sur aperçu statique (desktop et mobile).

## v0.15 — légal mis de côté, lot G analytique (10 déc. 2026)
Légal en pause (la fondatrice n'a pas de régime légal) : CGU et CGV retirées, plus de lien dans le pied de page ; mentions légales, confidentialité, cookies restent en version provisoire non indexée. Lot G : analytique de la location (fiche robe, dates, demande envoyée), 18 boutons suivis, scène vidéo mesurée, onglet Analytics adapté. `.gitignore` corrigé ; test du lot J corrigé. Non exécuté : npm install, typecheck, tests, build.

## v0.16 — lot C (e-mails de la location) + thème vert du site public (10 déc. 2026)
- **Lot C.** Voir docs/EMAILS-LOCATION.md. Migration à appliquer : `20261210170000_reservation_emails` (types d'e-mail + `EmailNotification.reservationId`).
  Vérifié ici (banc hors ligne) : 18 tests purs (règles et gabarits). Écrits mais NON passés ici (Vitest absent hors ligne) : parcours du
  back-office sur la base simulée, tâche quotidienne, anonymisation. À lancer : `npm test`.
- **Thème vert du site public** (demande du 10 déc. 2026, maquette « Aria Verde ») : fonds verts, textes blancs, survol or champagne ;
  en-tête sans fond (À propos, Collection | logo | Photographes, Contact sur ordinateur, sans menu « hamburger ») ; logos sans fond
  (public/brand/logo-mark-transparent.png, logo-crochet-fantaisie-transparent.png) ; héros en grandes capitales Bodoni Moda avec lettres
  calligraphiées Pinyon Script (`{a}` dans le texte, composant SwashText) ; boutons pilule ; marges de Meëra (`--gutter`) partout.
  Feuille : src/styles/theme-vert.css (partie 1 générée par tools/gen-theme-vert.py). Le back-office n'est pas touché ; les e-mails gardent
  un fond clair. NON vérifié visuellement ici (pas de rendu possible hors ligne) : à contrôler page par page après déploiement.
- **Compléments v0.16 (même jour).** Lot G fusionné (trois fichiers en conflit résolus à la main : layout public, en-tête, héros).
  En-tête FIXE (transparent en haut, vert au défilement : HeaderScrollState). Un seul logo partout (monogramme sans fond).
  Slogan « Robe événementielle à Bouaké », accroche « Tissées avec passion, portées avec élégance. ». Lettres calligraphiées automatiques
  sur tous les titres de section (lib/shop/swash.ts, `autoSwash`), titres en capitales à la même taille partout (`--section-title`),
  textes et titres jusqu'à la marge. Landing : deux colonnes sur ordinateur, une colonne sur téléphone. Scène « atelier » en séquence
  d'images (docs/VIDEO-SCROLL.md). Vérifié ici : 21 tests purs, syntaxe des 82 fichiers TypeScript modifiés. Pas de rendu possible ici.
- **Séquence d'images sur Cloudinary.** Les 240 images passent par `cld()` : servies par Cloudinary après `npm run media:sync` et
  `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME` dans Vercel ; repli automatique sur les fichiers du site tant que ce n'est pas fait.

## v0.17 — correctif du build et retours de la cliente (11 déc. 2026)
- **Bug du dernier push** : build Vercel en échec (`TERMS_TEXTS_VALIDATED` absent de `legal-status`) car les pages `cgu` et `cgv` et leurs fichiers, retirés par le lot G, étaient restés dans le dépôt (un zip ne supprime pas). À supprimer : voir `MANIFESTE-v0.17.txt` ou lancer `scripts/nettoyage-v0.17.sh`. Contrôle fait ici sur tout le dépôt : aucun autre import cassé (modules et noms exportés).
- **Retours de la cliente** intégrés : CDC v1.18 (§26 : réponses, décisions D-42 à D-57, questions Q-R1 à Q-R12) et plan maj 19 (§6.3 : chantiers R1 à R13). Aucun code métier changé.
- **Numéro WhatsApp** : la cliente indique que celui du CDC jusqu'à v1.17 est **personnel** ; celui de la marque est le +225 07 09 06 25 50. La valeur publique vit en base : à changer dans « Réglages ».
- **Lot H** : déjà livré (page `/admin/infrastructure`, propriétaire seulement, Neon, Cloudinary, Resend, alertes e-mail) ; non retravaillé.


## v0.18 — fusion de l'interface v0.16, WhatsApp de la marque, réseaux en lettres, logo qui rejoint le pied de page (12 déc. 2026)
- **Fusion de `crochet-fantaisie-v0_16-fichiers-modifies.zip` dans le projet complet (v0.17).** Les deux « v0.16 » étaient deux livraisons parallèles (la base : lot C + thème vert ; le zip : lot G, transition, loader, menu mobile, carrousel WebGL, logo WebP). Fusion fichier par fichier, sans écraser le thème vert, l'en-tête fixe, le héros à logo ni l'analytique de la base.
  - **Repris du zip** : transition de page SVG (deux traits or puis vert : `PageTransition.tsx`, `ui.css`), loader de première visite (`FirstLoadLoader`, `loader.css`, `lib/shop/loader.ts`), menu plein écran du téléphone sous 700 px (`MobileMenu`, `MobileMenuToggle`, `mobile-menu.css`, `lib/shop/mobile-menu-state.ts`), carrousel WebGL des robes (accueil + `/photographes` : `WebglShowcase`, `DressShowcase`, `lib/webgl/flex-carousel.ts`, `lib/shop/showcase.ts`, OGL 0.0.116), logo WebP (`public/brand/logo-crochet*.webp`, utilisé par le loader). `package.json` et `package-lock.json` : ceux du zip (la base n'avait ni `lenis` ni `ogl` dans le lock : `npm ci` aurait échoué).
  - **Adapté à la base** : en-tête (bouton du menu mobile ajouté, logo = fermeture du menu ; le menu à rideaux sert de 700 à 960 px, les liens au-delà), mise en page publique (loader, menu mobile, trois feuilles de style), analytique (seule la cible `carousel_dress` est ajoutée).
  - **NON repris** : le lot G « analytique » du zip (entonnoir `request_started` / `request_submitted` / `deposit_paid`, liste des visiteurs paginée, mise en page responsive de l'admin Analytics) : il entre en conflit avec le lot G déjà dans la base (étapes `request_sent`, scène vidéo, boutons du héros). À réconcilier à part si besoin. Le zip avait aussi son propre en-tête et son propre pied de page (version avant thème vert) : ignorés.
- **WhatsApp de la marque = +225 07 09 06 25 50** (CDC D-42). Le seed crée désormais les Réglages avec ce numéro (source unique : `BRAND_CONTACT.phone`, `src/content/teaser.ts`) et remplace la valeur provisoire « À configurer ». Le seed n'écrase JAMAIS un numéro existant (il tourne à chaque déploiement : il effacerait ce que Leno'o saisit dans « Réglages »). Pour la ligne déjà en base (numéro personnel), la migration `20261212100000_brand_whatsapp` fait le remplacement UNE fois, au prochain `prisma migrate deploy` (déploiement de production). Ensuite le numéro reste modifiable dans « Réglages ». Test : `tests/unit/brand-whatsapp.test.ts`.
- **Réseaux écrits en lettres** (WhatsApp, Instagram, TikTok, Facebook, E-mail) à la place des icônes : pied de page (`.footer-socials`), menu à rideaux et menu du téléphone. `SocialIcons.tsx` n'est plus utilisé (laissé en place : un zip ne supprime rien).
- **Logo de l'en-tête qui rejoint le pied de page** (`FooterLogoDock`, `lib/shop/footer-dock.ts`, `footer-dock.css`). Quand le pied de page entre dans l'écran, le logo quitte l'en-tête et glisse, à gauche, jusqu'à l'emplacement du logo du pied de page (mesuré à chaque image), qu'il remplace (un seul logo) ; les liens de l'en-tête (liens, bouton « Réserver », boutons de menu) s'effacent avant son arrivée. Lié au défilement donc réversible. Lenis lisse le défilement sur l'accueil (inchangé : il n'est pas sur les autres pages) ; ailleurs le logo suit le défilement natif. « Réduire les animations » : un seul saut. Sans JavaScript : rien ne change.
- **Vérifié ici** : `vitest` complet : mêmes 46 échecs qu'avant la fusion (client Prisma absent du bac à sable + vieux tests déjà en échec), +43 tests verts (dock, WhatsApp, menu mobile, loader, transition, carrousel) ; `tsc` : aucune erreur nouvelle (une de moins : le test des réseaux). **Non vérifié** : rendu dans un navigateur (le dock du logo en particulier : à regarder sur ordinateur et sur téléphone, accueil et une page courte), `next build`, la migration sur une vraie base.
- **Fusion avec la livraison v0.18 précédente (projet complet, 12 déc. 2026).** Les deux « v0.18 » étaient deux livraisons parallèles ; elles sont maintenant dans le même projet.
  - **Gardé de la livraison précédente** : loader à photos des modèles (`LOADER_PHOTOS`, `public/loader/modele-1` à `3.webp`), formulaire de contact de l'accueil (`#contact`), analytique réconciliée (lot G des deux côtés : voir « Livraison v0.17 » en tête de ce fichier), bouton du menu du téléphone calé sur le thème vert, pages légales (v0.19 et v0.20).
  - **Repris de celle-ci** : réseaux en lettres (pied de page, menu à rideaux, menu du téléphone), logo qui rejoint le pied de page, WhatsApp de la marque (seed + migration `20261212100000_brand_whatsapp`).
  - **Conflits tranchés** : loader (`FirstLoadLoader`, `loader.ts`, `loader.css`) et menu du téléphone : version à photos / thème vert conservée, réseaux en lettres appliqués au menu du téléphone ; `analytics/events.ts` : notre version (déjà un sur-ensemble : `carousel_dress` et `reserve_request`) ; texte du loader : « Robes événementielles à Bouaké ».
  - La remarque « NON repris : le lot G analytique » ci-dessus décrit l'état de cette livraison prise seule : dans le projet complet, c'est l'analytique réconciliée qui est en place.

## Lot D — Vidéos et liens, v0.17 (plan maj 18)
Leno'o publie les vidéos de ses nouvelles créations depuis le téléphone : **un fichier** (envoyé chez Cloudinary) **ou un lien** TikTok, YouTube, Instagram (ou un autre site, ouvert dans un nouvel onglet). Écran `/admin/videos` ; mêmes outils sur la fiche d'une robe (`/admin/robes/[id]`) et sur une commande de création (`/admin/creations/[id]`).
- **Emplacements** : fond du haut de l'accueil (fichier seulement, lecture automatique SANS SON, image fixe si `prefers-reduced-motion` ou économiseur de données), bloc « Vidéos » de l'accueil (retiré tant qu'aucune vidéo n'est publiée), « La robe portée » sur la fiche robe, vidéo de la tenue d'une commande de création (jamais publique ; bouton « Envoyer la vidéo par WhatsApp » avec message prêt). Pour changer la vidéo d'une robe : ajouter la nouvelle puis retirer l'ancienne.
- **Sécurité (point de vigilance du plan)** : `frame-src` passe de `'none'` à TROIS origines nommées (`youtube-nocookie.com`, `tiktok.com`, `instagram.com`), sans joker, copiées de `VIDEO_EMBED_ORIGINS` ; `tests/unit/csp.test.ts` vérifie qu'elles restent identiques. L'adresse d'un lecteur n'est jamais construite à partir du texte saisi : seulement d'un identifiant qui a passé un motif strict (`src/lib/video-link.ts`). Cadres en `sandbox`. Un lien d'un autre site n'est JAMAIS mis en cadre.
- **Consentement des lecteurs tiers** : un bouton « Lire la vidéo » avec l'avertissement d'abord ; le lecteur (et ses cookies) n'est chargé qu'après le clic. Textes ajoutés aux pages Cookies et Confidentialité.
- **Liens courts TikTok** (ce que donne le bouton « Partager ») : suivis côté serveur par `src/server/integrations/video-link.ts`, avec garde-fous (hôtes TikTok seulement, redirections suivies à la main et revérifiées une à une, 3 étapes, 6 s, corps jamais lu). Si TikTok bloque, message de repli : coller l'adresse complète.
- **Fichiers** : l'envoi direct vers Cloudinary existait déjà (signature `kind: 'video'`) ; le serveur vérifie que le fichier vient de NOTRE compte et du dossier des vidéos (`isOwnCloudinaryVideo`). Livraison allégée (largeur bornée, `q_auto`) et image d'affiche tirée de la vidéo. Suppression du fichier chez Cloudinary au retrait (au mieux).
- **Schéma** : migration `20261211120000_videos` (additive) : `SiteVideo`, enums `VideoSlot`, `VideoSource`, `VideoProvider`, contrainte `CHECK` sur la cohérence emplacement / robe / commande. Journal : `video.added`, `video.removed`.
- **Fichiers principaux** : `src/lib/video-link.ts`, `video-view.ts`, `constants/video.ts`, `validation/video.schema.ts`, `server/services/videos.service.ts`, `app/api/v1/admin/videos/**`, `admin/video-link`, `components/admin/VideoManager.tsx`, `components/shop/VideoPlayer.tsx`, `components/landing/HeroVideo.tsx`, `VideosBlock.tsx`, `styles/video.css`.
- **Décidé** : seuls YouTube, TikTok et Instagram se lisent sur le site ; Facebook, Vimeo, etc. s'ouvrent dans un nouvel onglet (ajouter un lecteur = ajouter une origine à la politique de sécurité). Maximum : 3 vidéos pour le haut de l'accueil, 8 pour le bloc, 4 par robe, 3 par commande.

## Lot F — Newsletter, v0.17 (plan maj 18)
Formulaire dans le pied de page (pas de 11ᵉ bloc) : adresse + case de consentement jamais cochée d'avance ; **double adhésion** (lien de confirmation par e-mail : sans ce clic, rien n'est envoyé) ; désabonnement en un clic ; campagnes écrites et envoyées par Leno'o depuis `/admin/newsletter` (propriétaire seulement).
- **Consentement** : la phrase exacte de la case, la date et l'origine sont enregistrées avec l'inscription (`NEWSLETTER_CONSENT_TEXT`). Le formulaire répond pareil que l'adresse soit nouvelle, déjà inscrite ou désabonnée (aucun moyen de savoir qui est inscrit). Un message de confirmation par adresse et par 10 minutes. Champ piège, limites de débit par IP (5/h) et par adresse (3/jour), clés hachées.
- **Jetons** : confirmation = jeton aléatoire dont seul le condensat est gardé ; désabonnement = jeton propre à l'abonnée, qui ne permet rien d'autre. Ouvrir le lien de désabonnement ne désabonne pas (les antivirus de messagerie ouvrent les liens) : la page a un bouton, un seul clic. Gmail / Apple Mail ont en plus leur bouton natif (`List-Unsubscribe` + `List-Unsubscribe-Post`, RFC 8058, route sans contrôle d'origine mais protégée par le jeton).
- **Campagnes** : brouillon → essai à l'adresse de Leno'o → « Envoyer » fige la liste des abonnées CONFIRMÉES → envoi par lots de 25 (la page d'administration rappelle la route tant qu'il reste des envois ; la tâche quotidienne termine le reste). Un même e-mail ne part jamais deux fois (une ligne par abonnée et campagne + clé d'idempotence). Une abonnée désabonnée après le lancement ne reçoit rien. Message en texte simple, entièrement échappé ; bouton facultatif (https, site public).
- **Tâche quotidienne** : nouvelle étape `newsletter` après les e-mails (8 s) : purge des inscriptions jamais confirmées après 7 jours, renvoi des confirmations jamais parties (48 h), suite des campagnes.
- **Schéma** : migration `20261211130000_newsletter` (additive) : `NewsletterSubscriber`, `NewsletterCampaign`, `NewsletterDelivery`. Journal : `newsletter.campaign`. Pages `/newsletter/confirmation` et `/newsletter/desabonnement` : `noindex`, `no-referrer`, exclues de `robots.txt`.
- **Textes légaux** : confidentialité (données, finalité, fondement = accord, destinataire Resend, durées, droits) à jour.
- **Un test périmé corrigé** : `tests/unit/daily-job.test.ts` attendait un journal sans l'étape `reminders` (ajoutée au lot C) ; il est aligné.
- **Pas touché** : lot E (promotions datées), comme demandé. L'annonce d'une promotion par e-mail se fait par une campagne libre.

### Vérifié / non vérifié (lots D et F)
- **Vérifié** (banc d'essai hors ligne, mini-Vitest maison, sans réseau) : 11 fichiers de test nouveaux (liens vidéo, résolution TikTok, vue publique, service et routes des vidéos, message WhatsApp, gabarits, validation, services et routes de la newsletter) et 4 fichiers complétés (`cloudinary`, `daily-job`, `resend`, `home-blocks`) : tout passe, sauf un test de `resend.test.ts` (« configuration », variables d'environnement) qui échoue déjà sur le banc dans le zip d'origine. Sur l'ensemble de la suite : aucune régression par rapport au zip d'origine (les échecs restants sont ceux du banc, qui ne remplace pas Next, Prisma ni le vrai Vitest). `csp.test.ts` et `seo-indexation.test.ts` (modifiés) ne démarrent pas sur le banc : le `frame-src` a été vérifié en appelant directement `buildCsp()`.
- **Non vérifié** : `npm run typecheck`, `build`, le vrai Vitest ; l'application des deux migrations (SQL écrit à la main dans le style de Prisma) ; aucun appel réel à Cloudinary, TikTok ou Resend ; le rendu sur téléphone (lecteur, pied de page, écrans admin) ; le bouton « Se désabonner » natif de Gmail.
- **À faire chez vous** : `npx prisma migrate deploy` ; `npm test` ; vérifier sur Vercel que `RESEND_API_KEY`, `EMAIL_FROM` (domaine vérifié chez Resend) et **`NEXT_PUBLIC_SITE_URL`** existent (sans eux, les liens de confirmation ne peuvent pas partir : `/admin/newsletter` affiche un avertissement) ; coller un vrai lien court TikTok depuis le téléphone ; s'inscrire avec sa propre adresse, confirmer, envoyer un essai, se désabonner.

## v0.21 — Collection, panier, process, pied de page (12–13 déc. 2026)

Fusion de la v0_20, des lots D (vidéos) et F (newsletter) de la v0.17, des diffs v0_24 et v0_25 (robe 3D, introduction, textes légaux, 80 jours de conservation), puis :

- **Héros** : bouton « Voir notre collection » sous l'accroche (réservation ouverte). Fond vidéo : celui du site (`HeroVideo`, v0.24) ou, si Leno'o publie une vidéo « Fond du haut de l'accueil » dans /admin/videos, celle-là (`HeroManagedVideo`, ex-`HeroVideo` du lot D, renommée pour éviter le conflit de nom).
- **Accueil** : « Comment ça marche ? » remplacé par deux parcours (achat, location) + création personnalisée + message de clôture (texte `content/process.ts` ; depuis la v0.27, chaque parcours est un diaporama d'une étape toutes les 4 s, `PROCESS_SLIDE_MS`). Section **Collections** (grandes cartes, avant Moments) : une carte par catégorie ayant des robes publiées, vers `/collection/<lien>` ; cartes par défaut (Soirée, Au crochet) tant qu'aucune n'en a. **Moments** : liste à image révélée au survol (ordinateur), vignettes sur téléphone (images du loader en attendant les vraies photos).
- **Pages** : `/collection` (toutes les robes + filtres) et `/collection/[slug]`, cartes en packshot (nom, prix d'achat et de location, pastille de couleur). Fiche robe : fil d'Ariane, tailles soulignées, boutons **Acheter** (panier) et **Louer** (déroule le calendrier). Robe réservée maintenant sur TOUTES ses tailles : photo en noir et blanc, bandeau « Réservé » en rouge, date de remise en disponibilité et décompte (`lib/rental/current-availability.ts`, `Countdown`). La page « Comment ça marche » garde les huit étapes de la location (règles tirées des réglages) sous les deux parcours.
- **Panier d'achat** : icône à côté de « Réserver », tiroir (modèle « BAG ITEMS »), lignes enregistrées dans le navigateur (`lib/shop/purchase-cart.ts`) ; « Commander » ouvre WhatsApp avec le récapitulatif (prix indicatif, Leno'o confirme prix, délai, avance de 50 %). Aucune commande n'est créée sur le serveur.
- **Menus** : même navigation que sur ordinateur (Accueil, À propos, Collection, Contact en grand) ; Comment ça marche, Sur mesure, FAQ en petit.
- **Pied de page** plein écran : logo + slogan + réseaux (un lien par réseau, espacés) ; pages d'information ; navigation ; newsletter ; filigrane « By Leno'o » ; liens légaux en bas ; « Crédits » → /credits, « Créé » → logo AKATech au survol. Slogan : « L'élégance prend forme, maille après maille. » (`BRAND_SLOGAN`).
- **13 déc.** : lettres calligraphiées dans le titre de la robe 3D ; bloc d'introduction en un seul bloc et une seule police, sans « à Bouaké » ni « assistance » ; **boutons principaux uniformes** (blanc, texte vert ; or au survol, texte toujours vert) : règle unique en fin de `v21.css`.
- **Base de données** : migration `20261212120000_purchase_color` (colonnes `Product.purchasePrice` et `colorHex`, facultatives). Formulaire robe : collection, couleur, prix d'achat. Seed : collections « Soirée » et « Au crochet » créées si absentes.
- **Tests** : 1 895 tests ; les 60 échecs restants sont ceux d'avant la fusion (client Prisma non généré dans l'environnement de contrôle).

## v0.27 — « Comment ça marche ? » en diaporama (13 déc. 2026)

Demande : même logique et même expérience sur téléphone et sur ordinateur, deux colonnes sur ordinateur, même titre (taille, police) que les autres sections, étapes en slides toutes les 4 secondes.

- **Mise en page** : la section utilise `EditorialSection`, comme Moments, Sur mesure ou FAQ : titre commun à gauche (`.ed__title` : capitales, lettres calligraphiées, `--section-title`), parcours dans la grande marge à droite ; une seule colonne sur téléphone. L'ancien titre à part (`.pr-title`, `.pr-head`, `.pr-lead`) est supprimé ; la phrase d'accroche devient l'étiquette sous le titre (`PROCESS.tag`). Le titre garde un espace insécable avant « ? ».
- **Diaporama** (`landing/ProcessSlider.tsx`, remplace l'animation GSAP de 5 s) : une étape à la fois, changement automatique toutes les 4 s (`PROCESS_SLIDE_MS` dans `content/process.ts`, transmis au CSS par `--pr-slide-ms`). La barre d'or de l'étape en cours se remplit en 4 s et c'est la fin de ce remplissage (`animationend`) qui passe à l'étape suivante : barre et changement ne se décalent jamais. Après la dernière étape, retour à la première.
- **Commandes** : barres d'étapes cliquables, flèches, bouton pause/lecture, touches ← →, balayage du doigt sur téléphone. Le défilement s'arrête au survol à la souris, au focus clavier, quand le parcours n'est plus à l'écran, et avec le bouton pause ; il ne démarre qu'une fois le parcours à l'écran.
- **Accessibilité / repli** : avec « réduire les animations » ou sans JavaScript, les six étapes s'affichent l'une sous l'autre, sans commandes (règle CSS `prefers-reduced-motion` dans `v21.css`, et `<noscript>` dans `ProcessBlock.tsx`). Aucune étape n'est masquée aux lecteurs d'écran tant que le script n'a pas démarré.
- **Page `/comment-ca-marche`** (`ProcessBlock embedded`) : mêmes diaporamas, côte à côte sur ordinateur, l'un sous l'autre sur téléphone ; le titre de la page reste celui de la page.
- **Fichiers** : `ProcessBlock.tsx` (composant serveur : section, création personnalisée, clôture), `ProcessSlider.tsx` (client), `RevealOnce.tsx` (client, apparition en douceur), `content/process.ts`, `styles/v21.css` (bloc « deux parcours en diaporama »), tests dans `tests/unit/v21-ui.test.tsx`.
- **Vérifié** : types des fichiers modifiés ; tests (aucun nouvel échec par rapport à la livraison précédente) ; vraie page lancée avec les données de démonstration (`E2E_FAKE_DATA=1`) dans Chromium, téléphone 390 px et ordinateur 1440 px : écart mesuré entre deux étapes 4,03 s ; pause, lecture, survol, flèches, barres, boucle, balayage ; titre identique à celui de « Moments » (police, taille, capitales) ; aucun débord horizontal ; mode « réduire les animations ».
- **Non vérifié** : le rendu avec les vraies polices (Bodoni Moda, Cormorant, Manrope : Google Fonts était inaccessible, polices de secours utilisées) ; le retour à la ligne exact du titre peut donc varier d'un mot.

## v0.32 — Pied de page champagne, en-tête, pages sans grille (13 déc. 2026)

Fusion du v0_31 (lot E promotions, admin) puis demandes de Leno'o / d'Elvis (détail : `MANIFESTE-v0.32.txt`).

- **Pied de page** (`footer-z.css`, `footer-dock.css`) : fond or champagne, lettres « BY LENO'O » champagne sortant du pied de page sur le vert ; le logo de l'en-tête s'assombrit en arrivant (`--dock-ink`, écrit par `FooterLogoDock`). Mention de droits partagée : `content/copyright.ts`.
- **En-tête** (`Header.tsx`, `splitHeaderLinks` dans `lib/shop/menu.ts`, bloc v0.32 de `v21.css`) : téléphone = logo à gauche + Réserver / panier / menu à droite ; ordinateur = logo au centre, À propos (+ Collection) en haut à gauche, Comment ça marche en bas à gauche et Contact en bas à droite (fixes, dans l'en-tête pour disparaître avec lui au pied de page). `HeroLogoDock` écrit `--logo-x` (le grand logo traverse l'écran vers la gauche sur téléphone).
- **Menu du téléphone** : `MobileMenu` reçoit `contacts` (`buildMenuContacts` : WhatsApp des Réglages, à défaut celui de la marque, et e-mail) au lieu des réseaux.
- **Pages** : `ContentViews.tsx` — Comment ça marche, Photographes, Sur mesure en sections + puces (`cf-list`), sans grille ; textes dans `content/studio-pages.ts` (`CUSTOM_ORDERS`, `PHOTOGRAPHERS.lead`, `lead` des parcours en paragraphes).
- **Divers** : Gala retiré de `HOME_OCCASIONS` ; tailles `--intro-size` / `--founder-size` ; bouton du panier vide = `.btn.hero-collection` ; loader sans titre.
- **Vérifié** : tests (aucun nouvel échec ; 2 anciens corrigés), types des fichiers modifiés. **Non vérifié** : rendu dans un navigateur (pas de Chromium dans l'environnement de contrôle) — à regarder sur téléphone : en-tête (largeur Réserver + panier + menu), grand logo du héros, pied de page champagne, menu.

