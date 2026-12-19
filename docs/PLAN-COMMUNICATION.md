# Plan d’implantation — By Leno’o : retours clients, e-mails, messages et son

*Version 1 · 15 décembre 2026 · lu dans `crochet-fantaisie-9.zip` (By Leno’o) et `boutique-24.zip` (Meëra). Ce fichier est la copie du plan ; l’avancement de chaque livraison est noté en bas.*

## État au 19 décembre 2026 (v0.45) — fait / pas encore fait

| Demande | État | Livré en | Reste à faire ou à vérifier |
|---|---|---|---|
| 1. Feedback (retours clientes) | **Fait** | v0.42 | Voir ci-dessous « Pas encore fait » |
| 2. E-mails HTML vers la vendeuse (gabarits de Meëra, charte By Leno'o) | **Fait** (code, tests, aperçu 390 px) | v0.40, v0.42 et v0.43 (alertes de visite et de consommation) | Envoi réel à essayer (ligne 3) |
| 3. Messages du formulaire de contact → Resend → e-mail de la vendeuse | **Fait** (code et tests) ; **perte de messages corrigée** | v0.40, correction en v0.43 (champ anti-robots) | Envoi réel jamais essayé : à vérifier. Après cette correction, envoyer un vrai message et le retrouver dans « Messages » |
| 4. Boutons WhatsApp → feuille → onglet Messages + pastille + e-mail + WhatsApp | **Fait** (code, tests, Chromium) | v0.40 et v0.41 | Essai sur un vrai téléphone |
| 5. Son glamour avec bouton activé / coupé | **Fait** | v0.39 (musique), v0.40 (sons de boutons et accordéons), v0.41 (carillon d'envoi), v0.42 (bouton en icône seule) | Essai sur iPhone |
| Divers : barres de défilement | **Fait** | v0.39 (site), v0.40 (admin) | — |
| Divers : barre latérale de l'admin coupée en bas | **Corrigé** | v0.42 | À confirmer sur le même navigateur que la capture |

### Pas encore fait

- **Envoi réel Resend** : jamais essayé (clé, `EMAIL_FROM` avec domaine vérifié, `NEXT_PUBLIC_SITE_URL`, adresse « E-mail qui reçoit les alertes » dans Réglages). Les tests utilisent un faux Resend.
- **Deux migrations à passer** sur Neon, dans l'ordre : `20261215120000_contact_messages` (v0.40) puis `20261216120000_feedback` (v0.42), avec `npx prisma migrate deploy` puis `npx prisma generate`.
- **Avis, référence « cliente vérifiée »** : seule la référence de réservation (`LOC-…`) est reconnue. Une commande de création sur mesure n'a peut-être pas de référence propre : à vérifier.
- **Durées de conservation** (messages : 90 jours et 12 mois ; avis : 90 jours et 24 mois) et **seuil d'affichage des étoiles** (5 avis) : propositions 🟡 à valider avec les textes légaux.
- **Vérifié seulement en simulation** : la section « Ce que disent nos clientes » de l'accueil (rendu testé, mais pas avec de vrais avis publiés), les écrans admin Messages et Retours (types et tests, pas de vraie base), l'ouverture de l'application WhatsApp, le son sur iPhone.
- **Pas écrit** : tests d'interface de l'écran admin « Retours » (clics sur les boutons du gestionnaire) ; la fenêtre d'avis est, elle, vérifiée dans Chromium.

## 1. Ce que contiennent les deux projets

- **Contact vers Resend : déjà branché, mais minimal.** `POST /api/v1/contact` envoie à l’e-mail de la vendeuse (réglage `notificationEmail`). Le gabarit est un petit tableau Arial (`contact-email.ts`) et rien n’est gardé en base : si Resend est en panne, le message est perdu (réponse 503). Le fichier d’état du projet note que l’envoi réel n’a jamais été vérifié.
- **Feedback : absent.** L’onglet « Témoignages » gère des captures WhatsApp ; c’est autre chose.
- **WhatsApp : une quinzaine de boutons** (accueil, pages d’information, panier, pied de page, menus, bouton flottant) ouvrent `wa.me` directement. Leno’o n’en garde aucune trace.
- **Son : aucun.** Le loader et la vidéo d’accueil sont volontairement muets.
- **Chez Meëra, tout existe** : module feedback complet, gabarits e-mail à briques, pastille de comptage dans le menu admin, moteur de sons synthétisés.
- **Piège : l’habillage de Meëra n’est pas celui de By Leno’o** (marron et orange, coins arrondis irréguliers, Poppins, bouton incliné). On reprend la structure et la logique, jamais l’habillage.

## 2. Règles de design à respecter (valables pour les cinq lots)

Sources : `tokens.css`, `uniforme.css`, cahier des charges §21, état du projet.

| Sujet | Règle |
|---|---|
| Couleurs | Vert `#0C2014`, or `#C5A15B`, ivoire `#F8F5EF`. L’or n’est jamais du texte sur ivoire (utiliser `#7A5C24`). Rouge `#9B1C1C` seulement pour « Réservé » et les erreurs. Sur fond vert : les teintes « on-dark » des jetons. |
| Polices | Bodoni Moda (titres), Pinyon Script (lettres calligraphiées), Manrope (texte). Le cahier §21.2 cite encore Cormorant : le code fait foi. |
| Boutons | Les classes de `uniforme.css` : principal `.btn` (blanc, texte vert, or au survol), secondaire `.btn-ghost` / `.btn-quiet` (pilule or), lien `.btn-link`. Aucun nouveau style de bouton. |
| Champs | Fond transparent, filet or dessous, comme le formulaire d’accueil (`.cx`). Pas de boîtes. |
| Mise en page | Pas de cartes, pas d’ombres, pas d’effet d’entrée sur chaque bloc ; filets fins ; un seul geste vedette par page. |
| Mouvement | Lent et discret (`--motion-*`, `--ease-brand`) ; « réduire les animations » respecté. |
| Accessibilité | Zone tactile ≥ 44 px, texte ≥ 13 px, contraste ≥ 4,5:1, état jamais signalé par la couleur seule. |
| Superposition | `--z-modal` (60) et `--z-toast` (70). |
| Textes | Français, vouvoiement, ton de Leno’o ; tous les textes dans `src/content/`. |
| Mobile d’abord | Tout se conçoit à 390 px, puis à 1440 px. |

`tokens.css` cite `docs/design-system-by-lenoo.html` (design system v2.0), mais ce fichier n’est pas dans le zip.

## 3. Le tronc commun

**3.1 Base de données — une migration par livraison.**

- Livraison 1 : `EmailType` + `CONTACT_MESSAGE_SELLER` ; table `ContactMessage` (identifiant, clé d’idempotence unique, `source` : `CONTACT_FORM` / `WHATSAPP_BUTTON` / `CART`, sujet, nom, canal de réponse, téléphone E.164 ou e-mail, référence de réservation facultative, message, page d’origine, contexte, statut Nouveau / Lu / Traité, dates de lecture et de traitement, note interne, `contactPurgedAt`, date de création ; index sur (statut, date)).
- Livraison 3 : `EmailType` + `FEEDBACK_ALERT_SELLER` ; table `Feedback` et ses énumérations, reprise de Meëra, avec la relation « cliente vérifiée » pointée sur `Reservation` au lieu de `Order`.

**3.2 File d’e-mails.** On réutilise `EmailNotification`, comme pour les alertes de visite (`NEW_VISITOR`). Clé anti-doublon `message:<id>` ou `feedback:<id>` ; branche ajoutée dans `composeEmail` ; envoi immédiat par `sendMessageAlertNow` et `sendFeedbackAlertNow` (calqués sur `sendVisitorAlertNow`) ; reprise par la tâche quotidienne. Cette tâche ne passe qu’une fois par jour : l’envoi immédiat reste le chemin normal.

**3.3 Principe directeur : la capture ne dépend jamais de l’e-mail.** Le message est enregistré d’abord, l’e-mail suit. Si Resend est en panne, ou si le plafond quotidien est atteint (100 e-mails par jour, partagés avec les réservations), le message apparaît quand même dans l’admin avec sa pastille, et le client est quand même redirigé vers WhatsApp. Avant ce plan, c’était l’inverse : 503 si Resend échouait.

**3.4 Admin : un groupe « Échanges »** (Messages, puis Retours), placé juste après « Location ». Sur téléphone, la barre du bas a un onglet par groupe et Meëra additionne les pastilles par groupe : la pastille se voit sans ouvrir le menu. Mécanisme `badges` de l’`AdminNav` de Meëra (`Record<href, number>`), alimenté dans `(protege)/layout.tsx` par `countNewMessages()` (qui ne lève jamais d’erreur : un compteur ne doit pas casser une page), transmis par `AdminShell` aux deux variantes du menu. Style `.admin-nav-badge` dans `admin.css`. L’entrée « Témoignages » change son libellé court « Avis » en « Captures », pour ne pas se confondre avec « Retours ».

## 4. Lot A — E-mails HTML vers la vendeuse (demande 2)

Objectif : tout ce que Leno’o reçoit a la même structure que chez Meëra, dans la charte de By Leno’o.

**Repris de Meëra** (`email-templates.ts`) : le gabarit `layout` (bande de couleur en haut, ligne du logo, grand titre avec pastille de référence, texte d’aperçu caché, pied de page, styles pour téléphone), les briques `intro`, `card`, `callout`, `button`, `keyValueRows`, `stepList`, `referencePill`, et les modèles `buildContactMessageEmail` et `buildFeedbackAlertEmail`.

| Meëra | By Leno’o |
|---|---|
| Fond beige `#F8EEDC`, surface `#FFF9F0` | Ivoire `#F8F5EF`, surface blanche |
| Bande de trois couleurs (or, orange, marron) | Bande fine vert `#0C2014` et or `#C5A15B` |
| Texte marron `#4A2210`, secondaire `#96664D` | Encre `#10241D`, secondaire `#5B6661` |
| Cartes blanches à coins arrondis | Blocs séparés par des filets fins `#DDD6C6`, sans ombre ni boîte |
| Encadré orange (`callout`) | Encadré `#EFE6D2` avec filet or à gauche |
| Bouton orange à coins irréguliers, incliné de 2° | Pilule verte, texte ivoire (un bouton blanc serait invisible sur l’ivoire), sans inclinaison |
| Poppins | Georgia (titres) et Arial (texte), comme les e-mails de réservation de Leno’o : Bodoni et Manrope ne se chargent pas dans les messageries |
| Logo Meëra via Cloudinary | Logo PNG de By Leno’o (jamais WebP : Outlook ne le lit pas), adresse absolue construite avec `NEXT_PUBLIC_SITE_URL` |

**Où.** `src/server/services/email-kit.ts` (briques partagées), `email-assets.ts`, gabarit `contact-email.ts` (livraison 1, fichier existant réécrit sur le kit) et `feedback-email.ts` (livraison 3). Les gabarits de réservation existants ne sont pas réécrits d’un coup : à la fin du lot, les trois alertes vendeuse (nouvelle demande, acompte en ligne, paiement à vérifier), l’alerte de visite et l’alerte de consommation passent sur le kit. Les e-mails adressés aux clientes ne changent pas (hors périmètre).

**Contrôle.** Un test par gabarit (texte saisi échappé, objet sur une ligne, version texte présente), aperçu HTML des e-mails, un envoi réel à la boîte de Leno’o avant mise en ligne.

## 5. Lot B — Formulaire de contact vers Resend (demande 3)

**Déjà en place :** interrupteur, contrôle de l’origine, limite par IP et par contact, champ piège, plafond de 25 messages par jour, validation partagée navigateur et serveur, `replyTo` = e-mail du client.

**À faire :**

1. Vérifier la configuration d’envoi : `RESEND_API_KEY`, `EMAIL_FROM` (domaine vérifié chez Resend), `NEXT_PUBLIC_SITE_URL`, adresse « E-mail qui reçoit les alertes » dans Réglages.
2. Remplacer `buildContactEmail` par le gabarit du lot A : fiche du client, boutons « Écrire sur WhatsApp » et « Répondre par e-mail », bouton « Ouvrir dans l’admin ».
3. Passer de « envoyer directement » à « enregistrer puis envoyer » (§3.3). Le message apparaît dans l’onglet Messages et la pastille s’allume.
4. Le plafond de 25 par jour devient un plafond d’**e-mails** : au-delà, le message est gardé et visible dans l’admin, seul l’e-mail est sauté.
5. Les deux formulaires (`LandingContactForm` et `ContactForm`) gardent leur apparence.

## 6. Lot C — Messages WhatsApp et onglet Messages (demande 4)

**Le parcours.** Le client touche un bouton « Écrire à Leno’o » → une feuille s’ouvre, déjà préremplie selon la page (robe regardée, dates, panier) → il donne son nom et son WhatsApp ou e-mail → « Envoyer ». Le site fait alors trois choses d’un coup :

1. il **enregistre** le message dans l’onglet Messages de l’admin ;
2. il **envoie l’alerte e-mail** à Leno’o (Resend) ;
3. il **ouvre WhatsApp** sur le numéro de Leno’o avec le message prérempli.

**La feuille.** Mêmes champs que le formulaire d’accueil : un seul champ « WhatsApp ou e-mail » (un « @ » = e-mail, sinon numéro ivoirien, via `contact-minimal.ts`), le nom, le message (prérempli, modifiable), le consentement. Styles `.cx`, boîte de dialogue native `<dialog>`, panneau vert, filets or. Un lien « Passer directement sur WhatsApp » reste toujours visible.

**Message prérempli.** Fonction pure `buildLenooMessage` dans `src/lib/shop/`, testée. Pour le panier, le récapitulatif existant est repris.

**La route.** `POST /api/v1/messages`, même chaîne de garde-fous que `/api/v1/contact` (les deux appellent le même service `createContactMessage`). Réponse : `{ saved: true, whatsappUrl }`. Le lien WhatsApp est construit côté serveur depuis le numéro des Réglages (repli : numéro de la marque).

**Ouverture de WhatsApp.** Après la réponse, WhatsApp s’ouvre dans un nouvel onglet (comme les liens d’origine : le site reste ouvert) et l’écran de réussite garde une pilule « Continuer sur WhatsApp » pour les téléphones qui refusent l’ouverture automatique. Si l’enregistrement échoue ou dépasse 8 s : message clair et lien du bouton touché (le même lien `wa.me` que sans la feuille). WhatsApp reste toujours accessible.

**Où brancher.** Chaque lien garde son `href` `wa.me` : sans JavaScript rien ne change ; avec JavaScript, le clic est capté.

- Accueil : `HomeIntro`, `LenooCta`, `FinalCta`, `ProcessBlock`, `ProcessJourney`.
- Pages d’information : les boutons `WhatsAppButton` de `ContentViews`.
- Le lien de repli des deux formulaires de contact. (Le bouton flottant WhatsApp a été retiré en v0.37 : il n'est plus à brancher.)
- `CartDrawer` (« Commander ») : source `CART`.
- Pied de page, menu à rideaux, menu du téléphone.
- **Hors périmètre :** le bouton de `ReservationConfirmation` et les mentions légales.

**Admin : onglet Messages.** `/admin/messages` : liste en lignes (pas de cartes), filtres Nouveau / Lu / Traité / Tous. `/admin/messages/[id]` : coordonnées, message, contexte, « Répondre sur WhatsApp », « Répondre par e-mail », « Marquer traité », note interne. Ouvrir un message le passe en « Lu » et la pastille baisse.

**Analytique.** Aucun nouvel évènement : le clic sur chaque bouton WhatsApp est déjà compté par son identifiant (`whatsapp_hero`, `whatsapp_footer`, `cart_checkout`…) et la feuille ne bloque pas ce comptage. L’identifiant du bouton est gardé avec le message (fiche du message, dans l’admin).

**Données personnelles.** Conservation 🟡 : coordonnées effacées 90 jours après « Traité » et au plus 12 mois après réception. Mise à jour de `CONSERVATION-DONNEES.md` et de la politique de confidentialité.

**Interrupteur.** `NEXT_PUBLIC_WRITE_SHEET_ENABLED` (actif par défaut).

## 7. Lot D — Feedback (demande 1)

**Repris de Meëra :** constantes et seuils, schéma zod partagé, service (enregistrer, résumé public, liste admin, comptage « Nouveau », rétention), route `POST /api/v1/feedback` (interrupteur, origine, 5 par heure et par appareil, champ piège, clé d’idempotence), route admin, fenêtre `FeedbackForm` avec `StarRating`, invitation `FeedbackInvite`, page admin, alerte e-mail à la vendeuse avec ⚠️ pour une note ≤ 2 (jamais les coordonnées de la cliente dans l’e-mail).

| Meëra | By Leno’o |
|---|---|
| Référence de commande `CMD-…` | Référence de réservation `LOC-…` : cliente « vérifiée » |
| Sujets : présentation, rapidité, produits, prix, commander, paiement, livraison, accueil Meëra, autre | Présentation du site · Rapidité · Choix des robes · Prix · Réserver une robe · Acompte et paiement · Livraison et retour · Échanges avec Leno’o · Création sur mesure · Autre chose |
| Bouton flottant « Avis » | Pas de bouton flottant : lien « Donner votre avis » dans le pied de page, invitation sur la confirmation de réservation, bouton dans l’e-mail de remerciement avec `?avis=LOC-…` |
| `feedback.css` aux couleurs de Meëra | Réécrit avec les jetons de By Leno’o |
| Étoiles et citations sur la landing | Phase finale, pas avant 5 retours |

**Fait autrement qu'écrit ci-dessus (voir l'avancement v0.42) :** un seul champ « WhatsApp ou e-mail » pour la réponse (comme le formulaire de l'accueil, pas de sélecteur d'indicatif), sujets en pastilles à cocher, affichage public livré dès cette livraison (étoiles à partir de 5 avis, citations validées), ouverture aussi par `?avis=1`.

**Admin.** `/admin/retours` : filtre « notes basses », Nouveau / Lu / Traité. **Conservation** 🟡 : coordonnées effacées 90 jours après « Traité », 24 mois au plus. Interrupteur `NEXT_PUBLIC_FEEDBACK_ENABLED`.

## 8. Lot E — Son glamour avec bouton activé / coupé (demande 5)

> **Fait autrement.** Le zip v0.39 a livré une musique d'ambiance (boucle MP3 originale) avec un bouton « Activer le son / Couper le son » (`SoundToggle`). La livraison v0.40 y ajoute les **petits sons de l'interface** (tintement sur tous les boutons, phrase à l'ouverture et à la fermeture des accordéons) sur le même réglage, et l'**ouverture des accordéons au survol de la souris**. Le plan ci-dessous (palette, règles de conduite) reste la référence pour les petits sons ; la musique d'ambiance et l'emplacement du bouton sont ceux de la v0.39.

**Principe.** Sons **synthétisés** avec l’API Web Audio (aucun fichier, aucun droit), en deux étages : fonctions pures qui décrivent chaque son, et un lecteur.

| Son | Quand | Recette |
|---|---|---|
| Ouverture | Le client active le son | Arpège de harpe montant (4 notes) et halo brillant, environ 1,4 s |
| Tintement | Toucher d’un bouton principal | Une note de cristal, environ 0,35 s |
| Soie | Changement de page, menu, panier | Souffle filtré, environ 0,4 s, calé sur les deux traits de `PageTransition` |
| Carillon | Message, avis ou demande envoyés | Deux notes de cristal en quinte, environ 0,9 s |
| Erreur | — | Aucun son |

**Le bouton.** Lettres « SON » et trois petits traits qui bougent lentement quand c’est activé, barrés quand c’est coupé ; `aria-pressed` ; zone tactile 44 px ; `currentColor`. Emplacements : en-tête (≥ 700 px), menu du téléphone, pied de page.

**Règles.** Coupé par défaut ; rien ne sonne avant un geste du visiteur ; choix mémorisé (`localStorage`, clé `lenoo-son`) et ajouté à la page Cookies ; onglet masqué = son suspendu ; aucun son dans l’admin ; interrupteur `NEXT_PUBLIC_SOUND_ENABLED`. Sur iPhone, le commutateur silencieux coupe en général aussi ce type de son.

## 9. Ordre de livraison

Chaque livraison est un zip complet.

| # | Contenu | Pourquoi dans cet ordre |
|---|---|---|
| 1 | Tronc (migration, file d’e-mails) + lot A + lot B + admin Messages (liste, fiche, pastille) | Le contact enregistre désormais des messages : il faut l’onglet pour les voir. |
| 2 | Lot C (feuille « Écrire à Leno’o », route, boutons) | Réutilise tout de la livraison 1 ; touche le plus de fichiers. |
| 3 | Lot D (feedback) | Indépendant du lot C ; réutilise le kit e-mail et la pastille. |
| 4 | Lot E (son) | Indépendant ; en dernier car il s’appuie sur des composants des livraisons 2 et 3. |

## 10. Risques

1. **Quota Resend (100 e-mails par jour)**, partagé avec les réservations : la capture ne dépend pas de l’e-mail (§3.3).
2. **Données personnelles gardées** : durées 🟡 et textes légaux à valider.
3. **Friction avant WhatsApp** : feuille courte, lien « directement sur WhatsApp », interrupteur de secours.
4. **Ouverture de WhatsApp bloquée** après un appel réseau : même onglet et pilule manuelle.
5. **Spam :** mêmes garde-fous que le contact.
6. **Pastille pas « en direct » :** mise à jour à chaque navigation ; les vraies alertes restent l’e-mail et WhatsApp.

## 11. Décisions : défauts retenus

| # | Question | Défaut retenu |
|---|---|---|
| D1 | Bouton d’avis flottant ? | Non : lien de pied de page et invitations |
| D2 | Son dès l’arrivée ou sur demande ? | Sur demande (coupé par défaut) |
| D3 | Les messages du formulaire de contact vont aussi dans l’onglet Messages ? | Oui : une seule boîte |
| D4 | « Commander » du panier passe par la feuille ? | Oui (source `CART`) : seul un message est gardé, jamais une commande |
| D5 | Bouton WhatsApp de la confirmation de réservation | Reste direct |
| D6 | Durées de conservation | Messages : 90 jours après traité, 12 mois au plus. Avis : 24 mois au plus 🟡 |
| D7 | Objet de l’alerte e-mail | « Nouveau message — … » |
| D8 | Onglet Messages visible à toute l’équipe ? | Oui |

## 12. Avancement

### Livraison v0.40 (15 déc. 2026) — tronc, e-mails vers la vendeuse, contact, onglet Messages, petits sons, survol des accordéons

Faite : base de données (migration `20261215120000_contact_messages`), kit d'e-mail, e-mail « nouveau message » sur le kit, contact enregistré puis alerte e-mail, plafond d'e-mails (le message est gardé au-delà), onglet Messages et pastille du menu, rétention des coordonnées, texte de confidentialité, petits sons des boutons, accordéons au survol.
Fusionnée avec le zip v0.39 (musique d'ambiance et barres de défilement dorées du site public).

**Écarts avec la version 1 du plan, et pourquoi :**
- **Aspect des e-mails.** Le plan proposait des « filets sans boîte ». Les trois e-mails de réservation que Leno'o reçoit déjà ont leur propre charte (bandeau vert avec filet or, carte blanche arrondie sur fond ivoire) : on s'aligne dessus plutôt que d'en créer une deuxième. Pas d'image de logo dans les e-mails : le dossier `public/` n'était pas dans le zip, le nom de la boutique en lettres du bandeau reste (comme les e-mails existants).
- **Kit d'e-mail.** Les briques ont été *extraites* de `reservation-email-templates.ts` vers `email-kit.ts` sans changer leur rendu (les tests des e-mails de réservation passent inchangés). Les alertes de visite et de consommation (anciens gabarits) ne sont **pas encore** passées sur le kit : fait en v0.43.
- **Migrations.** Une par livraison (voir §3.1) : la valeur `FEEDBACK_ALERT_SELLER` et la table `Feedback` viendront avec la livraison 3.
- **Bouton flottant WhatsApp** retiré en v0.37 : plus à brancher dans le lot C.
- **Son.** Voir l'encadré du §8.
- **Barre de défilement de l'admin** : le zip v0.39 réserve la sienne au site public ; une variante pour l'admin (fond ivoire, pouce vert) est dans `admin.css`.

**Pas vérifié ici :** un vrai envoi Resend, la migration sur Neon, le son sur iPhone (le commutateur silencieux le coupe en général), l'écoute réelle des sons (testés avec un faux lecteur audio qui compte les notes), l'affichage de l'onglet Messages avec des données réelles (pas de base dans mon environnement : testé par les tests unitaires et le typage seulement).

**Reste à faire :** voir le tableau « État » en tête de document.

### Livraison v0.41 (16 déc. 2026) — lot 2 : feuille « Écrire à Leno'o »

Faite : la feuille (fenêtre native, champs du formulaire d'accueil, message prérempli par le bouton touché), la route `POST /api/v1/messages`, le lien WhatsApp construit côté serveur depuis le numéro des Réglages, l'interrupteur `NEXT_PUBLIC_WRITE_SHEET_ENABLED`, la provenance (bouton ou panier) et le bouton d'origine dans la fiche du message, le carillon « message envoyé » (si le son est activé), les garde-fous partagés entre les deux routes (`contact-guards.ts`).

**Écarts avec la version 1 du plan, et pourquoi :**
- **Aucun bouton à modifier.** Le plan parlait de brancher une quinzaine de composants. Les liens `wa.me` restent de vrais liens (sans JavaScript, rien ne change) et un seul écouteur de clic les capte : les boutons futurs sont couverts d'office. Seuls les liens qui doivent rester directs portent `data-wa-direct` : confirmations de réservation et de commande, mentions légales, liens de secours des deux formulaires de contact et de la feuille.
- **Le message prérempli vient du bouton.** Les boutons de robe, de réservation et du panier portent déjà leur texte (paramètre `text` du lien) : la feuille le reprend tel quel, coupé à la limite de 1 200 caractères sur une ligne complète s'il est trop long. Sans texte : « Bonjour Leno'o, j'aimerais avoir des informations. », avec le nom de la robe sur une fiche de robe.
- **WhatsApp s'ouvre dans un nouvel onglet** et non dans l'onglet courant : c'est le comportement des liens d'origine, et le site (panier compris) reste ouvert.
- **Pas de nouvel évènement de statistiques.** Voir §6.
- **Messages « Panier »** : seul un message est gardé, jamais une commande (décision D4).

**Pas vérifié ici :** l'ouverture réelle de l'application WhatsApp, l'envoi réel de l'e-mail d'alerte, la feuille sur un vrai téléphone (testée dans Chromium à 390 px et 1280 px), le clic sur le vrai bouton « Commander » du tiroir du panier (testé avec un lien de même forme placé dans `.cd-root`).

**Reste à faire :** voir le tableau « État » en tête de document.

### Livraison v0.42 (18 déc. 2026) — lot 3 : retours clientes (feedback) ; barre latérale de l'admin ; bouton du son en icône

**Retours clientes, fait :**
- Migration `20261216120000_feedback` : table `Feedback` (notes du site et du service, sujets, message, « on me répond » avec coordonnées, accord d'affichage + prénom, état Nouveau / Lu / Traité, lien vers la réservation et la cliente) et valeur d'e-mail `FEEDBACK_ALERT_SELLER`.
- Fenêtre d'avis (`FeedbackSheet`) : mêmes habillage et champs que la feuille « Écrire à Leno'o » (panneau vert, filet or, champs soulignés) ; notes en vraies cases radio (flèches du clavier), sujets en pastilles, compteur, référence de réservation facultative.
- Ouvertures : lien « Donner votre avis » du pied de page, invitation sur la confirmation de réservation (référence préremplie), bouton « Donner mon avis » dans l'e-mail de remerciement, adresse `?avis=LOC-…` (s'ouvre toute seule, référence préremplie, paramètre retiré de l'adresse) ou `?avis=1`. **Pas de bouton flottant** (décision D1).
- Route `POST /api/v1/feedback` : mêmes garde-fous que les messages (interrupteur, origine, 5 par heure et par appareil, champ piège, clé d'envoi) ; la réponse ne dit jamais si la référence de réservation existait.
- Alerte e-mail à Leno'o sur le kit (« ⚠️ » si une note est ≤ 2), **sans jamais les coordonnées de la cliente** ; envoi immédiat, reprise par la tâche quotidienne.
- Admin : écran « Retours » (groupe « Échanges », avec pastille) : filtres, moyennes et répartition, marquer lu / traité, répondre, afficher ou retirer une citation (seulement avec l'accord de la cliente, un texte et un prénom), supprimer ; actions journalisées sans le texte ni les coordonnées.
- Accueil : section « Ce que disent nos clientes » sous les témoignages : étoiles à partir de 5 avis (moyenne de TOUTES les notes du site), jusqu'à 3 citations validées ; rien d'affiché tant qu'il n'y a rien.
- Conservation : coordonnées effacées 90 jours après « Traité » et au plus 24 mois après réception (tâche quotidienne) ; effacement d'une cliente : ses retours perdent coordonnées, prénom et texte. Politique de confidentialité et `CONSERVATION-DONNEES.md` à jour.
- Interrupteur `NEXT_PUBLIC_FEEDBACK_ENABLED=0` : plus de lien, plus d'invitation, plus de bouton dans l'e-mail, route fermée.

**Écarts avec Meëra, et pourquoi :** relation « cliente vérifiée » sur `Reservation` (pas `Order`) ; sujets de By Leno'o ; pas de bouton flottant ; un seul champ « WhatsApp ou e-mail » ; habillage propre (aucun style de Meëra repris).

**Barre latérale de l'admin :** la barre était posée avec une hauteur calculée en unités de fenêtre (`100vh` / `100dvh`) ; sur les navigateurs à barres d'outils qui se masquent (comme sur ta capture), elle s'arrêtait avant le bas de l'écran. Elle est maintenant ancrée en haut et en bas de la fenêtre (`position: fixed; top: 0; bottom: 0`). Mesurée à plusieurs tailles dans Chromium de bureau (où le défaut ne se reproduisait déjà pas) : elle remplit la fenêtre, le contenu reste aligné. **À confirmer sur le navigateur de la capture.**

**Bouton du son :** icône seule sur tous les écrans (plus de texte « Couper le son »), le nom reste dans l'infobulle et pour les lecteurs d'écran ; zone tactile de 48 px.

**Testé :** une vingtaine de contrôles dans Chromium pour la fenêtre d'avis (ouverture par le pied de page et par `?avis=`, notes au clavier, sujets, envoi, échecs, rouverture avec nouvelle clé, téléphone 390 px) ; 2 283 tests unitaires passent ; les fichiers de test déjà en échec avant ce chantier le restent.

### Livraison v0.43 (19 déc. 2026, 1 sur 2) — fin du lot A : alertes de visite et de consommation sur le kit d'e-mail

**Fait :**
- Alerte « Nouvelle visite » (`NEW_VISITOR`) : nouveau fichier `visitor-email.ts`, sur le kit (bandeau vert avec filet or, fond ivoire, titre en Georgia, tableau libellé / valeur, note de confidentialité, pied de page avec le nom de la marque et l'heure d'arrivée). Texte d'aperçu : zone et provenance.
- Alerte de consommation (`MONITOR_ALERT`) : nouveau fichier `monitor-alert-email.ts`, même habillage. Le niveau est écrit en toutes lettres dans le titre et dans la phrase d'ouverture (jamais la couleur seule) ; bouton « Ouvrir l'infrastructure » (absent sans `NEXT_PUBLIC_SITE_URL`) ; seuls les liens http(s) deviennent un bouton.
- Plus aucun gabarit de ce que Leno'o reçoit n'utilise l'ancien habillage (carte beige, texte brun). Il ne reste dans `email-templates.ts` que les trois gabarits de la vente en ligne, dormants (nouvelle commande, accusé de réception, changement de statut), et les deux fonctions communes `escapeHtml` et `toSubject`.

**Écarts avec le plan, et pourquoi :**
- **Deux nouveaux fichiers plutôt que deux fonctions réécrites sur place.** Comme `contact-email.ts` et `feedback-email.ts` : un fichier par alerte, qui importe le kit. Réécrire dans `email-templates.ts` aurait fait importer le kit par ce fichier alors que le kit importe déjà `escapeHtml` depuis lui (import circulaire). Les gabarits ont donc quitté `email-templates.ts` ; seuls `notifications.service.ts` et les tests les importaient.
- **Contenu inchangé.** Objets, textes et version texte sont les mêmes qu'avant (les tests existants passent tels quels) : seul l'habillage change. Pas de bouton ajouté à l'alerte de visite : sa note renvoie toujours à l'onglet Analytics.
- **Pas de couleur pour le niveau d'alerte** : le rouge reste réservé à « Réservé » et aux erreurs.

**Testé :** 8 tests pour la visite (déplacés puis étendus : charte, échappement du contenu venu du navigateur, objet sur une ligne), 3 tests ajoutés pour la consommation (charte, texte d'aperçu, lien non http(s) refusé) ; aperçu des deux e-mails rendu dans Chromium à 390 px ; toute la suite lancée avant et après : mêmes 52 échecs dans mon environnement (client Prisma non généré), 7 tests de plus qui passent.
**Pas vérifié :** le rendu dans de vraies messageries (Gmail, Outlook, Apple Mail) ; l'envoi réel par Resend ; le typage complet du dépôt (Prisma non généré chez moi : les seules erreurs de `notifications.service.ts` sont celles du client Prisma absent).

### Livraison v0.43 (19 déc. 2026, 2 sur 2) — correction : des messages du formulaire de contact n'arrivaient pas dans « Messages »

**Ce qui se passait.** Tous les formulaires du site portent un « champ piège » anti-robots, caché hors de l'écran, qu'un humain ne remplit pas. Il s'appelait `companyFax`. Les navigateurs remplissent automatiquement les champs dont le nom ressemble à « entreprise » ou « fax », même cachés : le champ piège arrivait rempli, le serveur prenait le message pour un robot et répondait « envoyé » **sans rien enregistrer**. Le visiteur voyait un succès, Leno'o ne recevait rien (ni dans « Messages », ni par e-mail). Reproduit par un test qui rejoue la chaîne complète (route et service réels, base simulée) : message normal enregistré ; même message avec le piège rempli : rien d'enregistré. C'est la seule façon que j'aie trouvée de perdre un message sans le dire. Je n'ai pas pu confirmer que c'est bien ce qui s'est produit chez toi (voir « À vérifier »).

**Ce qui est corrigé :**
- **Champ piège à nom neutre** (`cf-extra-note`, sans « company », « fax », « phone », « address »…), ignoré des gestionnaires de mots de passe, dans les **huit** formulaires qui en avaient un : contact de l'accueil, page contact, feuille « Écrire à Leno'o », fenêtre d'avis, réservation, commande, lettre d'information, liste d'attente. Les réservations et commandes pouvaient subir la même perte.
- **Plus aucune perte silencieuse côté serveur** pour les messages (formulaire de contact et feuille « Écrire à Leno'o ») : si le champ piège est rempli mais que le message est valide, il est **gardé**, rangé en « Traité » avec la note « Suspect : champ anti-robots rempli », **sans pastille et sans e-mail**. Un robot n'y gagne rien ; une vraie cliente n'y perd rien. Le visiteur voit toujours « envoyé ». Un message invalide avec le piège rempli (robot) reste ignoré.
- **Admin :** badge « Suspect » dans la liste et bandeau sur la fiche (« rien n'a été perdu : s'il a l'air vrai, répondez-lui »).
- **Garde-fous de test :** la chaîne complète est maintenant testée de façon permanente ; un test interdit tout nom « companyFax » ou « fax » dans le navigateur.

**Pas corrigé / à savoir :** les réservations, commandes, liste d'attente, lettre d'information et avis gardent leur comportement serveur (faux succès si le piège est rempli), mais le champ n'est plus reconnu par le remplissage automatique, ce qui supprime la cause. Si tu veux la même garantie « jamais perdu » sur ces routes, il faut un état « suspect » dans leurs tables.

**À vérifier de ton côté :**
1. Les deux migrations sont passées sur Neon (`npx prisma migrate deploy`) : sinon le formulaire affiche une erreur « momentanément indisponible » et l'onglet Messages ne marche pas.
2. Une page déjà ouverte avant la mise en ligne garde l'ancien champ : recharger la page.
3. Dans « Messages » (filtre « Traités »), chercher des messages « Suspect » : s'il y en a de vrais, c'est la confirmation de la cause.
4. Dans les journaux Vercel, la ligne `contact.honeypot` montre combien de fois le piège s'est déclenché.

### Livraison v0.44 (19 déc. 2026) — retouches : son après le loader, barre de l'admin lisible, tiroir du compte comme celui de la landing

**Demandes (captures de la cliente) :** la musique ne doit démarrer qu'une fois le loader terminé ; dans la navigation de l'admin sur téléphone, des noms et icônes se confondent avec le fond ; le tiroir « Mon compte » doit être le même que celui de la landing, avec le logo à la place du titre.

**Fait :**
- **Son.** Avant, un visiteur qui avait activé le son entendait la musique dès le chargement, pendant le loader (mesuré dans Chromium avec un faux lecteur : lecture à 61 ms, loader fini à 3,7 s). Maintenant `SoundToggle` attend `whenLoaderDone` (`lib/shop/loader.ts`) : la lecture part 1 ms après `cf:loader-done`, lancé par `FirstLoadLoader` quand il a disparu de l'écran. Aux visites suivantes de la session (loader sauté) ou avec « Réduire les animations », elle part tout de suite. Un minuteur de secours (9 s) évite qu'un signal perdu garde le son muet. Le bouton affiche tout de suite le choix mémorisé ; seul le lancement de la musique attend. Au retour dans l'onglet, la musique ne repart pas tant que le loader n'est pas fini.
- **Barre du bas de l'admin.** Cause : le bouton de chaque groupe (Location, Échanges, Ventes, Boutique) avait `color: inherit`, donc la couleur du texte de la page (vert foncé #10241D), identique au fond de la barre : les groupes non ouverts (Échanges et Ventes sur la capture) étaient invisibles, texte et icône. Ils sont maintenant en ivoire (contraste ≈ 15:1) ; un test compare la couleur au fond (≥ 4,5:1) pour que ça ne revienne pas.
- **Tiroir du compte** (`AdminMobileMenu.tsx`, `AdminAccount variant="drawer"`, styles `.admin-drawer*` dans `admin.css`) : même habillage et même mouvement que le menu plein écran de la landing (`MobileMenu`) : deux panneaux verts qui se déploient, liens numérotés 01/ 02/… en capitales Bodoni qui montent un à un (mêmes durées et même vitesse de fermeture, vérifiées par un test), pied avec la mention de droits. Le logo est à gauche à la place de « Mon compte » (il ramène au tableau de bord) ; croix en or à droite. « Se déconnecter » est dans le pied, en bouton secondaire de la charte (pilule or sans contour, transparente au survol). Échap et la croix referment avec le mouvement ; « Réduire les animations » : ouverture et fermeture sans mouvement ; la page ne défile pas derrière.

**Écarts avec la demande, et pourquoi :**
- Le tiroir de la landing sous 700 px est le menu plein écran ; je l'ai repris tel quel, y compris sur tablette (jusqu'à 900 px, là où la barre latérale prend le relais), alors que la landing garde ses rideaux entre 700 et 960 px. Un seul tiroir pour tout l'admin mobile.
- Les liens du tiroir sont un peu moins grands que ceux de la landing (« Export des commandes » est long et serait passé à la ligne sur trois lignes).

**Testé :** 13 tests pour le son et le loader (attente, signal unique, minuteur de secours, annulation, branchement) et 15 pour le tiroir et la barre du bas ; mesure du démarrage de la musique, avant et après, dans Chromium ; tiroir essayé dans Chromium à 390 px et 320 px (ouverture, Échap, croix, réouverture qui rejoue le mouvement, animations réduites, compte « équipe » à deux liens, aucun débordement) ; suite complète avant et après : mêmes 49 échecs dans mon environnement (client Prisma non généré, dossier `public/` absent), 28 tests de plus qui passent.
**Pas vérifié :** sur un vrai téléphone (le son sur iPhone, la barre du navigateur qui se masque) ; avec la vraie police et le vrai logo (j'ai utilisé les polices Bodoni Moda et Manrope et un logo de remplacement pour les captures) ; typage complet du dépôt (Prisma non généré chez moi : aucune erreur sur les fichiers touchés).

### Livraison v0.45 (19 déc. 2026) — fusion : le projet complet en un seul zip

Deux livraisons « v0.43 » ont été faites en parallèle à partir de la v0.42, dans deux conversations : (1) les alertes de visite et de consommation sur le kit d'e-mail, (2) la correction du champ anti-robots. La v0.44 (son, barre de l'admin, tiroir du compte) est venue après la première. La v0.45 réunit la v0.42, ces trois livraisons et la v0.44 en un seul projet complet.

**Fusion :** les fichiers des deux v0.43 ne se recouvrent pas (aucun fichier modifié par les deux) ; seul ce plan l'était : les deux sections « v0.43 » sont gardées, numérotées 1 sur 2 et 2 sur 2. Les anciens manifestes sont conservés ; les deux v0.43 ont été renommés `MANIFESTE-v0.43-alertes.txt` et `MANIFESTE-v0.43-champ-piege.txt` (même nom de fichier dans les deux zips).

**Un test corrigé à la fusion :** `tests/unit/checkout-render.test.tsx` vérifiait encore l'ancien nom du champ piège (`companyFax`) dans le formulaire de commande ; la correction du champ anti-robots l'avait renommé en `cf-extra-note` sans mettre ce test à jour (il était déjà en échec pour une autre raison, donc le nouvel écart passait inaperçu). Il attend maintenant le nom neutre et vérifie qu'aucun « fax » ne reste dans la page. Son autre échec (« Merci pour votre confiance ! » coupé par les lettres calligraphiées du titre) date d'avant la fusion et n'a pas été touché.

**Testé :** suite complète sur la v0.42 d'origine puis sur le projet fusionné : aucun échec en plus, à une exception près qui tient à mon environnement (les 2 tests de `contact-chain` demandent le client Prisma généré, que je ne peux pas produire ici ; avec un faux client Prisma, ils passent, ainsi que les 67 autres tests de la chaîne de contact). Typage : mêmes 298 erreurs que la v0.42, toutes dues au client Prisma absent. **Pas vérifié :** `npm install`, `prisma generate`, `npm run build`, et tout ce qui a besoin de la base ou de `public/`.

