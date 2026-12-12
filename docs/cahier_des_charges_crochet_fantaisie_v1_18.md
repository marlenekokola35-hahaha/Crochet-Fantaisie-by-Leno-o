# Cahier des charges — Crochet Fantaisie by Leno'o

| | |
|---|---|
| **Version** | 1.18 — retours de la cliente du 11 déc. 2026 intégrés (§26), 11 déc. 2026 ; 1.11 — étape 8, première partie : pages Comment ça marche, FAQ, Conditions de location, Photographes, Sur mesure et Contact, alimentées par les réglages de la location ; référencement local (RM-74 à RM-77) et dossier de recette et de lancement, 6 déc. 2026 ; 1.10 — étape 7 livrée : expiration automatique des demandes (tâche planifiée), écran « Réglages de la location », export Excel et PDF des réservations d'une période (RM-70 à RM-73), 6 déc. 2026 ; 1.9 — étape 6 livrée : back-office des réservations (écran « Aujourd'hui », liste et fiche, paiements par lignes, caution, annulation, décompte du retour, contrôle photo, contrat PDF, messages WhatsApp, planning et blocages, ligne sur mesure, commandes de création), 5 déc. 2026 ; 1.8 — étapes 3 et 5 livrées : écran admin « Robes », demande de réservation enregistrée avec blocage de la robe, réservation ouverte par défaut, parcours dessinés (30 nov. 2026) ; 1.7 — réponses de la cliente : essayage à la livraison après 100 % du paiement, déplacement gratuit, livraison chez la cliente, avance de 50 % pour les créations (28 nov. 2026) ; 1.6 — deux parcours séparés (location, commande de création), essayage à domicile, coordonnées (28 nov. 2026) ; 1.5 — logo reçu, vert du logo et favicon (28 nov. 2026) ; 1.4 — références d'interface (menu, header, hero, slider, collection, cookies) ; 1.3 — calendrier interactif sur la fiche robe et état « Réservé » (27 nov. 2026) ; v1.2 : landing, pages dédiées, découpage de la collection ; v1.1 : compléments de la cliente (caution, robe perdue, nettoyage, robes sur mesure) |
| **Date** | 11 décembre 2026 (v1.0 : 26 novembre 2026) |
| **Projet** | Site de marque et plateforme de **location de robes événementielles** de **Crochet Fantaisie by Leno'o**, à **Bouaké**, avec un back-office pour les robes, le calendrier, les réservations, les paiements et les cautions. Ventes crochet et collection homme dans un second temps |
| **Réalisation** | AKATech Studio (Aka) |
| **Base technique** | Code de la boutique **Meëra Kinks** (`boutique-4.zip`) : Next.js, Prisma, Neon, Cloudinary, Vercel. Le détail de la reprise est dans `plan_modification_code_meera_vers_crochet_fantaisie_maj_6.md` |
| **Sources** | Proposition commerciale validée par la cliente (26 nov. 2026), questionnaire rempli par la cliente et compléments du 27 nov. (annexe A), logo « Crochet Fantaisie by Leno'o » (vert et or), direction artistique validée |
| **Cadre de la prestation** | V1 au tarif amical convenu. **À la charge de la cliente**, sur des comptes à son nom : nom de domaine `crochetfantaisie.com` (environ 8 000 FCFA par an, déjà acheté), hébergement Vercel Pro (20 $ par mois, environ 11 000 FCFA, abonnement récurrent hors prix de développement), dépassements éventuels des offres gratuites de Neon et Cloudinary, maintenance et évolutions après livraison |

**Légende.**
✅ existe déjà dans le code Meëra Kinks (reprise directe) · 🔁 existe dans Meëra, à adapter · 🔶 à construire · ❓ à confirmer avec la cliente · 🟡 proposé par AKATech, à valider · 💤 prévu en V2

> **Ce que ce document est.** La référence du projet : ce qui est décidé, les règles que le code doit respecter, ce qui reste ouvert. Toute décision nouvelle s'ajoute au registre du §2 et au journal du §16.
> **Ce qu'il n'est pas.** Un avis juridique. Le contrat de location, les conditions et les pages légales doivent être fournis par la cliente et, si possible, relus par un professionnel.

---

## 1. Contexte et objectifs

### 1.1 Le projet
Leno'o crée des pièces en crochet à Bouaké. Elle a mis cette activité en pause et prend peu de commandes. Son projet principal pour 2027 est la **location de robes de soirée, d'anniversaire et de grands événements qu'elle confectionne elle-même**, d'après les croquis de **Famich**. Les clientes visées sont :
- les **particulières**, pour leurs événements (anniversaires, mariages, galas, cérémonies, soirées) ;
- les **photographes**, pour leurs shootings, qui durent souvent environ une heure.

La cliente verse un acompte, une caution, puis le solde. Elle rend la robe à la date convenue ; si la robe revient en bon état, la caution lui est rendue.

### 1.2 La solution
Un site de marque élégant où la cliente découvre les robes, voit **les jours où chaque robe est libre**, et envoie une **demande de réservation enregistrée sur le site**. WhatsApp s'ouvre ensuite avec le récapitulatif prérempli vers le numéro de Leno'o, qui confirme et donne les modalités de paiement (mécanisme repris de Meëra Kinks).

Leno'o gère tout depuis un back-office : robes, calendrier, réservations, paiements, cautions, contrôle des robes au retour, clientes, export.

### 1.3 Objectifs de la V1
1. Présenter la marque et la collection de robes événementielles.
2. Afficher pour chaque robe ses photos, sa taille, ses mesures, ses tarifs et sa caution.
3. Montrer les disponibilités de chaque robe, sans jamais révéler qui l'a réservée.
4. Recevoir des demandes de réservation (une ou plusieurs robes) enregistrées avant l'ouverture de WhatsApp.
5. **Rendre impossible la double réservation d'une même robe**, y compris quand deux clientes réservent au même moment.
6. Suivre séparément l'argent de la location (acompte, solde, pénalités, retenues) et l'argent de la caution, qui n'est pas un revenu.
7. Garder une trace de l'état de chaque robe au départ et au retour (photos), pour justifier une retenue.
8. Générer le contrat de location prérempli et exporter les réservations en PDF et en Excel.
9. Mesurer l'audience du site, avec consentement.

### 1.4 Phases

| Phase | Contenu | Échéance |
|---|---|---|
| **0 — Teaser** | Page unique : marque, slogan, réseaux, WhatsApp, inscription à la liste d'attente | Décembre 2026 (souhait de la cliente) |
| **1 — V1 location** | Collection de 5 robes, disponibilités, réservation, back-office complet de la location | 2027, dès que les 5 robes sont confectionnées et photographiées |
| **2 — Ventes et homme** | Vente des créations crochet et des accessoires (panier et commandes de Meëra), collection homme en vente et en location | Quelques mois après l'ouverture (réponse A5) |

### 1.5 Coordonnées publiques ✅ *(28 nov. 2026)*

| Canal | Valeur |
|---|---|
| WhatsApp (marque) | 07 09 06 25 50 (format international : +225 07 09 06 25 50) — communiqué par la cliente le 11 déc. 2026. **Remplace** le numéro WhatsApp qui figurait ici jusqu'en v1.17 : la cliente l'a indiqué comme **personnel**, il ne doit plus être publié. Un nouveau téléphone sera acheté pour la marque (réglage « WhatsApp » du back-office à mettre à jour). |
| Facebook | https://www.facebook.com/share/1JGF8kAzhP/ |
| Instagram | https://www.instagram.com/crochet_fantaisie_by_lenoo |
| TikTok | https://www.tiktok.com/@marlenecrochet0 ✅ |

Les adresses ont été nettoyées de leurs paramètres de suivi. Elles alimentent les réglages (réseaux du pied de page et du menu, bouton WhatsApp).

---

## 2. Registre des décisions

### 2.1 Décisions prises (réponses de la cliente, 26 nov. 2026)

| ID | Décision |
|---|---|
| D-01 | Marque : **Crochet Fantaisie by Leno'o**. Logo existant (crochet, pelote, lauriers, or sur vert émeraude), fourni en haute qualité. |
| D-02 | **Bouaké uniquement** pour la location. Pas de location hors de Bouaké. |
| D-03 | À l'ouverture, **seule la collection de robes événementielles** est visible. |
| D-04 | Collection homme : **vente et location**, quelques mois après la collection femme. |
| D-05 | **5 robes** au lancement, date selon le temps de confection. Robes déjà faites en **taille standard** ; les **tailles précises sont confectionnées sur réservation**. Certaines robes sont **ajustables**. |
| D-06 | Tarifs : un **prix fixe par robe** et un prix **selon la durée**. **Durée standard : 24 h.** |
| D-07 | Photographes : location **à l'heure** ou **à la demi-journée**, avec un **tarif spécial** (un shoot dure à peine une heure). Pack de plusieurs robes : à définir. |
| D-08 | Caution **selon la valeur de la robe**, **entre 30 000 et 50 000 FCFA**. |
| D-09 | **Acompte de 50 %** du montant de la location pour bloquer la date. |
| D-10 | Moyens de paiement : **Wave, Orange Money, MTN, Moov et espèces**. Les paiements sont vérifiés et confirmés par Leno'o. |
| D-11 | Caution payée **en une fois**, environ **2 semaines avant** pour une robe disponible, environ **1 mois avant** pour une robe à confectionner. Rendue **dès que l'état de la robe est vérifié et approuvé**. Précisé par D-32. |
| D-12 | Délai minimum de réservation : **1 à 2 semaines** pour une robe disponible, **1 mois** pour une robe à confectionner. |
| D-13 | Annulation : robe disponible → **caution + 25 % de l'acompte** restitués ; robe en confection → **caution seule** restituée. |
| D-14 | **Pièce d'identité et contrat signé** à chaque location. |
| D-15 | ~~Essayage chez Leno'o sur rendez-vous, gratuit avec acompte, 2 000 FCFA sinon.~~ **Remplacée le 28 nov. par D-36.** |
| D-16 | ~~Retrait sur place, ou livraison à Bouaké à la demande de la cliente.~~ **Remplacée le 28 nov. par D-38.** |
| D-17 | Retard de retour : **10 % par jour**. |
| D-18 | Dégâts : retenue du **prix exact de la réparation**. Pour une robe perdue ou irréparable : **remplacé par D-33**. |
| D-19 | Nettoyage **à la charge de la cliente**, précisé par D-34. **Au moins 24 h** entre deux locations. |
| D-20 | Une cliente peut **réserver plusieurs robes** en même temps. |
| D-21 | Accessoires (sacs, coiffes, étoles en crochet) **en vente**, pas en location. |
| D-22 | Offres prévues : premières clientes, fidélité, photographes partenaires. |
| D-23 | Crochet : pièces **prêtes et sur commande** (les commandes sont prioritaires), délai selon le modèle, **prix sur devis**. Ventes surtout à Bouaké, **expéditions possibles**, frais selon la destination. |
| D-24 | Leno'o est **prévenue par WhatsApp** de chaque nouvelle demande. |
| D-25 | **Export des réservations** en PDF et en Excel. |
| D-26 | Back-office réservé à **Leno'o seule** ; elle gère elle-même robes et créations, calendrier, cautions, historique des clientes. |
| D-27 | **Statistiques de visites** : oui, avec consentement. |
| D-28 | Direction artistique : élégante, raffinée, intemporelle ; vert émeraude, or champagne, ivoire (§4). |
| D-29 | Stack : **Next.js, Neon PostgreSQL, Cloudinary, Vercel**, sur la base du code Meëra Kinks (§8). |
| D-30 | Domaine **`crochetfantaisie.com`** déjà acheté. |
| D-31 | **Teaser en décembre 2026**, site complet en 2027. |
| D-32 | *(27 nov.)* La caution est payée **en une fois, avant de prendre la tenue**. La robe n'est jamais remise sans caution reçue. |
| D-33 | *(27 nov.)* Robe **perdue ou irréparable** : la cliente doit la **valeur exacte de la robe**. Le **prix de location et la caution déjà versés sont imputés** sur cette valeur : s'ils la couvrent, Leno'o garde les deux et rien de plus n'est dû ; sinon la cliente paie la différence. |
| D-34 | *(27 nov.)* La cliente fait **nettoyer la robe au pressing** et la rend **dans l'état où elle l'a louée**. Si Leno'o doit refaire l'entretien, les **frais d'entretien sont retenus sur la caution**. |
| D-35 | *(27 nov.)* Robe **sur mesure pour la location** : elle **rejoint le stock** après la location. Robe **sur mesure à l'achat** : elle est **vendue à la cliente**. |
| D-36 | *(28 nov., précisée par D-39)* **Pas de boutique physique.** Pas d'essayage libre chez Leno'o (exception possible, à sa discrétion, pour les personnes qu'elle connaît bien). L'essayage d'une robe de location a lieu **chez la cliente, à la livraison** (D-39). |
| D-37 | *(28 nov.)* **Deux activités, deux parcours, deux suivis.** **Location** : réservation avec calendrier, caution et retour. **Commande de création (achat)** : avance, confection, vidéo de la tenue terminée, solde, livraison. Les deux ne partagent jamais un même formulaire. |
| D-38 | *(28 nov.)* **La robe est livrée chez la cliente à Bouaké** : il n'y a ni retrait, ni boutique. Frais de livraison par quartier (RM-36). |
| D-39 | *(28 nov.)* **L'essayage se fait à la livraison**, quand la tenue est prête et que **100 % du paiement** (location soldée) est reçu ; la caution reste exigée avant la remise (D-32). **Le déplacement est gratuit** : pas de frais d'essayage. |
| D-40 | *(28 nov.)* **Commande de création** : **avance de 50 %**, le reste (50 %) **avant la livraison**. |

### 2.2 Propositions à valider (🟡)

| ID | Proposition | Pourquoi |
|---|---|---|
| P-01 | Le **solde (50 % restant)** est payé **avant la livraison** (D-39 : 100 % reçus avant l'essayage), avec la caution si elle n'a pas encore été versée. | ✅ Confirmée le 28 nov. : l'essayage a lieu quand les 100 % sont déposés. |
| P-02 | Le retard de 10 % se calcule sur le **prix de location**, **par tranche de 24 h commencée**, après une **tolérance d'une heure**. Pénalités et retenues sont **prises d'abord sur la caution**, le reste est dû. | « 10 % par jour » doit avoir une base claire pour le calcul automatique et le contrat. ❓ |
| P-03 | **Tranché par D-33** : location et caution déjà versées sont imputées sur la valeur de la robe, plus de double paiement. Conseil de tarification : fixer la caution pour que **location + caution ≈ valeur de la robe**, ce qui couvre une perte sans complément à réclamer. | — |
| P-04 | **Tranché par D-34.** On garde des **consignes d'entretien** par robe (affichées sur la fiche, dans le contrat, à montrer au pressing) et le **battement par robe** (24 h par défaut). | Le pressing doit savoir traiter le crochet et les tissus délicats ; une robe abîmée par le pressing relève des dégâts (RM-30). |
| P-05 | La pièce d'identité est **vérifiée en main propre à la livraison**. Le site enregistre seulement « pièce vérifiée : oui » et le type de pièce, **sans copie ni numéro**. | Une copie de pièce stockée en ligne est une donnée sensible à protéger ; elle n'est pas nécessaire au service. |
| P-06 | La notification WhatsApp passe par le **message prérempli que la cliente envoie** au numéro de Leno'o après sa demande (mécanisme Meëra). Un email de secours via Resend est possible si Leno'o donne une adresse. L'envoi automatique par l'API WhatsApp de Meta est **hors V1**. | Gratuit et déjà construit ; l'API WhatsApp demande un compte Meta Business vérifié et a un coût par conversation. |
| P-07 | Une demande non confirmée **bloque la robe 48 h**. Sans acompte reçu dans ce délai, la date se libère. | Évite qu'une demande oubliée bloque une robe pendant des semaines. |
| P-08 | Une réservation à plusieurs robes porte **les mêmes dates pour toutes ses robes** (même événement). | Simplifie le formulaire, le calcul et le contrat. Deux événements = deux réservations. |
| P-09 | **Validé par D-35** : une robe confectionnée pour la location rejoint le catalogue comme nouvel exemplaire, dans cette taille (RM-46). | — |
| P-10 | La caution est rendue **au plus tard 48 h après le retour**, délai affiché sur le site et dans le contrat. | « Dès que vérifiée » est juste, mais un délai écrit rassure la cliente. ❓ |
| P-11 | Photographes : **forfait shooting** (jusqu'à 2 h), **demi-journée** (jusqu'à 5 h) et **heure supplémentaire**. Pack de plusieurs robes plus tard. | Traduit la réponse B7 en tarifs calculables. ❓ montants |
| P-12 | Les effets propres à Meëra Kinks (mini-jeu, objets 3D, effet « spaghetti ») sont **retirés**. Les modals à rideaux sont **gardés**, recolorés en vert et or, avec un mouvement plus lent. | La DA demande des animations discrètes et des photos mises en avant. |
| P-13 | Le teaser montre la DA, le logo et un message « Bientôt » ; les croquis de Famich y sont ajoutés dès qu'ils sont prêts. | Les croquis ne sont pas encore disponibles (H6). |
| P-14 | Slogan, en remplacement de « Donnez vie à vos modèles » : « L'élégance se porte, le temps d'un soir. » · « Des robes d'exception, pour vos moments d'exception. » · « Votre événement mérite une création. » | La cliente souhaite changer de slogan (A2). ❓ |
| P-15 | Une **fiche Google Business Profile** en « zone desservie » (sans adresse publique) est créée au lancement. | La cliente vise la recherche « location robe Bouaké » ; c'est le premier levier local. |
| P-16 | ~~Robe sur mesure à l'achat par devis WhatsApp~~ **Remplacée le 28 nov. par D-37 et RM-52** : la commande de création a son propre parcours et son propre suivi dans le back-office. | La cliente a précisé le fonctionnement le 28 nov. |
| P-17 | **Structure de la collection** : trois notions séparées. **`audience`** (femme ou homme), **catégorie** (type de pièce : robes événementielles, crochet, accessoires ; catégories de la collection homme à définir en V2) et **mode** (location, vente ou devis), qui décide du parcours et du bouton (« Réserver », « Acheter via WhatsApp », « Demander un devis »). **V1** : seule *Femme › Robes événementielles* est visible (D-03), sans onglet ni filtre ; les autres niveaux restent fermés par un interrupteur. **V2** : affichage *Femme* (Robes événementielles, Crochet, Accessoires) et *Homme* (vente et location, D-04). | Le parcours dépend du type de pièce (location avec calendrier et caution, vente, devis), pas du genre. Avec 5 robes, un onglet ou un filtre n'aurait rien à filtrer. Contenu de la collection homme et règle d'adresses en V2 : ❓ §14.1-15 et §14.2-5 |
| P-18 | **Landing** : 10 blocs au lieu de 11 (l'introduction de marque passe dans le hero, en 2 lignes) ; la galerie n'est affichée que si de vraies photos existent. Bouton principal : **« Découvrir la collection »** (la réservation part de la fiche robe, jamais d'un bouton sans robe choisie). Photographes, sur mesure et FAQ sont des **aperçus** qui renvoient vers leur **page dédiée** (§5). | 11 sections sont longues sur mobile ; « Réserver une robe » ne mène nulle part sans robe choisie ; les deux parcours du sur mesure doivent rester séparés. |

---

## 3. Règles métier

> **Vocabulaire (D-38).** Dans cette section, « retrait » désigne la **remise de la robe**, qui se fait par **livraison chez la cliente** à Bouaké. Le modèle de données garde le nom `pickupAt` (instant de la remise).


### 3.1 Montants
- **RM-01** ✅ Tous les montants sont des **entiers en FCFA** (XOF, sans décimales).
- **RM-02** ✅ Le serveur **recalcule** prix, acompte, caution et solde à partir de la base ; il ne fait jamais confiance aux montants envoyés par le navigateur.
- **RM-03** ✅ Un frais non fixé (livraison à Bouaké, expédition crochet en V2) est affiché « **à confirmer** », jamais inventé ni compté comme 0.
- **RM-04** ✅ Chaque ligne de réservation garde un **instantané** du nom de la robe, de sa taille et de ses tarifs : une modification du catalogue ne change pas une réservation passée.

### 3.2 Tarifs de location 🔶
- **RM-05** Chaque **modèle** de robe porte : prix **24 h**, prix par **24 h supplémentaire**, tarifs **photographe** (forfait shooting, demi-journée, heure supplémentaire, P-11), **caution** (30 000 à 50 000 FCFA, D-08), **valeur de remplacement** (en cas de perte, D-18).
- **RM-06** Location événement : la durée se compte **par tranche de 24 h** à partir de l'heure de retrait. 24 h = prix de base ; chaque tranche commencée au-delà = prix par 24 h supplémentaire.
- **RM-07** Location photographe : forfait shooting ou demi-journée, plus l'heure supplémentaire au-delà du forfait choisi.
- **RM-08** Les offres (premières clientes, fidélité, photographes partenaires, D-22) sont appliquées **à la main par Leno'o en V1** : remise en montant, avec un motif, sur la fiche réservation. Codes promo automatiques : V2.

### 3.3 Disponibilités et calendrier 🔶
- **RM-09** Chaque **exemplaire** (pièce physique dans une taille donnée) a son propre calendrier. Une réservation occupe l'exemplaire du **retrait** jusqu'au **retour + battement** (24 h par défaut, D-19, P-04).
- **RM-10** **Deux occupations d'un même exemplaire ne peuvent jamais se chevaucher.** La garantie est portée par la **base de données** (contrainte d'exclusion PostgreSQL, §9.3) et pas seulement par le code : deux demandes simultanées sur les mêmes dates → la seconde reçoit « Ces dates viennent d'être prises ».
- **RM-11** Leno'o peut poser des **blocages** sur un exemplaire : entretien, retouche, confection, usage personnel. Un blocage occupe le calendrier comme une réservation.
- **RM-12** Délai minimum entre la demande et le retrait : **7 jours** pour une robe disponible (réponse « 1 à 2 semaines », valeur exacte ❓), **30 jours** pour une robe à confectionner (D-12). Valeurs réglables dans les paramètres. *(v1.18)* La cliente **recommande de réserver au moins un mois à l'avance** (préparation des créations) : à afficher comme conseil ; le délai minimum reste celui des réglages tant qu'elle ne le change pas (§26, Q-R11).
- **RM-13** Une demande non confirmée occupe l'exemplaire **48 h** (P-07) ; passé ce délai sans acompte, elle passe en « Expirée » et libère la date. Leno'o peut prolonger.
- **RM-14** Le calendrier public montre seulement **libre / occupé** par jour. Jamais de nom, de motif ou de détail.
- **RM-48** *(v1.3)* **Calendrier interactif sur la fiche robe.** La cliente choisit ses dates directement dans le calendrier (jour de retrait, puis durée ou jour de retour). Les jours occupés, bloqués ou trop proches (délai minimum, RM-12) ne sont pas sélectionnables. Les dates choisies préremplissent le formulaire de réservation (§6.2), qui demande ensuite les heures et toutes les informations de RM-20.
- **RM-49** *(v1.3)* **Remise en disponibilité.** Au moins **24 h** entre le retour d'une robe et sa remise en location (battement par exemplaire, 24 h par défaut, RM-09). Exemple : robe louée du 27 au 28 (24 h) → retour le 28, battement jusqu'au 29 → **de nouveau disponible sur le site le 29**. Le calendrier affiche le 27 et le 28 occupés, le 29 libre. L'heure exacte de retrait le 29 reste vérifiée par le serveur (retour + battement, RM-10) ; le formulaire propose l'heure la plus proche permise.
- **RM-50** *(v1.3)* **Réservations planifiées sur une même robe.** Une robe peut être réservée à l'avance plusieurs fois, sur des périodes qui ne se chevauchent pas. Une période n'est acceptée que si **elle et son battement de fin** tiennent avant la réservation suivante : le calendrier désactive les jours de départ ou de retour qui ne laissent pas ce battement. Exemple : si la robe est déjà prise à partir du 31, une location de 24 h le 29 est possible (retour le 30, battement jusqu'au 31) ; une location de 48 h le 29 ne l'est pas.
- **RM-51** 🟡 *(v1.3)* **État « Réservé ».** Quand les dates choisies (ou affichées) ne sont pas disponibles sur l'exemplaire (taille) affiché, la fiche montre un grand bandeau **« Réservé »** en rouge et la photo principale passe en **noir et blanc**. Dès la validation d'une demande, ses dates passent en rouge dans le calendrier et l'état « Réservé » s'affiche : la demande occupe la robe 48 h (RM-13), puis la réception de l'acompte la confirme. Le public voit « Réservé » dans les deux cas, jamais le statut ni le nom (RM-14). Une demande qui expire sans acompte libère les dates et la photo reprend ses couleurs. Le mot « Réservé » est toujours écrit : le rouge et le noir et blanc ne portent jamais seuls l'information. Une demande non payée bloque donc la robe jusqu'à 48 h : la limitation de débit de Meëra (✅) s'applique à la création de demandes.

### 3.4 Demande de réservation 🔁
- **RM-15** ✅ La demande est **enregistrée sur le serveur avant** l'ouverture de WhatsApp (repris de Meëra RM-12). Si l'enregistrement échoue, WhatsApp ne s'ouvre pas.
- **RM-16** ✅ *(livré v0.3)* Référence **non séquentielle** au format `LOC-XXXXXXXX` (**8** caractères de l'alphabet de Crockford, repris de `order-reference.ts` : huit et non six, car elle ouvre la page de confirmation qui montre le nom et l'adresse de la cliente, elle doit rester non devinable) ; **idempotence** : un double clic ne crée pas deux réservations (une clé par tentative ; même clé et même demande = la demande existante est renvoyée ; même clé et autre demande = 409).
- **RM-17** ✅ Pas de compte client : la cliente est reconnue par son **téléphone** (format ivoirien, repris de `phone.ts`).
- **RM-18** Une réservation contient **une ou plusieurs robes** (D-20), **aux mêmes dates** (P-08).
- **RM-19** Chaque ligne est de type **« Disponible »** (exemplaire existant) ou **« Sur mesure »** pour la location (robe confectionnée dans la taille de la cliente, qui rejoint ensuite le stock, D-35, mensurations demandées, délai de 30 jours, D-05).
- **RM-20** La demande indique : type de location (événement ou photographe), occasion, adresse de livraison à Bouaké (quartier et adresse), nom complet, téléphone, email facultatif, note. Deux cases obligatoires : « J'ai lu les conditions de location » et la case de vérification des informations (✅ D-41 de Meëra).

### 3.5 Statuts 🔶
**Réservation :** Demandée → Confirmée (acompte reçu) → [En confection, si sur mesure] → Prête → **Livrée** (D-38 : la robe est remise chez la cliente) → Rendue → **Clôturée**. Sorties possibles : **Expirée** (RM-13), **Annulée** (RM-28).

**Caution :** Non due → Attendue → Reçue → **Restituée** / **Retenue en partie** / **Retenue en totalité**.

**Paiement de la location** (recalculé, ✅ logique de Meëra RM-19) : Acompte attendu → Acompte reçu → Soldé ; Remboursé en partie (annulation).

- **RM-21** ✅ Chaque changement de statut est **journalisé** : qui, quand, avant, après, note (repris de `OrderStatusHistory`).
- **RM-22** Le statut de paiement et le statut de caution sont **calculés** à partir des lignes de paiement, jamais saisis à la main.

### 3.6 Paiements et caution 🔁
- **RM-23** Chaque mouvement d'argent est **une ligne** : type (**Acompte**, **Solde**, **Caution reçue**, **Caution restituée**, **Retenue dégâts**, **Retenue entretien**, **Compensation perte** (différence payée en cas de perte, D-33), **Pénalité de retard**, **Remboursement**), mode (**Wave, Orange Money, MTN, Moov, Espèces**), montant, date, référence de transaction facultative, note. Repris de `Payment` de Meëra, avec des types et des modes élargis.
- **RM-24** ✅ Une ligne saisie par erreur est **annulée avec un motif**, jamais supprimée.
- **RM-25** **La caution n'est pas un revenu.** Chiffre d'affaires = acomptes + soldes + pénalités + retenues − remboursements. Les cautions reçues et restituées sont suivies à part.
- **RM-26** ✅ Les numéros Wave et Orange Money **ne sont jamais affichés publiquement** : Leno'o les donne sur WhatsApp après confirmation (repris de Meëra RM-08). Le site affiche seulement le numéro WhatsApp de contact.
- **RM-27** Échéance de la caution calculée : **14 jours** avant la remise (livraison) pour une robe disponible, **30 jours** pour une robe à confectionner (D-11). Réglable. Dans tous les cas, **la robe n'est pas remise sans caution reçue** (D-32).

### 3.7 Annulation 🔶
- **RM-28** Montant restitué, calculé et proposé à Leno'o qui le valide : *(v1.18)* **Nouvelles règles de la cliente** : délai d'annulation de **72 heures après la réservation** ; **annulation après paiement du solde : 80 % remboursés, 20 % retenus**. Les cas intermédiaires restent à préciser (§26, Q-R2) ; RM-28 ci-dessus n'est donc pas encore remplacée.
  - robe **disponible** : **caution reçue + 25 % de l'acompte** ;
  - robe **en confection** : **caution reçue seulement**.
  Pour une réservation mixte, la règle s'applique **ligne par ligne**, au prorata de l'acompte. ❓ délai limite d'annulation (par exemple : aucun remboursement d'acompte moins de 48 h avant le retrait ?).

### 3.8 Retrait, retour et contrôle 🔶
- **RM-29** **Livraison et essayage** : la robe n'est remise que si les **100 % de la location** (P-01) et la **caution** (D-32) sont reçus. À la livraison chez la cliente : pièce d'identité vérifiée (P-05), contrat signé, **2 à 6 photos de l'état de départ** prises depuis le back-office (téléphone de Leno'o), puis **essayage sur place** (D-39). *(v1.18)* **Photos de contrôle à la livraison : facultatives** (réponse de la cliente) : elles ne doivent plus bloquer la remise ; elles restent proposées comme preuve (§14.1 n° 26 réglé).
- **RM-30** **Retour** : photos de l'état au retour, puis décision :
  - **robe en bon état** → caution restituée (délai P-10) ;
  - **robe rendue sale ou mal entretenue** → frais d'entretien retenus sur la caution, avec un motif (D-34) ;
  - **dégâts réparables** → retenue = coût réel de la réparation, avec un motif ;
  - **robe perdue ou irréparable** → valeur de remplacement due ; location et caution déjà versées sont imputées dessus, la cliente paie seulement la différence éventuelle (D-33). Le calcul est proposé à Leno'o, qui le valide.
- **RM-31** **Retard** : pénalité calculée selon P-02, proposée à Leno'o, enregistrée comme ligne « Pénalité de retard ». *(v1.18)* La cliente confirme **aucune tolérance de retard** et des pénalités appliquées (la tolérance d'une heure de P-02 est abandonnée ; taux et base, §26 Q-R3).
- **RM-32** Une robe rendue repasse **disponible** à la fin du battement, sauf si Leno'o pose un blocage (retouche, réparation).

### 3.9 Essayage 🔶
- **RM-33** ✅ *(révisée le 28 nov.)* **Essayage à la livraison** (D-39) : pas de demande d'essayage séparée et pas de bouton « essayage » sur la fiche robe. L'essayage a lieu chez la cliente, à la livraison, une fois la tenue prête et les 100 % reçus. ❓ si la robe ne convient pas à l'essayage : §14.1-22. *(v1.18)* **Si la robe ne convient pas à l'essayage** : une autre robe peut être proposée, ou une nouvelle robe confectionnée selon le modèle souhaité (§14.1 n° 22 réglé).
- **RM-34** ✅ **Aucun frais d'essayage** : le déplacement est gratuit (D-39). Le type de paiement « Frais d'essayage » et son réglage sont supprimés.
- **RM-35** **Aucune adresse personnelle de Leno'o n'est publiée** : il n'y a pas de boutique (D-36) et l'essayage a lieu chez la cliente.

### 3.10 Retrait et livraison à Bouaké 🔁
- **RM-36** La robe est **livrée chez la cliente à Bouaké** (D-38) ; il n'y a ni retrait, ni boutique. Frais de livraison **par quartier** (repris de `DeliveryZone`) : 500 à 1 000 FCFA selon la dernière précision de la cliente (§21) ; « à confirmer » (RM-03) tant que Leno'o n'a pas renseigné ses quartiers. L'adresse est demandée dans la demande (RM-20). ❓ le retour : §14.1-23. *(v1.18)* **Frais de livraison facturés séparément** du prix de location (réponse de la cliente) ; délai moyen **24 heures** ; livraison à domicile. **Abidjan : dès 1 500 FCFA selon le quartier**, par un livreur partenaire (§26, Q-R1).
- **RM-37** Le formulaire précise que la location se fait **à Bouaké uniquement** (D-02). *(v1.18)* ⚠️ La cliente décrit aussi des livraisons **à Abidjan** (livreur partenaire). Tant qu'elle n'a pas dit si cela concerne la **location** ou seulement les créations, la location reste **à Bouaké uniquement** (D-02) ; question Q-R1.

### 3.11 Contrat de location 🔁
- **RM-38** Le back-office génère le **contrat PDF prérempli** à partir de la réservation (cliente, robes, tailles, dates, montants, caution, règles d'annulation, de retard et de dégâts), avec des **données figées** à l'émission. Repris du reçu PDF de Meëra (`pdf.ts`, `receipt-pdf.service.ts`).
- **RM-39** Le **texte des conditions** vient de la cliente (❓ H7) ; il est relu avant mise en ligne. Le site l'affiche sur `/conditions-de-location` et l'insère dans le contrat.

### 3.12 Notifications 🔁
- **RM-40** ✅ Après enregistrement, la page de confirmation ouvre WhatsApp avec le récapitulatif prérempli vers le numéro de Leno'o (P-06).
- **RM-41** Le back-office propose des **messages WhatsApp préremplis** pour chaque étape : confirmation et modalités de paiement, rappel de caution, rappel la veille du retrait, rappel du retour, caution restituée. Repris de `whatsapp.ts` et `order-message.ts`.

### 3.13 Catalogue 🔁
- **RM-42** Un **modèle** (photos, description, tissu, occasions, consignes d'entretien, tarifs, caution, valeur) a un ou plusieurs **exemplaires** (taille, mesures, ajustable oui/non, état, notes). Repris de `Product` / `ProductVariant`.
- **RM-43** ✅ Statuts Brouillon / Publié / Archivé ; un modèle archivé reste visible dans l'historique des réservations.
- **RM-44** ✅ Slugs stables et redirections 308 si le nom change (repris de `SlugRedirect`).
- **RM-45** Chaque modèle porte une **référence** (R001 à R005 au lancement), visible sur la fiche et dans le contrat.
- **RM-46** *(v1.1)* **Sur mesure pour la location** : l'exemplaire est **créé à la confirmation** (acompte reçu), en état « En confection », avec une occupation de la confirmation jusqu'au retour + battement. Avant la confirmation, la ligne n'a pas d'exemplaire et n'occupe aucun calendrier : aucun conflit n'est possible sur une pièce qui n'existe pas encore. Après le premier retour, l'exemplaire devient réservable par d'autres clientes (D-35).
- **RM-47** *(v1.1, révisé en v1.6)* **Commande de création (achat)** : ce n'est pas une location. Pas de calendrier, pas de caution, pas de réservation. Elle suit RM-52.
- **RM-52** *(v1.6)* **Parcours de la commande de création (D-37)** : 1. la cliente choisit sa création (modèle ou échange sur WhatsApp) ; 2. elle verse l'**avance de 50 %** (D-40) : la commande est validée à sa réception ; 3. Leno'o **confectionne** ; 4. Leno'o envoie une **vidéo de la tenue terminée** ; 5. la cliente règle le **solde (les 50 % restants) avant la livraison** ; 6. la tenue est **remise ou expédiée**. Statuts proposés : Demandée → Avance reçue → En confection → Vidéo envoyée → Solde reçu → Livrée → Clôturée (sorties : Annulée). Le back-office suit ces commandes et leurs paiements (avance, solde), sur le modèle des paiements par lignes (RM-23). ❓ délai de confection, remise hors Bouaké : §14.1-20.
- **RM-53** *(v1.6)* **Séparation des parcours** : la location et la commande de création ont chacune leur formulaire, leur référence et leur suivi. Pas de pièce commune : une commande de création ne passe jamais par le calendrier de location, et une location n'a jamais d'avance de confection.
- **RM-54** *(v1.6)* **Essayage d'une création** : pas d'essayage libre chez Leno'o ; exception à sa discrétion pour les personnes qu'elle connaît bien (D-36). Avant livraison, la cliente voit la **vidéo** de la tenue terminée (RM-52).
- **RM-55** ✅ *(v1.8)* **Heure de livraison et de retour.** La cliente choisit l'**heure de livraison** dans le formulaire (10 h proposée). Elle ne peut pas être antérieure à la remise en disponibilité de la robe (RM-49) ni si tardive que le retour et son battement dépasseraient la location suivante (RM-50) : le formulaire borne le champ et le serveur revérifie. Le **retour a lieu à la même heure**, exactement 24 h × la durée après la livraison (RM-06) : il n'y a donc pas d'heure de retour à saisir.
- **RM-56** ✅ *(v1.8)* **Une demande n'est enregistrée que si elle peut être chiffrée.** Il faut le prix pour 24 h, la caution (0 est une valeur permise) et, au-delà de 24 h, le prix de la tranche supplémentaire. Sinon la fiche affiche « Tarif à confirmer » et garde le simple lien WhatsApp : rien n'est enregistré ni bloqué (RM-03, D-32). Une robe ne peut être **publiée** qu'avec au moins une photo, le prix pour 24 h, la caution et un exemplaire proposé.
- **RM-57** ✅ *(v1.8)* **Libération des demandes expirées (RM-13), trois mécanismes complémentaires** : (1) **à l'affichage**, un blocage dont le délai est dépassé compte comme libre sur la fiche et dans le devis ; (2) **à la création** d'une demande, la transaction passe en « Expirée » les demandes périmées des robes concernées et libère leurs occupations *avant* de vérifier les dates (sans cela la contrainte de la base refuserait encore la date) ; (3) ✅ **tâche planifiée** *(v1.10, RM-70)*, qui exécute la même fonction sans filtre.
- **RM-58** ✅ *(v1.8)* **Réservation ouverte par défaut.** `NEXT_PUBLIC_RESERVATION_ENABLED` ouvre la collection, les fiches et la demande de réservation quand elle est vide ou à `1` ; **seule la valeur `0` remet le teaser**. Pour la mise en ligne du teaser (décembre 2026), poser `0` sur Vercel. Le menu et le pied de page ne proposent que des pages qui existent.
- **RM-59** ✅ *(v1.8)* **Exemplaires et catalogue.** Dans le back-office, un exemplaire est mis à jour **par son identifiant** (jamais recréé : ses réservations et ses dates restent liées). Retiré du formulaire, il est supprimé s'il n'a jamais servi, sinon **désactivé**. Une robe déjà réservée ou bloquée ne se supprime pas : elle s'**archive**. Renommer une robe déjà publiée crée une redirection permanente de l'ancien lien (RM-44).

### 3.14 Back-office des réservations ✅ *(v1.9, étape 6)*

> Principe commun : **une seule porte d'écriture** par réservation (route `actions`). Chaque geste est revérifié par le serveur (RM-02), exécuté sous **verrou de ligne** (deux gestes simultanés ne passent pas tous les deux les mêmes vérifications), recalcule les statuts (RM-22) et passe dans le **journal d'audit** (identité de Leno'o, action, montants, motif).

- **RM-60** ✅ **Registre des paiements.** Trois familles de lignes : *argent reçu* (acompte, solde, caution reçue, **complément payé**), *argent rendu* (caution restituée, remboursement de location), *charges du retour* (pénalité de retard, retenue dégâts, retenue entretien, perte). Une charge n'est pas un mouvement d'argent : c'est ce que la cliente doit ; elle est prise **d'abord sur la caution**, et le surplus éventuel est dû puis réglé par un « complément payé ». **Chiffre d'affaires** (précise RM-25) = acomptes + soldes + compléments + **part des charges réellement retenue sur la caution** (au plus la caution reçue) − remboursements ; un surplus dû ne devient du chiffre d'affaires qu'une fois payé. La saisie refuse ce que la frappe a pu rater : montant non entier ou nul, dépassement de ce qui reste à payer (acompte, solde, caution, complément, remboursement), paiement sur une demande expirée ou annulée, caution avant confirmation ou après livraison.
- **RM-61** ✅ **Confirmation automatique.** Dès que l'acompte demandé est reçu, la demande passe en « Confirmée », le blocage de 48 h est levé et les dates sont acquises (garde-fou : sans cela, une demande payée mais non confirmée serait expirée au bout de 48 h et ses dates libérées, RM-13). Annuler la ligne d'acompte d'une réservation confirmée la ramène à « Demandée » avec un nouveau blocage de 48 h (sauf robe sur mesure : l'exemplaire existe déjà). Les statuts de paiement et de caution sont recopiés dans les colonnes `paymentStatus` et `depositStatus` après chaque écriture.
- **RM-62** ✅ **Restitution de la caution.** Échéance = instant du retour + `depositRefundHours` (24 h, réglable, P-10). La restitution ne s'enregistre qu'**après la validation du décompte** et ne dépasse jamais ce qui reste détenu. Un bloc « Caution à rendre » de l'écran « Aujourd'hui » passe en alerte quand l'échéance est dépassée.
- **RM-63** ✅ **Remise de la robe : conditions bloquantes** (D-32, D-39, RM-29, §20) : caution reçue, **frais de livraison fixés** (« à confirmer » bloque, RM-03), location payée **à 100 %** livraison comprise, pièce d'identité vérifiée en main propre (**type seulement**, jamais copie ni numéro, P-05), contrat signé, **2 à 6 photos** de l'état de départ par robe. Le bouton « Marquer livrée » est grisé avec la raison affichée, et le serveur refuse le passage si une condition manque. « Prête » n'exige aucun paiement (c'est l'état de la tenue), la remise si.
- **RM-64** ✅ **Décompte du retour** (RM-30, RM-31, D-17, D-18, D-33, D-34). À « Rendue », l'heure réelle du retour est enregistrée. Le système **propose** puis Leno'o **valide** : pénalité de retard = **10 % de la caution par jour** (jamais du prix de location), chaque tranche de 24 h **commencée** après l'heure prévue comptant pour un jour, **sans tolérance codée** (❓ §14.1-2) ; frais d'entretien et coût de réparation = montants réels saisis (jamais inventés : « à saisir » si absents) ; perte = `max(valeur de remplacement − location nette, caution)` (la caution est gardée en entier, seule la différence éventuelle reste due ; valeur absente = « à saisir »). Leno'o corrige un montant et son motif avant de valider ; valider **remplace** le décompte précédent (anciennes lignes annulées avec motif, RM-24). Modifier le contrôle du retour après validation oblige à revalider. **Clôture** : chaque robe contrôlée au retour, décompte validé, caution entièrement rendue ou retenue, plus rien dû.
- **RM-65** ✅ **Annulation** (RM-28). Possible tant que la robe n'est pas livrée. Le montant est **calculé** (caution reçue + 25 % de l'acompte pour une robe disponible ; caution seule pour une robe en confection ; ligne par ligne au prorata de l'acompte pour une réservation mixte) et proposé ; s'en écarter exige un **motif**. Un **solde déjà payé** est signalé, proposé à 0 et remboursable à la main (❓ §14.1-25). Les dates se libèrent aussitôt. Arrondi : entier le plus proche (❓ à confirmer avec Leno'o).
- **RM-66** ✅ **Ligne sur mesure** (RM-46, D-35). À la confirmation, l'exemplaire est **créé** « En confection », **inactif** (invisible sur le site), avec son occupation jusqu'au retour + battement, dans la même transaction. « Prête » exige de passer par « En confection ». À la clôture, il rejoint le stock (actif) si la robe est revenue en bon état ou seulement sale ; pas si elle est abîmée ou perdue. *L'ouverture de la ligne sur mesure dans le formulaire public reste à faire (étape 8) ; le back-office sait déjà la traiter.*
- **RM-67** ✅ **Blocages manuels** (RM-11). Un blocage est une occupation de type « blocage » : mêmes règles que les réservations, **même contrainte d'exclusion** (impossible de bloquer des dates louées, la réservation concernée est nommée). Premier et dernier jour **inclus**, 90 jours au plus, motifs : entretien, retouche, confection, usage personnel, autre. Libérer un blocage conserve sa ligne et rouvre les dates.
- **RM-68** ✅ **Contrat figé** (RM-38). Les données sont **figées à l'émission** ; le PDF se génère à la demande depuis cet instantané, jamais depuis la base du moment. Si un montant ou une date change, la fiche propose de **réémettre** tant que le contrat n'est pas signé ; un contrat signé ne se réémet plus. **Le texte des conditions est provisoire** : il ne reprend que les règles décidées (§2.1) en attendant celui de la cliente (❓ §14.1-10).
- **RM-69** ✅ **Commande de création** (RM-52, RM-53, D-40). Modèle propre, sans calendrier ni caution. **Avance de 50 %** (réglage) figée à la création ; la commande est validée **à la réception de l'avance** ; le **solde** se règle seulement **après l'envoi de la vidéo** de la tenue terminée et déclenche « Solde reçu » ; la livraison exige le solde reçu. Une avance ou un solde annulé ramène à l'étape précédente. Aucune règle d'annulation ni de pénalité n'est inventée : un remboursement est une ligne saisie à la main. Pas de formulaire public en V1 : la cliente écrit sur WhatsApp, Leno'o enregistre la commande.

---

### 3.15 Réglages, exports et expiration automatique ✅ *(v1.10, étape 7)*

- **RM-70** ✅ **Expiration automatique des demandes** (complète RM-13 et RM-57). Une tâche planifiée, `GET /api/cron/reservations` (toutes les 15 minutes, `vercel.json`), fait passer en « Expirée » les demandes encore « Demandée » dont le blocage (`holdUntil`) est échu et libère leurs dates. Elle exécute la **même fonction** que les deux libérations à la volée (`releaseExpiredHolds`, sans filtre de robe) : elle ne change rien à ce que voit la cliente, elle tient à jour les statuts du back-office pour que les listes et « Aujourd'hui » ne montrent pas de demandes périmées. Protégée par `Authorization: Bearer <CRON_SECRET>` : sans secret configuré la route refuse de s'exécuter (503), avec un mauvais secret elle répond 401. Une exécution sans demande périmée n'écrit rien ; sinon une ligne d'audit `hold.expire` (nombre libéré, sans identité) est inscrite. Le résultat signale aussi les demandes restées périmées après l'exécution (`remaining`, 0 en temps normal).
- **RM-71** ✅ **Réglages de la location.** Écran `/admin/parametres/location` : acompte (`downPaymentPercent`, 1 à 100 %), part de l'acompte rendue à l'annulation (`cancelRefundPercent`, 0 à 100 %), pénalité par jour de retard sur la caution (`latePenaltyPercent`, 0 à 100 %), avance d'une commande de création (`creationAdvancePercent`, 1 à 100 %), délais minimum robe disponible et sur mesure (`minLeadDaysAvailable`, `minLeadDaysCustom`, 0 à 365 jours), échéance de la caution avant la livraison (`depositDueDaysAvailable`, `depositDueDaysCustom`, 0 à 365 jours), durée de blocage d'une demande non payée (`holdHours`, 1 à 168 h), délai de restitution de la caution (`depositRefundHours`, 1 à 168 h). Les bornes sont écrites **une seule fois** (`rental/desk/settings.ts`) et partagées par l'écran, le serveur et les tests ; un test vérifie que les valeurs par défaut restent celles du schéma Prisma. Un enregistrement remplace les dix réglages, n'écrit que ce qui change et journalise l'avant et l'après (`settings.rental`). **Portée** : une demande déjà enregistrée garde son acompte, ses échéances et son blocage, et un contrat déjà émis garde les règles de son émission (RM-68) ; seuls les calculs faits **plus tard** suivent le nouveau réglage (nouvelle demande, annulation, décompte du retour, échéance de restitution calculée au retour de la robe). Le battement entre deux locations reste un réglage **par exemplaire** (fiche de la robe). Numéros de paiement : RM-26 ; numéro WhatsApp et réseaux : écran « Boutique » d'origine, inchangé.
- **RM-72** ✅ **Export des réservations** (D-25). Écran `/admin/exports` (bouton « Exporter » de la liste des réservations), route `GET /api/v1/admin/exports/reservations?from=AAAA-MM-JJ&to=AAAA-MM-JJ&format=xlsx|pdf&scope=active|all`. La période retient les réservations dont la **livraison** tombe entre les deux dates, **incluses** ; 366 jours au plus et 2 000 réservations au plus (au-delà, on demande de réduire la période). Par défaut les demandes expirées sont exclues (`scope=active`). Excel : une feuille « Réservations » (17 colonnes, en-tête figé, filtres, montants numériques, dates natives) et une feuille « Résumé » (période, totaux, explications). PDF : A4 paysage, 12 colonnes, en-tête répété à chaque page, totaux et rappel de la règle de la caution. Les chiffres viennent de `summarizeLedger` (une seule source, RM-22). **« Encaissé hors caution »** = location reçue − remboursements + part des charges retenue sur la caution + compléments payés (RM-25, RM-60) ; la caution n'en fait jamais partie, les cautions encore détenues sont totalisées à part. C'est tout ce qui a été reçu pour ces réservations, **quelle que soit la date de réception** : ce montant diffère du chiffre d'affaires du mois de « Aujourd'hui », qui compte l'argent reçu pendant le mois. Le « reste à recevoir » est 0 pour une demande expirée ou annulée. Frais de livraison inconnus : « à confirmer », jamais 0 (RM-03).
- **RM-73** ✅ **Accès et traces.** Réglages et exports sont réservés à la propriétaire (rôle `OWNER`) : une employée (`STAFF`) reçoit 403 sur les routes et est renvoyée à « Aujourd'hui » depuis les écrans ; le bouton « Exporter » ne lui est pas montré. L'export contient noms et téléphones des clientes : réponse `private, no-store`, téléchargement forcé, et chaque export est inscrit au journal (`export.reservations` : période, format, nombre de lignes, jamais les données).

### 3.16 Pages de contenu et référencement local ✅ *(v1.11, étape 8 — première partie)*

- **RM-74** ✅ **Pages de contenu alimentées par les réglages.** `/comment-ca-marche`, `/faq`, `/conditions-de-location`, `/photographes`, `/sur-mesure`, `/contact`. Les pourcentages et délais cités (acompte, durée de blocage, pénalité de retard, part de l'acompte rendue à l'annulation, restitution de la caution, avance d'une commande de création) sont **lus dans les réglages de la location** (RM-71) : changer un réglage change les pages, sans retoucher un texte (mise à jour au plus tard dix minutes après). Les montants qui ne sont pas des réglages (caution de 30 000 à 50 000 FCFA, livraison de 500 à 1 000 FCFA selon le quartier, §20) sont écrits **une seule fois** dans le code. Si la base est vide ou indisponible, les pages s'affichent avec les valeurs par défaut du moteur : une page d'information ne tombe jamais en erreur 500. Les numéros de paiement, le numéro Wave, l'adresse et l'identité légale ne sont **jamais lus** par ces pages (RM-26).
- **RM-75** ✅ **Rien d'inventé** (§20.1). Les textes publics n'affirment que des règles décidées : pas de tarif photographe, pas de prix de création, pas de tolérance de retard, pas de date limite d'annulation, pas de lieu de retour, pas d'adresse de passage, pas de promesse sur le délai de confection d'une création à acheter. Des tests le vérifient : seuls les montants et pourcentages autorisés apparaissent ; le site et le contrat disent les mêmes chiffres (pénalité, restitution, annulation) ; chaque page de la liste a son fichier ; les messages WhatsApp préremplis ne contiennent ni prix ni date inventés.
- **RM-76** ✅ **Conditions de location provisoires.** Tant que `RENTAL_TERMS_REVIEWED` est faux (même drapeau que le contrat PDF, RM-38), la page affiche un bandeau « en cours de validation ». Le texte de la cliente (§14.1-10) remplacera `src/content/rental-conditions.ts` ; les nombres restent lus dans les réglages.
- **RM-77** ✅ **Référencement local** (§11). Chaque page a un titre de 60 caractères au plus (marque et ville quand c'est possible), une description de 80 à 160 caractères, une adresse canonique et un aperçu de partage ; un fil d'Ariane en données structurées ; la FAQ publie ses treize questions en `FAQPage` (texte brut) ; la page Contact déclare l'activité en **zone desservie à Bouaké**, **sans adresse ni téléphone** (P-15, §17.9), avec les seuls réseaux renseignés. Une seule liste (`CONTENT_PAGES`) alimente les métadonnées, le plan du site, le menu et le pied de page : une page ne peut pas être au menu sans être au plan du site.
- **Ton** : les pages vouvoient la cliente (§14.1-28). **Accessibilité** : une seule balise `h1` par page, questions de la FAQ en `<details>` natifs (lisibles sans JavaScript), boutons de 3 rem, liens externes en `noopener`, contraste mesuré sur l'ivoire : 15:1 pour le texte courant, 6,5:1 pour le texte atténué (niveau AA).


## 4. Direction artistique et expérience

### 4.1 Principe
Un univers **élégant, raffiné et intemporel**. Les **photos passent avant les effets**. Interface **minimaliste et éditoriale**, transitions douces, animations discrètes.

### 4.2 Palette

| Rôle | Couleur | Usage |
|---|---|---|
| Vert du logo ✅ | `#0C2014` | Fond du logo, en-tête, pied de page, boutons principaux, sections fortes, texte foncé sur ivoire. Mesuré sur le fichier du logo ; remplace l'émeraude `#073B2E` proposé avant |
| Or champagne | `#C5A15B` | Filets, icônes, accents, prix et titres **sur fond vert** |
| Ivoire | `#F8F5EF` | Fond principal des pages |
| Or foncé 🟡 | `#7A5C24` | Texte or **sur fond ivoire** |
| Texte courant 🟡 | `#10241D` | Paragraphes sur ivoire |
| Texte secondaire 🟡 | `#5B6661` | Légendes, aides de formulaire |
| Rouge d'état 🟡 | `#9B1C1C` | **État « Réservé »** uniquement (bandeau, jours pris du calendrier). Couleur fonctionnelle : jamais décorative, jamais couleur de marque |

**Contrastes mesurés (WCAG) :** vert sur ivoire **15,7:1** ✔ · or champagne sur vert **7,0:1** ✔ · or champagne sur ivoire **2,2:1** ✘. L'or champagne ne sert donc **jamais de couleur de texte sur fond ivoire**, seulement pour des éléments décoratifs. Sur ivoire, le texte or utilise l'or foncé `#7A5C24` (**5,7:1**). Rouge d'état sur ivoire **7,5:1** ✔ ; texte blanc sur le bandeau rouge **8,2:1** ✔.

### 4.3 Typographie 🟡
- **Titres** : serif élégante avec du caractère, par exemple **Cormorant Garamond** ; capitales espacées façon **Cinzel** pour les surtitres et le filigrane, en écho au lettrage du logo.
- **Textes et interface** : sans-serif moderne et lisible, par exemple **Manrope** ou **DM Sans**.
- Polices auto-hébergées via `next/font` (✅ comme Meëra), avec des polices de secours déclarées.

### 4.4 Logo
- ✅ **Logo reçu** : image 1024 × 1024 px, or sur vert (`#0C2014`), lauriers, crochet et pelote, texte « Crochet Fantaisie by Leno'o ». Le **vert du fond du logo devient le fond du logo partout** (header, menu, pied de page, cookies, espace de Leno'o) : le logo s'y fond sans cadre.
- ✅ **Favicon et icônes** : icône seule (crochet et pelote, sans lauriers ni texte, illisibles à 32 px) sur le vert du logo. Livrés : `favicon.ico`, `icon-192.png`, `icon-512.png`, `apple-touch-icon.png`.
- À produire : version **vert sur ivoire** et version **monochrome**. ❓ fichier vectoriel (SVG ou AI) à demander : l'image reçue a un grain et un fond, elle ne permet pas ces versions nettes.

### 4.5 Photographie
Robes **portées par des modèles** ; produits sur **fond neutre** ; **gros plans** sur les textures, les finitions et les détails ; visuels **éditoriaux** pour les campagnes. Images servies par Cloudinary en formats modernes, avec texte alternatif (✅).

### 4.6 Animations
- ✅ Modals à rideaux de Meëra (menu, réservation, confirmation) **recolorés en vert et or**, mouvement ralenti (P-12).
- ✅ Respect de `prefers-reduced-motion`.
- Retirés : mini-jeu, objets 3D, effet « spaghetti », intro animée lourde (P-12).

### 4.7 Pied de page 🔁
Structure du pied de page de Meëra : logo, slogan et icônes Instagram, TikTok, Facebook, WhatsApp ; pages légales et conditions ; navigation ; filigrane **CROCHET FANTAISIE** écrit en serif capitale ; crédit « créé par AKATech Studio » (✅ `FooterCredit`).

### 4.8 Références d'interface (mobile) 🟡
- **Titres de section** : petit surtitre gris, puis titre centré en grandes majuscules (environ 40 px).
- **Textes de section** : environ 17 px, interligne serré (1,25), alignés à gauche.
- **Header et menu** : voir §17.1.
- **Hero** : photo plein écran et filigrane « By Leno'o » (§17.2).
- **Cookies** : panneau qui monte du bas, avec le logo, un court texte, trois boutons (**Accepter**, **Refuser**, **Voir les préférences**) et les liens Mentions légales et Politique de confidentialité. Repris de la bannière de Meëra (✅), seul l'habillage change.
- Les maquettes mobiles (menu, hero, collection, cookies) servent de référence ; les tailles exactes se règlent sur elles.

---

## 5. Pages et adresses

| Phase | Page | Adresse | Statut |
|---|---|---|---|
| 0 | Teaser : logo, slogan, message « Bientôt », réseaux, WhatsApp, liste d'attente | `/` | ✅ livré (v0.2) |
| 0 | Mentions légales, confidentialité, cookies | `/mentions-legales`, `/politique-de-confidentialite`, `/cookies` | ✅ livré (textes provisoires) |
| 1 | Accueil : hero, collection, comment ça marche, occasions, aperçus photographes et sur mesure, FAQ, appel final (§17.2, P-18) | `/` | 🔁 |
| 1 | Collection : grille des robes ; une seule catégorie visible en V1 (P-17) | `/collection` | ✅ livré (v0.3, ouverte par défaut) |
| 1 | Photographes : formules à l'heure et à la demi-journée | `/photographes` | ✅ livré (v0.6) : contenu sans tarif, bouton WhatsApp ; le mode de réservation photographe reste à faire (étape 5) |
| 1 | Sur mesure : deux parcours distincts (location, achat) | `/sur-mesure` | ✅ livré (v0.6) : deux parcours, deux boutons WhatsApp |
| 1 | FAQ | `/faq` | ✅ livré (v0.6) : treize questions, données structurées FAQPage |
| 1 | Contact | `/contact` | ✅ livré (v0.6) : WhatsApp, réseaux, zone de service ; emplacement du formulaire (§14.2 point 20) |
| 1 | Fiche robe : galerie, taille et mesures, tarifs, caution, calendrier, réserver | `/robe/[slug]` | ✅ livré (v0.3) |
| 1 | Comment ça marche : étapes, acompte, caution, retour, retards, dégâts | `/comment-ca-marche` | ✅ livré (v0.6) : huit étapes et six règles à connaître |
| 1 | Conditions de location (texte de la cliente) | `/conditions-de-location` | ✅ livré (v0.6, texte provisoire : bandeau « en cours de validation », RM-76) |
| 1 | À propos : histoire de Leno'o (❓ A3) | `/a-propos` | ✅ livré (texte provisoire) |
| 1 | Réservation et confirmation, en modals entrant par la droite | `#reserver`, `/reservation/confirmation` | ✅ livré (v0.3) |
| 1 | Back-office | `/admin/...` (§7) | 🔁 |
| 2 | Créations crochet, accessoires, collection homme | `/crochet`, `/accessoires`, `/homme` | 💤 V2 |

✅ La 404, le sitemap, le `robots.txt` et les URLs canoniques sont repris de Meëra. *(v1.8)* Tant que les pages de l'étape 8 n'existent pas, le menu et le pied de page ne les proposent pas (un lien vers une page absente mènerait à une 404) ; « Contact » mène à la section du teaser. Tous les parcours sont dessinés dans `docs/flows/` (dix schémas SVG). *(v1.11 : les six pages de contenu existent ; leur ajout au menu, au pied de page et au plan du site reste à faire, §14.2 point 19. L'accueil complet reste à faire.)*

---

## 6. Parcours client

### 6.1 Teaser (phase 0) 🔶
1. La visiteuse découvre la marque : logo, slogan, une phrase sur le projet, message « Bientôt ».
2. Elle suit la marque sur Instagram, TikTok ou Facebook, ou écrit sur WhatsApp.
3. Elle s'inscrit sur la **liste d'attente** : prénom, numéro WhatsApp, case de consentement (« Je veux être prévenue de l'ouverture »). Inscription enregistrée en base, protégée contre les abus (✅ limitation de débit de Meëra).

### 6.2 Réservation (phase 1)
1. **Découvrir** : la collection sur l'accueil, puis la fiche d'une robe.
2. **Choisir** : photos portées et gros plans, taille standard et mesures, ajustable ou non, tarifs (24 h, jour supplémentaire, photographe), caution, consignes d'entretien.
3. **Sélectionner ses dates** : calendrier interactif du mois sur la fiche, jours libres et occupés (RM-14) ; la cliente choisit directement ses dates (RM-48 à RM-50). Option « Sur mesure » si la taille ne convient pas, avec le délai de 30 jours *(🔶 non ouverte en ligne : ligne sur mesure RM-46, étape 6)*.
4. **Réserver** (modal entrant par la droite) : dates choisies dans le calendrier (préremplies), robe ou robes, **heure de livraison** (le retour a lieu à la même heure, RM-55), occasion, quartier et adresse de livraison, coordonnées, cases obligatoires (RM-20). *(v0.3 : mode « événement » seulement ; une robe par demande depuis la fiche, le serveur accepte jusqu'à cinq robes aux mêmes dates ; mode photographe : étape 8.)*
5. **Récapitulatif avant envoi** : prix de la location, **acompte 50 %**, **caution totale** et sa date limite, solde, règles d'annulation en une ligne, lien vers les conditions. *(v0.3 : calculé par le serveur ; les « règles en bref » sont affichées ; le lien vers `/conditions-de-location` s'ajoutera avec cette page, étape 8 ; les frais de livraison sont « à confirmer », RM-03.)*
6. **Envoi** : enregistrement sur le serveur (§8.3), puis confirmation avec la référence `LOC-XXXXXXXX` et bouton **« Envoyer ma demande sur WhatsApp »** avec le message prérempli. De retour sur la fiche, ces dates sont rouges et l'état « Réservé » s'affiche (RM-51).
7. **Confirmation par Leno'o** sur WhatsApp : modalités de paiement, acompte reçu → réservation confirmée.
8. **Livraison et essayage**, **retour**, **contrôle**, **caution restituée** (§3.8).

### 6.3 Messages et erreurs
- ✅ Formats ivoiriens du téléphone et des montants repris de Meëra.
- Erreurs prévues : dates déjà prises (RM-10), délai minimum non respecté (RM-12), retour avant retrait, hors Bouaké (RM-37), conditions non acceptées. Chaque message dit **quoi faire** (« Choisissez une autre date ou écrivez-nous sur WhatsApp »).

---

## 7. Back-office

### 7.1 Écrans

| Écran | Contenu | Reprise |
|---|---|---|
| Connexion, mot de passe | Compte unique de Leno'o (D-26) | ✅ `admin/connexion`, `mot-de-passe` |
| **Aujourd'hui** (tableau de bord) | Demandes à traiter, acomptes attendus, soldes et cautions à recevoir, livraisons et retours du jour, **retards**, contrôles à faire, cautions à restituer, commandes de création en cours, chiffre d'affaires du mois (hors cautions, RM-25) | ✅ livré (v1.9) : `/admin` |
| **Calendrier** | Planning par robe et par exemplaire, réservations et blocages, ajout d'un blocage | ✅ livré (v1.9) : `/admin/calendrier` (mois, jours en colonnes, RM-67) |
| **Réservations** | Liste filtrable (statut, robe, dates, cliente), recherche par référence ou téléphone, pagination | ✅ livré (v1.9) : `/admin/reservations` (filtres par étape, recherche par référence, nom, téléphone ou robe) |
| **Fiche réservation** | Lignes, dates, statuts, paiements, caution, annulation calculée (RM-28), pénalité de retard (RM-31), photos de contrôle (RM-29, RM-30), contrat PDF (RM-38), messages WhatsApp préremplis (RM-41), journal | ✅ livré (v1.9) : `/admin/reservations/[id]` (RM-60 à RM-68) |
| **Commandes de création** | Liste et fiche : statut (RM-52), avance, solde, vidéo envoyée, livraison ou expédition, paiements | ✅ livré (v1.9) : `/admin/creations`, `/nouvelle`, `/[id]` (RM-69) |
| **Robes** | Modèles et exemplaires, photos (Cloudinary), tarifs, caution, valeur, consignes, statut | ✅ livré (v0.3) : `/admin/robes`, `/nouveau`, `/[id]` (RM-59) |
| **Clientes** | Historique des réservations par cliente, anonymisation | ✅ `clients` |
| **Liste d'attente** | Inscrites au teaser, export, message groupé préparé pour l'ouverture | ✅ livré (v0.2, sans message groupé) |
| **Export** | Réservations sur une période, en **Excel** et en **PDF** (D-25) | ✅ livré (v1.10) : `/admin/exports` (RM-72) ; bouton « Exporter » sur la liste des réservations |
| **Analytique** | Visites, pages vues, provenance, appareils, avec consentement | ✅ `analytics` |
| **Paramètres** | Numéro WhatsApp, numéros de paiement (non publics), réseaux, pourcentages (acompte, annulation, retard), délais (minimum, caution, blocage des demandes, restitution), avance des commandes de création (50 %) | ✅ livré : **numéros de paiement** `/admin/parametres/paiements` (v1.9, RM-26) ; **réglages de la location** `/admin/parametres/location` (v1.10, RM-71) ; WhatsApp et réseaux : écran « Boutique » d'origine `/admin/parametres`, inchangé (le battement se règle par exemplaire, dans la fiche de la robe). Sous-navigation Boutique · Location · Paiements |

### 7.2 Règles d'interface
- ✅ Pensé d'abord pour le **téléphone** : Leno'o prend les photos de contrôle avec son mobile, directement depuis la fiche.
- ✅ Toute action sensible (annulation, retenue, remboursement) demande une **confirmation** et un **motif**, et passe dans le journal d'audit.

---

## 8. Architecture technique

### 8.1 Stack

| Couche | Choix | Reprise |
|---|---|---|
| Application | **Next.js 14 (App Router)**, TypeScript, React 18 : site public, back-office et API (Route Handlers) dans un seul projet | ✅ |
| Base de données | **Neon PostgreSQL**, **Prisma 5**, extension **`btree_gist`** pour la contrainte anti-chevauchement | ✅ + 🔶 |
| Images | **Cloudinary** (upload signé, formats modernes) | ✅ |
| Emails (facultatif) | **Resend**, file d'envoi avec reprise | ✅ |
| PDF et Excel | `pdf-lib`, `write-excel-file` | ✅ |
| Validation | `zod`, côté serveur sur chaque route | ✅ |
| Animations | `gsap`, `lenis`, avec mouvement réduit | ✅ (`three` retiré) |
| Tests | Vitest (unitaires et intégration), Playwright (contrôle visuel) | ✅ |
| Hébergement | **Vercel Pro**, domaine `crochetfantaisie.com` | ✅ |

### 8.2 Organisation du code
Même organisation que Meëra Kinks : `src/app` (pages et routes API), `src/components` (`shop` pour le public, `admin`), `src/server` (services, intégrations), `src/lib` (logique pure, validation, constantes), `src/content` (textes), `prisma` (schéma, migrations, seed). Les **calculs** (prix, acompte, caution, annulation, retard, disponibilité) sont des **fonctions pures testées**, sans accès à la base.

### 8.3 API

| Méthode | Route | Rôle |
|---|---|---|
| GET | `/api/v1/robes/[slug]/disponibilites?mois=AAAA-MM` | Jours libres et occupés d'une robe (RM-14). 🔶 *Pas nécessaire en v0.3 : la fiche charge les occupations côté serveur et se recharge après chaque demande ; utile si le calendrier est un jour chargé mois par mois* |
| POST | `/api/v1/reservations/devis` | ✅ *(v0.3)* Calcul serveur du récapitulatif (prix, acompte, caution, solde, échéances) ; ne bloque rien |
| POST | `/api/v1/reservations` | ✅ *(v0.3)* Création de la demande : validation, délai minimum, transaction, occupation, idempotence, limitation de débit (par IP et par téléphone), champ piège ; **409** si les dates sont prises ; 200 si la même clé renvoie une demande déjà enregistrée |
| POST | `/api/v1/liste-attente` | ✅ Inscription au teaser |
| POST | `/api/v1/contact` | ✅ Formulaire de contact |
| POST | `/api/v1/track` | ✅ Analytique avec consentement |
| POST | `/api/v1/admin/reservations/[id]/actions` | ✅ *(v1.9)* Porte unique d'écriture : étape, paiement, annulation d'une ligne, remise et livraison, contrôles, annulation, contrôle photo, décompte du retour, prolongation du blocage, réémission du contrat, note (champ `action`) |
| GET | `/api/v1/admin/reservations/[id]/contrat` | ✅ *(v1.9)* Contrat PDF figé à la première émission ; réponse non mise en cache |
| — | `/api/v1/admin/robes/...` ✅ *(v0.3)* | Catalogue |
| POST, DELETE | `/api/v1/admin/blocages`, `/api/v1/admin/blocages/[id]` | ✅ *(v1.9)* Création et libération d'un blocage (409 si les dates sont prises) |
| POST | `/api/v1/admin/creations`, `/api/v1/admin/creations/[id]/actions` | ✅ *(v1.9)* Commande de création : enregistrement ; étape, paiement, annulation d'une ligne, annulation, note |
| PUT | `/api/v1/admin/payment-numbers` | ✅ *(v1.9)* Numéros de paiement (non publics) |
| PUT | `/api/v1/admin/rental-settings` | ✅ *(v1.10)* Réglages de la location (RM-71) ; propriétaire seulement ; n'écrit que ce qui change |
| GET | `/api/v1/admin/exports/reservations` | ✅ *(v1.10)* Export Excel ou PDF d'une période (RM-72) ; propriétaire seulement ; réponse non mise en cache, trace au journal |
| GET | `/api/cron/reservations` | ✅ *(v1.10)* Tâche planifiée : expiration des demandes non payées (RM-70) ; `Authorization: Bearer <CRON_SECRET>` |
| — | `/api/v1/admin/uploads/sign` | ✅ Signature des uploads Cloudinary |

---

## 9. Modèle de données

### 9.1 Repris de Meëra Kinks
✅ `AdminUser`, `AdminSession`, `AdminAuditLog`, `Category` (collections), `SlugRedirect`, `ProductImage`, `Customer`, `StoreSettings` (étendu), `DeliveryZone` (quartiers de Bouaké), `VisitorSession`, `VisitorEvent`, `EmailNotification`, `RateLimitBucket`.

`Category` désigne la **catégorie par type de pièce** (P-17) ; le genre est porté par `Product.audience`, pas par la catégorie.

💤 `Order`, `OrderItem`, `Payment`, `Receipt`, `OrderStatusHistory` restent dans le code pour la **V2 (ventes)**, désactivés par un interrupteur.

### 9.2 Adapté ou nouveau 🔶

| Modèle | Rôle | Champs principaux |
|---|---|---|
| `Product` 🔁 | **Modèle de robe** | + `kind` (location, vente ou devis), `audience` (femme ou homme, femme par défaut), `reference` (R001…), `price24h`, `pricePerExtraDay`, `pricePhotoShoot`, `pricePhotoHalfDay`, `pricePhotoExtraHour`, `depositAmount` (caution), `replacementValue`, `careInstructions`, `occasions` |
| `ProductVariant` 🔁 | **Exemplaire** : pièce physique dans une taille | + `size`, `measurements` (JSON), `isAdjustable`, `condition`, `bufferHours` (24 par défaut), `notes` |
| `Reservation` | Une demande ou réservation | `reference`, `idempotencyKey`, `customerId`, `mode` (événement ou photographe), `occasion`, `pickupAt`, `returnAt`, `deliveryAddress` (adresse de livraison, obligatoire), `status`, `depositStatus`, `paymentStatus`, montants calculés (`rentalTotal`, `downPayment`, `depositTotal`, `balance`), `depositDueAt`, `holdUntil`, `idChecked`, `idType`, `termsAcceptedAt`, `contractData` (figé), notes ; *v1.9* : `deliveryFee` (null = « à confirmer »), `discountReason`, `pickedUpAt`, `returnedAt`, `closedAt`, `contractIssuedAt`, `contractSignedAt`, `settlementValidatedAt`, `depositRefundDueAt` |
| `ReservationItem` | Une robe de la réservation | `reservationId`, `productId`, `variantId` (vide pour une ligne sur mesure jusqu'à la confirmation, RM-46), `kind` (disponible ou sur mesure), `customMeasurements`, instantanés (nom, taille, tarifs, caution) |
| `Occupation` | Une plage occupée dans le calendrier d'un exemplaire | `variantId`, `startsAt`, `blockedUntil` (retour + battement), `type` (réservation ou blocage), `reservationItemId`, `reason`, `releasedAt` |
| `ReservationPayment` | Un mouvement d'argent (RM-23) | `reservationId`, `kind`, `method`, `amount`, `receivedAt`, `providerRef`, `recordedById`, `note`, `voidedAt`, `voidReason` |
| `ReservationStatusHistory` | Journal des statuts (RM-21) | Repris de `OrderStatusHistory` |
| `Inspection` | Contrôle au départ ou au retour (RM-29, RM-30) | `reservationItemId`, `stage` (départ ou retour), `photos` (Cloudinary), `outcome` (bon état, **rendue sale**, dégâts, perte), `damageAmount`, `cleaningAmount`, `notes`, `inspectedById`, `inspectedAt` ; **un contrôle par robe et par étape** (contrainte d'unicité) |
| `CreationOrder`, `CreationPayment`, `CreationStatusHistory` | *(v1.9)* Commande de création (RM-52, RM-69) : prix convenu, avance figée, statut, vidéo, livraison ou expédition ; lignes d'avance, de solde et de remboursement (annulées avec motif) ; journal | `reference` (`CRE-XXXXXXXX`), `customerId`, `title`, `totalAmount`, `advanceAmount`, `status`, `videoSentAt`, `deliveredAt`, `promisedAt` |
| `WaitlistEntry` | Inscription au teaser | `firstName`, `phone`, `consentAt`, `createdAt`, `notifiedAt` |

`StoreSettings` reçoit les paramètres du §7.1 : `downPaymentPercent` (50), `cancelRefundPercent` (25), `latePenaltyPercent` (10), `minLeadDaysAvailable` (7), `minLeadDaysCustom` (30), `depositDueDaysAvailable` (14), `depositDueDaysCustom` (30), `holdHours` (48), `creationAdvancePercent` (50), `depositRefundHours` (24, *v1.9*), `paymentNumbers` (non publics), `city` (Bouaké). Nouveau type de paiement `EXTRA_CHARGE_PAID` (« complément payé », RM-60). Journal d'audit : actions `reservation.*`, `block.*`, `creation.*`, `settings.payment-numbers`, `settings.rental`, `export.reservations`, `hold.expire` *(v1.10)*.

### 9.3 Contrainte anti-chevauchement
Prisma ne génère pas les contraintes d'exclusion : elle est ajoutée **en SQL brut dans la migration**. Elle porte sur une **expression** à partir de deux colonnes `DateTime` normales, ce qui permet à Prisma de lire et d'écrire la table sans type spécial :

```sql
CREATE EXTENSION IF NOT EXISTS btree_gist;

ALTER TABLE "Occupation"
  ADD CONSTRAINT "occupation_no_overlap"
  EXCLUDE USING gist (
    "variantId" WITH =,
    tstzrange("startsAt", "blockedUntil", '[)') WITH &&
  )
  WHERE ("releasedAt" IS NULL);
```

Une occupation libérée (demande expirée ou annulée) garde sa ligne pour l'historique, mais ne bloque plus. Le service intercepte l'erreur PostgreSQL **`23P01`** (violation d'exclusion) et la transforme en réponse **409** « Ces dates viennent d'être prises ». ❓ technique : vérifier que PGlite, utilisé par les tests d'intégration de Meëra, accepte `btree_gist` ; sinon, tester la contrainte sur une branche Neon.

### 9.4 Dates et heures
Toutes les dates sont stockées en **UTC** (`timestamptz`). Bouaké est en UTC+0 toute l'année : l'heure affichée est l'heure stockée, mais l'affichage passe quand même par le fuseau `Africa/Abidjan` pour rester juste si l'hébergement change.

---

## 10. Sécurité et vie privée

### 10.1 Repris de Meëra ✅
Authentification du back-office (mots de passe hachés, sessions en base, cookies sécurisés), protection des routes d'administration, validation `zod` sur chaque route, limitation de débit avec clés hachées, journal d'audit, en-têtes de sécurité, secrets uniquement en variables d'environnement, aucune adresse IP conservée en clair, analytique soumise au consentement, durées de conservation et purge planifiée.

### 10.2 Données personnelles
- Collectées : nom complet, téléphone, email facultatif, adresse de livraison si livraison, **mensurations** si sur mesure, inscriptions à la liste d'attente.
- **Pas de copie ni de numéro de pièce d'identité** (P-05).
- **Mensurations** : demandées seulement pour une ligne sur mesure, visibles du seul back-office, effacées avec l'anonymisation de la cliente.
- **Adresse de Leno'o** jamais publiée (RM-35).
- Liste d'attente : consentement explicite, désinscription sur simple message, effacement après l'ouverture ❓ durée.
- Pages légales à adapter à Crochet Fantaisie, avec l'autorité ivoirienne de protection des données (ARTCI, loi n° 2013-450, ✅ déjà citée dans `legal-details.ts`). ❓ identité de l'éditrice (nom, statut, RCCM éventuel) et durée de conservation des réservations.

---

## 11. Référencement (SEO)
- Recherche visée : **« location robe Bouaké »** (G3) et variantes (« robe de soirée Bouaké », « location robe anniversaire Bouaké »).
- Titres et méta-descriptions uniques, générés si vides (✅) ; URLs descriptives (`/robe/robe-emeraude-r001`).
- Données structurées : `Product` avec une offre de **location** (`businessFunction` LeaseOut de GoodRelations), `LocalBusiness` en zone desservie Bouaké sans adresse publique, fil d'Ariane (🔁 JSON-LD de Meëra).
- ✅ Sitemap, `robots.txt`, URLs canoniques, back-office et confirmation non indexés.
- **Google Business Profile** (P-15) et **Google Search Console** à créer au lancement.
- Le teaser est indexable avec le nom de la marque, pour être trouvé dès décembre.

---

## 12. Qualité et tests
- **Tests unitaires** des fonctions pures : prix (24 h, jours supplémentaires, photographe), acompte, caution, échéances, annulation (disponible, en confection, mixte), pénalité de retard, délai minimum, expiration des demandes.
- **Tests d'intégration** : création de réservation, conflit de dates sur deux demandes simultanées (RM-10), idempotence, enregistrement des paiements et statuts calculés.
- ✅ **Contrôle visuel** Playwright repris de Meëra (`npm run e2e:visual`) sur l'accueil, une fiche robe, la réservation et le back-office mobile.
- Avant chaque livraison : `npm test`, vérification TypeScript et build **au vert**. Aucune livraison avec un test en échec.
- Recette avec Leno'o sur son téléphone : une réservation complète, de la demande à la caution restituée.

---

## 13. Ordre de réalisation

| Étape | Contenu | Phase |
|---|---|---|
| 0 | Préparation du dépôt à partir de Meëra (nettoyage, retraits, renommages) | 0 |
| 1 | DA : couleurs, polices, logo, en-tête, pied de page, modals recolorés | 0 |
| 2 | Teaser, liste d'attente, pages légales de base, analytique, mise en ligne sur `crochetfantaisie.com` | 0 — **décembre 2026** |
| 3 | Catalogue : modèles et exemplaires, fiche robe, back-office des robes | 1 |
| 4 | Disponibilités : occupations, contrainte, blocages, calendrier public et back-office | 1 |
| 5 | Réservation publique : devis serveur, formulaire, création, WhatsApp, confirmation | 1 |
| 6 | Back-office des réservations : statuts, paiements, caution, annulation, retard, contrôle photo, contrat PDF, messages WhatsApp, écran « Aujourd'hui » | 1 |
| 7 | Paramètres, export PDF et Excel, liste d'attente en back-office | 1 |
| 8 | Contenus (comment ça marche, conditions, à propos, FAQ), SEO local, tests, recette, lancement | 1 — **2027** |
| 9 | Ventes crochet et accessoires, collection homme, offres automatiques | 2 💤 |

**État au 6 décembre 2026 (v0.6).** Étapes **0, 1, 2 faites** ; **3 faite** ; **4 faite** (moteur, occupations, contrainte, calendrier public, planning et blocages du back-office) ; **5 faite en mode événement** (restent : mode photographe, ouverture publique de la ligne sur mesure, courriel facultatif à Leno'o, lien vers les conditions) ; **6 faite** (back-office des réservations et commandes de création) ; **7 faite** (réglages de la location, exports Excel et PDF, tâche d'expiration ; la liste d'attente exportable date de la v0.2) ; **8 commencée** (six pages de contenu, référencement local, dossier de recette et de lancement ; restent l'accueil complet, la fiche Google Business Profile, la recette et la mise en ligne). Voir §25.

**Hors périmètre** : paiement en ligne intégré (API Wave ou agrégateur), envoi automatique par l'API WhatsApp, compte client, prise de rendez-vous d'essayage en ligne, application mobile, multilingue.

---

## 14. Informations à confirmer

### 14.1 Avec la cliente ❓
1. ✅ Le **solde** se paie avant la livraison (P-01, D-39).
2. Base de calcul du **retard** et tolérance (P-02). *(v1.9 : codé à 10 % de la caution par jour, tranche de 24 h commencée, sans tolérance, arrondi à l'entier le plus proche ; la pénalité est proposée et Leno'o la corrige avant de valider. À confirmer.)* ✅ *(v1.18, 11 déc.)* **Aucune tolérance**, pénalités appliquées (réponse de la cliente) ; le code est déjà sans tolérance (10 % de la caution par jour). Taux et base : Q-R3.
3. **Prix des robes sur mesure à l'achat** : sur devis ou prix fixe par modèle (P-16).
4. **Délai de restitution** de la caution (P-10). ✅ *(v1.18)* **Quelques heures après vérification** de la robe (réponse de la cliente) : compatible avec le délai de 24 h codé.
5. **Montants** pour chaque robe : 24 h, jour supplémentaire, tarifs photographe, caution, valeur de remplacement (en visant location + caution ≈ valeur, P-03).
6. Délai minimum exact pour une robe disponible : **7 ou 14 jours** (RM-12).
7. **Délai limite d'annulation** éventuel (RM-28). ✅ *(v1.18)* **72 heures après la réservation** (réponse de la cliente) ; portée exacte : Q-R2.
8. **Frais de livraison** à Bouaké (par quartier ou fixe). ✅ *(v1.18)* **500 à 1 000 FCFA selon le quartier** à Bouaké, **dès 1 500 FCFA** à Abidjan ; frais facturés **séparément**.
9. **Slogan** (P-14) et **histoire** pour la page À propos (A3).
10. **Contenus** : photos, liste des robes avec tailles, mesures, tissus, occasions et consignes d'entretien, croquis de Famich, conditions de location écrites, avis de clientes (H3 à H8).
11. Liens exacts des comptes **Instagram, TikTok, Facebook** (I1).
12. **Identité légale** de l'éditrice du site (nom, statut, RCCM éventuel) pour les mentions légales. *(v1.18)* Statut : **entreprise**, la responsable est **CEO** ; nom de l'entreprise, immatriculation et adresse restent à fournir (Q-R7).
13. Adresse **email** de secours pour les notifications (F6), si elle le souhaite.
14. Logo en **vectoriel** (SVG ou AI).
15. **Collection homme (V2)** : tenues événementielles à louer, pièces en crochet, ou les deux ? Décide des catégories de la collection homme. **Reporté à la préparation de la V2** (P-17).
16. Avant la V2, afficher ou non un bloc **« Collection homme, bientôt »** relié à la liste d'attente (D-03 limite l'ouverture aux robes).
17. ✅ *(28 nov.)* Essayage à la livraison, tenue prête, **après 100 % du paiement** (D-39).
18. ✅ Déplacement **gratuit** (D-39).
19. ✅ Pas de retrait : la robe est **livrée chez la cliente** (D-38).
20. Commande de création : ✅ avance de **50 %**, solde 50 % avant la livraison (D-40). ❓ **délai de confection** ; ❓ remise hors Bouaké (expédition).
21. ✅ Le compte TikTok `marlenecrochet0` est bien celui de la marque.
22. ❓ **Si la robe ne convient pas à l'essayage** (déjà livrée et payée à 100 %) : échange, remboursement partiel ou retenue ? ✅ *(v1.18)* **Autre robe proposée, ou nouvelle robe confectionnée** selon le modèle souhaité (RM-33).
23. ❓ **Le retour de la robe** : Leno'o vient-elle la récupérer chez la cliente, ou la cliente la rapporte-t-elle ? ✅ *(v1.18)* **À la charge de la cliente** (confirmé) ; l'**adresse de restitution** reste à définir (Q-R4).
24. ❓ *(v1.9)* **Frais de livraison dans le solde** : le back-office les ajoute à ce que la cliente doit avant l'essayage (donc au chiffre d'affaires, RM-60) une fois fixés. À valider : est-ce un revenu de Leno'o ou un simple remboursement de frais ? *(v1.18)* La cliente dit que les frais de livraison sont **facturés séparément** : à ajouter au solde en ligne distincte, hors loyer (Q-R12).
25. ❓ *(v1.9)* **Annulation après paiement du solde** : la règle RM-28 ne couvre que l'acompte et la caution ; le solde déjà payé est signalé et proposé à 0. ✅ *(v1.18)* **80 % remboursés, 20 % retenus** après paiement du solde (réponse de la cliente) ; cas intermédiaires : Q-R2.
26. ❓ *(v1.9)* **Photos de contrôle obligatoires** à la livraison (2 minimum par robe, RM-63) : confirmer que Leno'o accepte qu'elles bloquent la remise, ou les rendre facultatives. ✅ *(v1.18)* **Facultatives** (réponse de la cliente) : à assouplir dans le back-office (RM-29, RM-63).
27. ❓ *(v1.10)* **Période de l'export** : l'export retient les réservations **livrées** pendant la période, et le montant « Encaissé hors caution » additionne tout ce qui a été reçu pour elles. Le chiffre d'affaires du mois de « Aujourd'hui » compte, lui, l'argent **reçu** pendant le mois. À faire confirmer par Leno'o (et sa comptable s'il y en a une) : quelle des deux lectures veut-elle dans ses comptes ? Les deux peuvent différer quand une location est payée un autre mois que sa livraison. ✅ *(v1.18)* **Livraisons : date effective de livraison ; recettes : date effective de réception du paiement** (réponse de la cliente) : l'export est à adapter (plan, chantier R8).
28. ❓ *(v1.11)* **Ton des pages** : vouvoiement choisi (marque élégante, §21). À confirmer avec Leno'o, qui écrit peut-être « tu » à ses clientes sur WhatsApp.
29. ❓ *(v1.11)* **« Le déplacement est gratuit » (D-39) et frais de livraison (D-38, 500 à 1 000 FCFA selon le quartier, §20)** : les pages disent que l'essayage sur place est gratuit **et** que la livraison est facturée selon le quartier, confirmée par Leno'o. À faire confirmer : la livraison est-elle bien payante, ou comprise ? ✅ *(v1.18)* L'essayage reste **gratuit** et la livraison est **facturée séparément** (réponse de la cliente) : les pages doivent le dire clairement.
30. ❓ *(v1.11)* **Contenus encore attendus** pour finir l'étape 8 : photo du héros, slogan (P-14), histoire de Leno'o (A3), montants des formules photographe (P-11), prix des créations à acheter et délai de confection, texte définitif des conditions de location, liens exacts des réseaux, courriel public éventuel.

31. ❓ *(v1.18)* Questions ouvertes issues des retours du 11 déc. : **voir §26.3 (Q-R1 à Q-R12)**.

*Réglés le 27 nov. : perte ou robe irréparable (D-33), nettoyage (D-34), devenir des robes sur mesure (D-35), moment de la caution (D-32).*

### 14.2 Techniques ❓
1. Hébergement du teaser en décembre : Vercel Pro au nom de la cliente dès le teaser, ou hébergement provisoire sur le compte AKATech jusqu'au lancement.
2. Emails Resend : activés ou non selon la réponse au point 14.1-13.
3. Compatibilité de `btree_gist` avec PGlite pour les tests (§9.3).
4. Quotas gratuits Cloudinary suffisants pour les photos de contrôle (estimer : 5 robes × 6 photos × 2 contrôles par location).
5. **Règle d'adresses en V2** : par type de pièce avec un filtre Homme / Femme, ou par genre. Le §5 prévoit `/crochet`, `/accessoires` et `/homme` sans `/femme`. À trancher à l'ouverture de la V2 ; en V1, seule `/collection` existe (P-17).
6. **Cartes de la collection et de la landing** : l'état « Réservé » en noir et blanc (RM-51) est défini pour la fiche robe. Pour l'indication de disponibilité des cartes (§17.3), reste à décider si elle l'affiche aussi, et par rapport à quelle date de référence.
7. **Première migration et contrainte d'exclusion** *(v1.8)* : aucune migration n'existe encore (`npx prisma migrate dev --name init`, puis `prisma/sql/occupation_no_overlap.sql`). Le blocage simultané de deux demandes est testé avec une base simulée ; il reste à le vérifier sur une branche Neon (README, « Vérifier à la main »).
8. **Lien « conditions de location »** dans le récapitulatif *(v1.8)* : la page `/conditions-de-location` existe depuis la v1.11 (texte provisoire, RM-76) ; reste à ajouter le lien dans le récapitulatif du formulaire de réservation (composant non fourni ici). D'ici là, le récapitulatif affiche les règles en bref.
9. **Frais de livraison par quartier** *(v1.8)* : le récapitulatif affiche « à confirmer » (RM-03) ; Leno'o doit renseigner ses quartiers et leurs frais (500 à 1 000 FCFA, §21) ; **fait en v1.9** : Leno'o fixe les frais sur la fiche réservation (suggestions tirées des zones configurées dans `/admin/livraison`) ; tant qu'ils ne sont pas fixés, la remise de la robe reste bloquée (RM-63).
10. **Courriel de notification à Leno'o** à chaque demande *(v1.8, P-06 facultatif)* : non fait, la demande lui arrive par WhatsApp. À décider avec le point 14.1-13.
11. **Mise en ligne du teaser** *(v1.8)* : la réservation étant ouverte par défaut (RM-58), poser `NEXT_PUBLIC_RESERVATION_ENABLED=0` sur Vercel avant de publier le teaser de décembre.
12. **Vérifications sur PostgreSQL réel** *(v1.9)* : verrou de ligne (`SELECT … FOR UPDATE`) et exclusion sous deux gestes simultanés (confirmation d'une ligne sur mesure, blocage sur des dates en cours de réservation) ; création de l'exemplaire sur mesure ; suite du README, « Vérifier à la main ».
13. **Quotas Cloudinary** *(v1.9)* : les photos de contrôle sont nombreuses (2 à 6 par robe et par étape) ; les anciennes photos remplacées par un contrôle refait ne sont pas supprimées de Cloudinary (seules les adresses sont conservées).
14. **Numéros de paiement** *(v1.9)* : saisis dans `/admin/parametres/paiements` ; sans numéro, les messages WhatsApp n'en citent aucun. *(v1.10 : l'écran complet existe, voir RM-71.)*
15. **Tâche d'expiration à brancher** *(v1.10)* : ajouter `{ "path": "/api/cron/reservations", "schedule": "*/15 * * * *" }` aux `crons` du `vercel.json` existant (le fichier n'a pas été livré : il contient déjà les tâches de Meëra) et définir `CRON_SECRET` sur Vercel. Sans secret, la route répond 503 ; une fréquence de 15 minutes suppose l'offre Vercel Pro (CDC §0, cadre de la prestation).
16. **Excel sans `write-excel-file`** *(v1.10)* : le code d'export de Meëra (`orders-export-xlsx.ts`) n'était pas dans les fichiers reçus et la version installée de `write-excel-file` est inconnue ; le classeur est donc écrit par un module sans dépendance (`src/server/export/xlsx.ts`, archive ZIP et XML, `node:zlib`). Un seul fichier à remplacer si vous préférez la bibliothèque : le rendu ne dépend que du tableau neutre `ExportTable`.
17. **Garde propriétaire** *(v1.10)* : `src/server/services/rental-access.ts` ne refuse que le rôle `STAFF` explicite et suppose le code d'erreur `FORBIDDEN`. Si le dépôt a déjà `requireOwnerApi` et `requireOwnerPage` (les entrées « propriétaire seulement » de AdminNav en supposent), les utiliser à la place.
18. **Écran « Boutique » d'origine** *(v1.10)* : le plan disait l'écran Paramètres absent de Meëra, mais `admin-api.ts` appelle `PUT /api/v1/admin/settings` avec `StoreSettingsFormInput` : un écran `/admin/parametres` existe donc probablement encore. La v0.5 n'y touche pas (la sous-navigation vient d'un `layout.tsx` ajouté au dossier). À vérifier : ce qu'il édite, et s'il propose encore `waveNumber` et `depositAmount` de Meëra, que le §9.2 demande de retirer (remplacés par `paymentNumbers` et `downPaymentPercent`).
19. **Branchements du site public** *(v1.11)* : le menu (`src/lib/shop/menu.ts`), le pied de page (`Footer.tsx`) et le plan du site (`sitemap.ts`) n'étaient pas dans les fichiers reçus. Ils se branchent en deux lignes : `contentLinks()` pour les liens et `contentSitemapEntries(siteUrl, new Date())` pour le plan du site (`src/lib/seo/content-pages.ts`).
20. **Pages `/faq` et `/contact` de Meëra** *(v1.11)* : le tableau du §5 les marquait « repris de Meëra » ; si elles existent dans votre dépôt, les fichiers de la v0.6 les **remplacent**. `/contact` : si l'ancienne page affichait le formulaire (Resend, `NEXT_PUBLIC_CONTACT_FORM_ENABLED`), le rebrancher dans l'emplacement `form` de `ContactView` avant de publier.
21. **Hypothèses sur le site public** *(v1.11)* : les pages sont rangées dans le groupe de routes `(boutique)` (celui de l'ancienne page boutique, d'après le plan) ; `@/lib/shop/whatsapp` expose `whatsappLink(numéro, texte)` (déjà utilisé par `messages.ts`) ; le titre est posé en `absolute` pour ne pas doubler un éventuel modèle de titre ; l'en-tête fixe laisse 6 rem au-dessus du contenu (à ajuster à sa hauteur réelle) ; `metadataBase` est posé dans la disposition racine (sinon les adresses canoniques relatives seront à convertir en absolues).
22. **Reste de l'étape 8** *(v1.11)* : accueil complet (dix blocs, P-18) qui attend la photo du héros et les textes de la cliente ; fiche Google Business Profile et Search Console (P-15, à faire au lancement, par Leno'o ou avec elle) ; recette sur le téléphone de Leno'o ; mise en ligne. La liste détaillée est dans `docs/RECETTE-ET-LANCEMENT.md`.

---

## 15. Environnement et déploiement
- Comptes **au nom de la cliente** : Vercel, Neon, Cloudinary, registrar du domaine. AKATech y est invité comme membre ou administrateur.
- Variables reprises de Meëra : `DATABASE_URL`, `DIRECT_URL`, `CLOUDINARY_*`, `RESEND_API_KEY`, `EMAIL_FROM`, `CRON_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME`, `NEXT_PUBLIC_SITE_URL` (`https://crochetfantaisie.com`), `ANALYTICS_RETENTION_DAYS`.
- Nouvelles : `NEXT_PUBLIC_RESERVATION_ENABLED` (*v1.8 : **ouverte par défaut** ; seule la valeur `0` remet le teaser*, RM-58), `NEXT_PUBLIC_SALES_ENABLED` (ventes V2, désactivé ; quand il est désactivé, les entrées Commandes, Produits et Catégories du back-office sont masquées).
- *(v1.10)* `CRON_SECRET` devient **obligatoire** pour la tâche d'expiration (503 sans lui) ; entrée à ajouter au `vercel.json` : voir §14.2, point 15.
- ✅ Build Vercel avec application des migrations (`npm run build:vercel`), versions de dépendances figées, fichier `.env` **jamais** commité ni zippé.
- DNS du domaine pointé vers Vercel, HTTPS automatique, redirection `www` vers le domaine nu.

---

### 15.x Catalogue au déploiement *(v1.13)*
Plus de robes ni de réservations de démonstration. Les robes réelles sont décrites dans `prisma/seed-data/dresses.ts` ; leurs photos dans `public/robes/<slug>/`. `npm run build:vercel` enchaîne : génération Prisma → migrations → **seed** → construction. Le seed est idempotent et **ne modifie jamais** une robe déjà en base (les corrections se font dans `/admin/robes`). ⚠ Bloquant tant que la migration `init` n'existe pas (§14.2).

## 16. Journal des versions

| Version | Date | Changements |
|---|---|---|
| 1.0 | 26 nov. 2026 | Première version : décisions D-01 à D-31 tirées du questionnaire, propositions P-01 à P-15, règles métier, DA, données, ordre de réalisation |
| 1.1 | 27 nov. 2026 | Compléments de la cliente : D-32 (caution avant de prendre la tenue), D-33 (perte : location et caution imputées sur la valeur), D-34 (pressing, entretien retenu sur la caution), D-35 (sur mesure : stock si location, vente si achat). P-03, P-04 et P-09 tranchés ; P-01 retenu par défaut ; ajout de P-16, RM-46, RM-47 et de la retenue entretien |
| 1.2 | 27 nov. 2026 | Landing et collection : P-17 (audience, catégorie par type de pièce et mode ; un seul niveau visible en V1), P-18 (landing à 10 blocs, bouton « Découvrir la collection », aperçus renvoyant vers les pages dédiées) ; §5 complété (`/collection`, `/photographes`, `/sur-mesure`, `/faq`, `/contact`) ; §9.2 : `audience` et `kind` à trois valeurs ; §14 : contenu de la collection homme et règle d'adresses V2 laissés ouverts |
| 1.3 | 27 nov. 2026 | Calendrier interactif sur la fiche robe : RM-48 (sélection des dates dans le calendrier, formulaire prérempli), RM-49 (remise en disponibilité après 24 h : louée du 27 au 28, libre le 29), RM-50 (réservations planifiées sur une même robe, battement de fin vérifié), RM-51 (état « Réservé » : bandeau rouge et photo en noir et blanc) ; rouge d'état ajouté à la palette (§4.2) ; §6.2, §17.4 et §20 alignés ; §14.2 : état « Réservé » des cartes à décider |
| 1.4 | 27 nov. 2026 | Références d'interface : menu plein écran, header translucide, hero en photo avec filigrane « By Leno'o », slider « Les plus demandées » (4 s) et « Voir plus », barre d'onglets entre collections (V2), cookies en panneau du bas (§4.8, §17.1 à §17.3) ; maquettes mobiles ajoutées |
| 1.5 | 28 nov. 2026 | Logo reçu : vert du logo `#0C2014` (remplace l'émeraude `#073B2E`), contrastes recalculés (§4.2, §21.1), logo et favicon (§4.4), maquettes mises à jour avec le vrai logo |
| 1.6 | 28 nov. 2026 | Nouvelles décisions de la cliente : D-36 (essayage à domicile, pas de boutique, remplace D-15), D-37 (deux parcours séparés) ; RM-33 à RM-36 révisées ; RM-47 révisée, RM-52 (commande de création : avance, confection, vidéo, solde, livraison), RM-53, RM-54 ; P-16 remplacée ; §1.5 coordonnées ; §7.1 écran « Commandes de création » ; §17.2, §17.5 et §17.7 mis à jour ; §14.1 : 5 points à confirmer (17 à 21) |
| 1.7 | 28 nov. 2026 | Réponses de la cliente : D-38 (livraison chez la cliente, pas de retrait), D-39 (essayage à la livraison, après 100 % du paiement, déplacement gratuit), D-40 (création : avance de 50 %) ; D-15, D-16 et P-01 révisées ; RM-20, RM-23, RM-25, RM-27, RM-29, RM-33, RM-34, RM-36, RM-52 révisées ; `fulfillment` et `fittingFee` supprimés ; §17 et §14.1 mis à jour (points 17 à 21 résolus, 22 et 23 ajoutés) |
| 1.8 | 30 nov. 2026 | Étapes 3 et 5 livrées : écran admin « Robes » (RM-59), demande de réservation enregistrée avec blocage de la robe (devis serveur, création transactionnelle, idempotence, libération des demandes expirées, modal `#reserver`, page de confirmation, retour « Réservé »). Interrupteur de réservation **ouvert par défaut** (RM-58) ; menu et pied de page limités aux pages existantes. RM-16 révisée (référence à 8 caractères) ; RM-55 à RM-59 ajoutées ; §5, §6.2, §7.1, §8.3, §13, §14.2 (points 7 à 11), §15 mis à jour ; §25 (état d'avancement) et `docs/flows/` (dix schémas SVG) ajoutés. `ReservationItem.pricePerExtraDaySnapshot` devient facultatif (un tarif non renseigné n’est jamais inventé) |
| 1.9 | 5 déc. 2026 | **Étape 6 livrée** : back-office des réservations. Écran « Aujourd'hui » (blocs par urgence, chiffre d'affaires du mois hors caution), liste et fiche de réservation, planning mensuel et blocages manuels, paiements par lignes avec statuts calculés (RM-60, RM-61), caution et restitution sous 24 h (RM-62), remise bloquée tant que les conditions ne sont pas réunies (RM-63), décompte du retour proposé puis validé (RM-64), annulation calculée (RM-65), ligne sur mesure à la confirmation (RM-66), blocages (RM-67), contrat PDF figé (RM-68), commandes de création (RM-69), messages WhatsApp d'étape (RM-41), numéros de paiement. §3.5 (« Retirée » devient « Livrée »), §3.14 (RM-60 à RM-69), §7.1, §8.3, §9.2, §13, §14 (points 24 à 26 ; §14.2 points 12 à 14), §25 mis à jour ; schémas `docs/flows/` 01, 03, 06, 07 et 10 mis à jour. Nouveau type de paiement `EXTRA_CHARGE_PAID`, issue de contrôle « rendue sale », `depositRefundHours`, modèles `CreationOrder`, `CreationPayment`, `CreationStatusHistory` |
| 1.10 | 6 déc. 2026 | **Étape 7 livrée** : expiration automatique des demandes (RM-70), réglages de la location (RM-71), export Excel et PDF d'une période (RM-72), accès propriétaire et traces (RM-73). §3.15 ajouté ; §7.1, §8.3, §9.2, §13, §14 (point 27 ; §14.2 points 14 à 18), §15, §19.6, §25 mis à jour ; schéma `docs/flows/01-plan-du-site.svg` mis à jour. Aucun changement du schéma Prisma. Actions d'audit `settings.rental`, `export.reservations`, `hold.expire` |
| 1.11 | 6 déc. 2026 | **Étape 8, première partie** : six pages de contenu (Comment ça marche, FAQ, Conditions de location, Photographes, Sur mesure, Contact) alimentées par les réglages (RM-74), garde-fou « rien d'inventé » testé (RM-75), conditions provisoires signalées (RM-76), référencement local et données structurées (RM-77). §3.16 ajouté ; §5, §14 (points 28 à 30 ; §14.2 points 19 à 22, point 8 mis à jour), §16, §25 mis à jour ; `docs/RECETTE-ET-LANCEMENT.md` ajouté. Aucun changement du schéma Prisma ni de dépendance. Accueil complet, Google Business Profile, Search Console et recette restent à faire |
| 1.12 | 10 déc. 2026 | Lot I restructuré : accueil = hero → chiffres → scène vidéo « L'atelier » → aperçu À propos (13 blocs, P-18 à amender) ; À propos réécrite (texte cliente) ; pages `/aide`, `/livraison`, `/cgu`, `/cgv` ; questions Q-23 à Q-25 |
| 1.13 | 10 déc. 2026 | Structure d'accueil **validée** (hero → chiffres → scène vidéo plein écran → aperçu À propos), RM-78 (chiffres réels uniquement), mise en page éditoriale (§21.5), À propos en deux colonnes, livraison Bouaké + expédition Côte d'Ivoire, seed du catalogue réel sans démonstration, lot J (étapes en grille avec Lenis) ; Q-25 close, Q-26 à Q-28 |
| 1.14 | 10 déc. 2026 | **Lot J livré** : bloc « Étapes » de l'accueil (grille des huit étapes, résumé alimenté par les mêmes réglages, RM-79), mise en avant au défilement, défilement fluide Lenis (accueil seulement) ; dépendance `lenis` ; test du résumé |
| 1.15 | 10 déc. 2026 | **Étape 8, accueil complet** : 13 blocs (collection, étapes, moments, shooting, sur mesure, galerie conditionnelle, FAQ, contact), RM-80, héros avec accroche ; **menu** (Comment ça marche, Photographes, Sur mesure, Contact) et **plan du site** (pages de contenu) branchés ; pied de page complété ; périmètre livraison/expédition précisé (Q-26) ; détail des blocs 2 à 10 de la v1.11 **rétabli** (il avait été condensé par erreur en v1.13) |
| 1.16 | 10 déc. 2026 | CGU et CGV rédigées en brouillon ; `.gitignore` corrigé ; test du lot J corrigé (espaces insécables). **CGU et CGV retirées en v1.17** |
| 1.17 | 10 déc. 2026 | **Légal mis de côté** (la fondatrice n'a pas de régime légal) : CGU et CGV retirées, aucun lien dans le pied de page ; **lot G livré** : analytique de la location (§21.6, RM-81), scène vidéo mesurée, onglet Analytics adapté |
| 1.18 | 11 déc. 2026 | **Retours de la cliente intégrés** (§26) : numéro WhatsApp de la marque (§1.5, l'ancien numéro, indiqué personnel, n'est plus publié), livraison Abidjan par livreur partenaire (à cadrer), frais de livraison facturés séparément, annulation (72 h ; 80 % remboursés / 20 % retenus après solde), aucune tolérance de retard, photos de contrôle facultatives, essayage insatisfaisant (autre robe ou nouvelle robe), paiement reçu après expiration (« À rembourser »), dates de référence des chiffres, catalogue de 5 robes. Points §14.1 n° 2, 4, 7, 8, 22 à 27 et 29 réglés ; décisions D-42 à D-57 ; questions Q-R1 à Q-R12 |

---

## Annexe A — Réponses de la cliente (résumé)

| Thème | Réponse |
|---|---|
| Marque | Crochet Fantaisie by Leno'o ; slogan actuel « Donnez vie à vos modèles », à changer ; histoire : à fournir |
| Collections à l'ouverture | Robes événementielles seulement ; homme (vente et location) quelques mois après |
| Robes | 5 au lancement, date selon la confection ; taille standard, tailles précises sur réservation ; certaines ajustables |
| Tarifs | Prix fixe et selon la durée ; durée standard 24 h ; caution 30 000 à 50 000 FCFA selon la valeur |
| Photographes | À l'heure ou à la demi-journée, tarif spécial ; pack à définir |
| Accessoires, offres | Accessoires en vente ; offres premières clientes, fidélité, photographes partenaires |
| Réservation | Plusieurs robes possibles ; acompte 50 % ; tous moyens de paiement ; paiements confirmés par Leno'o |
| Caution | Payée en une fois, ~2 semaines avant (disponible) ou ~1 mois avant (confection) ; rendue après vérification |
| Délais | 1 à 2 semaines (disponible), 1 mois (confection) |
| Annulation | Disponible : caution + 25 % de l'avance ; confection : caution seule |
| Identité, contrat | Pièce d'identité et contrat à chaque location |
| Essayage | Chez Leno'o, sur rendez-vous ; gratuit avec acompte, 2 000 FCFA sinon *(remplacé le 28 nov. : D-36, D-39)* |
| Retrait, zone | Sur place ou livraison à Bouaké ; pas de location hors Bouaké *(retrait supprimé le 28 nov. : D-38)* |
| Retard, dégâts | 10 % par jour ; réparation au prix exact ; perte ou robe irréparable : valeur de la robe, location et caution imputées dessus (27 nov.) |
| Nettoyage | Au pressing par la cliente, robe rendue dans l'état de la location ; sinon entretien retenu sur la caution (27 nov.) ; 24 h minimum entre deux locations |
| Crochet | Prêt et sur commande (commandes prioritaires), délai selon modèle, sur devis ; Bouaké surtout, expéditions possibles |
| Back-office | Leno'o seule ; notifications WhatsApp ; export PDF et Excel |
| Visibilité | Pas de fiche Google ; recherche « location robe Bouaké » ; pas de référence ; statistiques oui |
| Documents | Logo HD disponible ; photos, liste, descriptions, croquis, conditions et avis pas encore disponibles |
| Contacts | Réseaux au nom « crochet fantaisie by Leno'O » ; WhatsApp : voir §1.5 (v1.18 : numéro de la **marque** ; l'ancien numéro, indiqué personnel le 11 déc., n'est plus publié) ; numéros de paiement non publics (RM-26) |
| Calendrier | Teaser en décembre 2026 ; site complet en 2027 ; domaine acheté |
| Compléments (27 nov.) | Caution payée en une fois avant de prendre la tenue ; robe sur mesure : rejoint le stock si confectionnée pour la location, vendue si la cliente veut l'acheter |

## Annexe B — Glossaire
- **Modèle** : une robe telle que présentée sur le site (photos, description, tarifs).
- **Exemplaire** : une pièce physique d'un modèle, dans une taille donnée. Le calendrier est tenu par exemplaire.
- **Occupation** : une plage de temps où un exemplaire n'est pas disponible (réservation ou blocage).
- **Battement** : temps minimum entre le retour d'une robe et sa location suivante (24 h).
- **Acompte** : 50 % du prix de location, versé pour confirmer la réservation. C'est un revenu.
- **Caution** : somme versée en garantie et rendue après contrôle. Ce n'est pas un revenu.
- **Retenue** : partie de la caution conservée pour dégâts, entretien ou retard, avec un motif.
- **Sur mesure** : robe confectionnée dans la taille de la cliente, au moins un mois à l'avance. Pour la location, elle rejoint ensuite le stock ; à l'achat, elle est vendue à la cliente.


---

# Complément — Architecture du site, parcours et références visuelles

> Ce complément rassemble l'organisation recommandée des pages, les fonctionnalités visibles côté cliente, les besoins du back-office et des références de sites. Il complète le cahier des charges v1.1 sans remplacer les règles métier déjà définies.
>
> **Priorité de lecture :** les décisions les plus récentes de la cliente priment sur les anciennes propositions encore visibles dans le document initial. Les éléments non confirmés sont signalés comme tels.

## 17. Architecture générale du site

### 17.1 Navigation principale

- **Accueil**
- **La collection**
- **Comment ça marche**
- **Photographes**
- **Sur mesure**
- **À propos**
- **Contact**

Dans l'en-tête, prévoir un accès clair à WhatsApp et un bouton d'action **« Découvrir la collection »** (P-18). Pas de bouton « Réserver une robe » sans robe choisie : la réservation part de la fiche robe.

Sur mobile, privilégier un menu simple, lisible et facile à utiliser avec une seule main.

**Menu et header (§4.8).** Header translucide fixe : menu (deux traits) à gauche, logo au centre. Le menu s'ouvre en panneau plein écran sur fond ivoire : croix de fermeture, mot MENU, liens en grand, bouton « Découvrir la collection », icônes des réseaux, coordonnées. Un « + » déroule un sous-menu seulement quand il y en a un (V2).

### 17.2 Page d'accueil — `/` *(v1.13 : structure validée le 10 déc. 2026, lot I)*

Objectif : faire comprendre l'univers de la marque, rassurer, raconter l'atelier, puis donner envie de découvrir les robes. Direction : **luxe et minimalisme** (§21.5).

**Ouverture narrative, dans cet ordre (validée ; la vidéo raconte la **création**, pas la location) :**

1. **Hero** : photographie éditoriale plein écran, filigrane « By Leno'o », nom, accroche « Chaque maille raconte une histoire. » (à valider), boutons « Découvrir la collection » et WhatsApp.
2. **Chiffres** (juste après le hero), au format éditorial §21.5 : titre « Chiffres » ; livraisons effectuées ; clientes accompagnées ; **Bouaké** (robes livrées chez vous, essayage sur place) ; **Côte d'Ivoire** (créations expédiées partout dans le pays).
   - **RM-78** *Aucun chiffre inventé.* Les deux nombres = valeur de départ fournie par Leno'o (activité avant le site, `STATS_CONFIG` dans `src/content/home.ts`) **+** ce que compte la base : réservations dont la robe a été **remise** (`pickedUpAt` renseigné), hors annulées et expirées ; clientes distinctes de ces réservations. Un nombre n'est affiché qu'à partir de **10** ; en dessous, seules les deux zones de service sont montrées. Aucune base disponible : zéro, jamais d'erreur.
3. **Scène vidéo « L'atelier » pilotée par le scroll, en plein écran** (§17.2-bis) : croquis → maille → création.
4. **Aperçu « Leno'o »** (titre éditorial, fond vert) : une phrase de marque et le lien « Lire son histoire » vers `/a-propos` (§17.8).

5. **Étapes de la location** *(lot J, livré en v1.14)* : titre éditorial « **Étapes** » (§21.5, fond ivoire, titre qui reste visible pendant le défilement) ; **grille des huit étapes** (Choisir, Demander, Confirmer, Payer, Recevoir et essayer, Profiter, Retourner, Clôturer) en deux colonnes à partir de 1 024 px, une seule sur téléphone ; lien « Voir le détail des règles » vers `/comment-ca-marche`.
   - **RM-79** *Une seule source de vérité.* Les phrases de la grille sont la **version courte** de `/comment-ca-marche` (`howItWorksGlance`, mêmes réglages : acompte, blocage, restitution de la caution) ; changer un réglage change les deux. Un test vérifie que les titres et les nombres restent identiques et que le garde-fou « rien d'inventé » (RM-75) lit aussi le résumé.
   - **Mise en avant au défilement** : l'étape qui croise le milieu de l'écran passe au premier plan, les autres restent à **70 %** (contraste ≥ 5,5:1). La numérotation est justifiée : les étapes forment une suite. Sans JavaScript ou avec « réduire les animations » : toutes au premier plan, rien ne bouge.
   - **Défilement fluide Lenis** (`SmoothScroll`) : **accueil seulement**, molette et souris seulement (le tactile natif est conservé), chargé à la demande, **désactivé** avec « réduire les animations », ignore les `<dialog>` (menu, cookies), détruit en quittant la page, jamais dans l'admin. Il fait défiler la vraie fenêtre : la scène vidéo collée reste compatible. **Dépendance ajoutée : `lenis`.**

**Suite de l'accueil, livrée à l'étape 8 (v1.15), dans cet ordre.** Chaque bloc suit la mise en page éditoriale (§21.5) : un titre d'**un mot**, huit lettres au plus (test `home-blocks.test.ts`). Fonds en alternance vert / ivoire.

6. **Robes** *(« Collection à découvrir »)* — curseur des robes, pleine largeur sous le titre. Photo, nom, référence, prix de location pour 24 h ; fiche de chaque robe ; lien « Voir toute la collection » vers `/collection`. En V1, aucune catégorie ni onglet Femme / Homme (P-17).
   - **RM-80** *Libellé honnête.* « **Les plus demandées** » n'apparaît que si Leno'o a marqué des robes « mises en avant » dans `/admin/robes` (c'est **son** choix) ; sinon les premières robes publiées sont montrées sous « La collection ». Sans robe publiée, ou réservation fermée : **le bloc disparaît**.
   - **Curseur** : avance **toutes les 4 secondes** ; pause au survol, au focus clavier et au toucher (reprise 8 s après le dernier geste) ; à l'arrêt hors écran ou onglet masqué ; **aucune avance automatique** avec « réduire les animations ». Défilable au doigt et au clavier (Précédente / Suivante). ⚠ Seule animation automatique de l'accueil avec la scène vidéo : voulue par le CDC (P-18).
7. **Étapes** (lot J) — voir ci-dessus.
8. **Moments** *(« Un modèle, votre événement »)* — mariage, anniversaire, gala, cérémonie, soirée, shooting, en grands caractères, sans lien (aucun filtre par occasion n'existe sur la collection).
9. **Shooting** *(espace photographes, aperçu)* — location à l'heure ou à la demi-journée ; textes repris de `/photographes` ; lien « Voir l'offre photographes ».
10. **Sur mesure** *(aperçu)* — faire confectionner un modèle à sa taille, pour le louer ou l'acheter ; lien vers `/sur-mesure`, où les deux parcours restent séparés (§17.7).
11. **Galerie** — **seulement avec de vraies photos** (`HOME_GALLERY` dans `src/content/home.ts`) : liste vide, **bloc retiré**, jamais d'image générique.
12. **FAQ** *(extrait de cinq questions)* — réservation, acompte, restitution de la caution, essayage, location hors de Bouaké ; éléments natifs `<details>` (sans JavaScript) ; mêmes réponses que `/faq`, réglages compris ; lien « Toutes les questions ».
13. **Contact** *(appel final)* — « Découvrir la collection » (réservation ouverte) et « Écrire à Leno'o sur WhatsApp ».
Pied de page : navigation, réseaux, WhatsApp, conditions de location, confidentialité, mentions légales (§17.1).

**Réservation fermée** (`NEXT_PUBLIC_RESERVATION_ENABLED=0`) : héros sans bouton vers la collection, chiffres, scène vidéo, aperçu À propos, appel final. Les blocs qui décrivent la réservation ne sont pas affichés.
**Héros** : accroche « Chaque maille raconte une histoire. » (P-14, à valider) sous le filigrane « By Leno'o » ; la photographie plein écran est toujours attendue (`TEASER.heroImage`), fond vert du logo en attendant.

**§17.2-bis Scène vidéo (lot I).**
- **Plein écran** sur ordinateur et téléphone : scène collée (`position: sticky`) de la hauteur de l'écran (`100svh`), vidéo en `object-fit: cover`. Sans JavaScript, avec « réduire les animations » ou si la vidéo échoue : image plein écran (portrait ou paysage selon l'écran), légendes en liste.
- **Fichiers** : `/video/robe-9x16.mp4` (360×640, téléphone) et `/video/robe-16x9.mp4` (640×360, ordinateur) ; 10 s, 24 i/s, muets, **image par image** (`-g 1`), ≈ 2 Mo chacun ; images de repli `robe-poster.jpg` et `robe-poster-16x9.jpg`. `media-src 'self'` suffit.
- **Légendes** (deux colonnes, §21.5) : **Croquis** (0) · **Maille** (0,36) · **Création** (0,70) ; hauteur de section 450 vh. Une légende à la fois, fondu de 0,5 s ; rien d'autre ne bouge (« un seul geste vedette », Motion Designer AKATech).
- ⚠ **Définition basse** : 360×640 agrandi à l'écran d'un téléphone est acceptable, mais 640×360 agrandi à un ordinateur de 1 920 px est **flou**. Demander à la source des exports 720×1280 et 1920×1080 ; le même encodage `-g 1` s'applique (poids à surveiller, < 10 Mo chacun).

### 17.3 Collection — `/collection`

Objectif : permettre de parcourir rapidement les robes disponibles.

Éléments :

- Grille de robes avec de grandes photos.
- Filtres simples, si le nombre de modèles le justifie :
  - occasion ;
  - taille ;
  - disponibilité ;
  - type de modèle.
- Carte de robe :
  - photo principale ;
  - nom du modèle ;
  - référence (ex. R001) ;
  - prix de location pour 24 h ;
  - caution ;
  - indication de disponibilité ;
  - bouton « Voir la robe ».

Au lancement, avec seulement cinq robes, éviter une interface de filtrage trop lourde. Une grille éditoriale bien organisée peut suffire.

**Navigation entre collections (V2).** Barre d'onglets flottante en bas de l'écran (Robes, Crochet, Accessoires) ; masquée en V1 tant qu'il n'y a qu'une collection (P-17).

**Catégories (P-17).** En V1, `/collection` ne montre qu'une catégorie : les robes événementielles (femme). Aucun onglet Femme / Homme ni filtre de catégorie n'est affiché. En V2, l'affichage prévu est *Femme* (Robes événementielles, Crochet, Accessoires) et *Homme* (vente et location, contenu à définir) ; chaque pièce garde son mode (location, vente ou devis), qui décide du bouton de la carte et de la fiche.

### 17.4 Fiche robe — `/robe/[slug]`

Objectif : présenter toutes les informations nécessaires avant une demande de réservation.

Contenu recommandé :

- Galerie de photos : vue générale, dos, détails, finitions et porté.
- Nom et référence du modèle.
- Description courte et occasions adaptées.
- Taille standard, mesures disponibles et caractère ajustable ou non.
- Consignes d'entretien.
- Prix de location pour 24 h.
- Tarif par tranche supplémentaire de 24 h.
- Montant de la caution.
- Valeur de remplacement, selon les règles de communication retenues par la cliente.
- **Calendrier interactif** (RM-48 à RM-51) : la cliente choisit ses dates directement ; libre / occupé uniquement, jamais l'identité d'une autre cliente.
- État **« Réservé »** : bandeau rouge et photo principale en noir et blanc quand les dates ne sont pas disponibles.
- Heures de livraison et de retour, dans le formulaire ouvert avec les dates choisies.
- Choix du type de location : événement ou photographe.
- Option de demande sur mesure lorsque cela s'applique.
- Bouton « Demander la réservation ».
- Bouton de contact WhatsApp.

Le formulaire doit enregistrer la demande côté serveur avant d'ouvrir WhatsApp avec le récapitulatif prérempli.

### 17.5 Comment ça marche — `/comment-ca-marche`

Présenter le parcours sous forme d'étapes illustrées :

1. **Choisir** : sélectionner une robe et consulter ses disponibilités.
2. **Demander** : renseigner les dates, l'occasion et les informations de contact.
3. **Confirmer** : Leno'o vérifie la demande et confirme les modalités.
4. **Payer** : l'acompte de 50 % confirme la réservation ; le solde et la caution se règlent **avant la livraison** (100 % reçus, D-39).
5. **Recevoir et essayer** : Leno'o livre la robe chez la cliente à Bouaké, vérifie la pièce d'identité, fait signer le contrat, puis la cliente **l'essaie sur place** (gratuit).
6. **Profiter** : porter la robe pendant la durée convenue.
7. **Retourner** : rendre la robe à la date prévue, avec contrôle de son état (❓ lieu du retour : §14.1-23).
8. **Clôturer** : restitution de la caution après vérification, sous réserve des éventuelles retenues justifiées.

La page doit expliquer clairement les règles de retard, de nettoyage, de dégâts, de perte, d'annulation et de caution. Les conditions contractuelles définitives doivent être validées par la cliente.

### 17.6 Photographes — `/photographes`

Page dédiée aux photographes et aux shootings.

Contenu :

- Présentation de l'offre spéciale.
- Location à l'heure ou à la demi-journée.
- Durée incluse dans chaque formule et tarif de l'heure supplémentaire, une fois les montants confirmés.
- Possibilité de demander plusieurs robes.
- Règles de retrait, de retour et de caution.
- Bouton de demande de réservation ou contact WhatsApp.

Ne pas afficher de tarifs inventés : les montants restent à renseigner par modèle ou formule.

### 17.7 Sur mesure — `/sur-mesure`

Sur l'accueil, la section « Création sur mesure » n'est qu'un aperçu qui renvoie ici.

Bien distinguer deux parcours :

**A. Confection sur mesure pour la location**
- La cliente choisit un modèle et transmet les informations nécessaires.
- Délai de confection prévu : environ un mois.
- La robe est créée pour la location.
- Après cette première location, l'exemplaire rejoint le stock et peut être proposé à d'autres clientes.

**B. Commande de création (achat)**
- Ce n'est pas une location : pas de calendrier, pas de caution (RM-52).
- Étapes : la cliente choisit sa création, verse une **avance** (la commande est validée à sa réception), Leno'o confectionne, envoie une **vidéo de la tenue terminée**, reçoit le **solde**, puis la tenue est **remise ou expédiée**.
- Pas de boutique physique et pas d'essayage libre chez Leno'o (D-36).
- Formulaire et suivi **distincts** de la location (RM-53).
- Prix : afficher le prix lorsque la grille tarifaire est fournie ; montant de l'avance ❓ (§14.1-20).

### 17.8 À propos — `/a-propos` *(v1.13 : mise en page éditoriale)*

Page en **deux colonnes** sur fond vert profond (§21.5). En-tête : grand titre « **Leno'o** » (h1), étiquette « (À propos de Crochet Fantaisie by Leno'o) », signature « Chaque maille raconte une histoire. ». Puis trois sections au titre d'**un mot** : **Passion** (2022, la fondatrice, la marque), **Vision**, **Matière** ; chacune avec une petite image tirée de la vidéo de l'atelier (Vision : robe finie ; Matière : mains qui crochètent, texte alternatif descriptif, sans nommer de personne) ; pour finir « **Robes** », la signature de marque et le lien vers la collection (ou « Être prévenue de l'ouverture » si la réservation est fermée).
Texte : celui de la cliente, relu pour la clarté, **aucun fait ajouté** (`src/content/about.ts`). **Famich** : ses croquis sont **internes** (décision du 10 déc.) ; ils ne sont **jamais cités** sur le site : Q-25 close.

### 17.9 Contact — `/contact`

Contenu :

- WhatsApp Business.
- Réseaux sociaux officiels.
- Formulaire de contact simple.
- Informations sur la zone de service.
- Précision : la location est proposée à Bouaké uniquement.

Ne pas publier l'adresse privée de Leno'o.

### 17.10 FAQ — `/faq`

Questions à couvrir :

- Comment réserver une robe ?
- La réservation est-elle confirmée automatiquement ?
- Quel est le montant de l'acompte ?
- Quand la caution doit-elle être payée ?
- Quand la caution est-elle restituée ?
- Peut-on louer plusieurs robes ?
- Peut-on faire confectionner une robe à sa taille ?
- Peut-on louer une robe en dehors de Bouaké ?
- Comment se passe l'essayage ?
- Qui prend en charge le pressing ?
- Que se passe-t-il en cas de retard ?
- Que se passe-t-il si la robe est endommagée ou perdue ?
- Comment annuler une réservation ?

Les réponses doivent reprendre les règles validées, sans compléter les points encore en attente.

### 17.11 Pages complémentaires

- `/aide` et `/livraison` ✅ *(v1.12, révisées v1.15)* — aide (liens) ; livraison : **robes livrées chez la cliente à Bouaké ; créations à acheter expédiées partout en Côte d'Ivoire** (RM-37 inchangée : la location reste à Bouaké). ❓ **Q-26** : confirmer cette lecture de « expéditions partout en Côte d'Ivoire » et fournir délais, frais et transporteur.
- `/cgu` et `/cgv` ⏸ *(mis de côté le 10 déc. 2026)* — **non construites** : la fondatrice n'a pas de régime légal à ce jour (§8 de `docs/CONFORMITE-LEGALE.md`). Pas de page, pas de lien dans le pied de page. Les constantes de route existent encore. À reprendre avec le Juriste AKATech une fois le statut choisi (JG1).
- `/conditions-de-location` — conditions de location validées par la cliente.
- `/politique-de-confidentialite` — données personnelles et droits des visiteurs.
- `/mentions-legales` — identité légale de l'éditrice et informations requises.
- `/confirmation/[reference]` — confirmation de demande, récapitulatif et ouverture de WhatsApp.
- Page teaser — présentation de la marque et inscription à la liste d'attente avant l'ouverture complète.

---

## 18. Parcours utilisateur

### 18.1 Parcours d'une cliente qui loue une robe

1. Arrive sur l'accueil.
2. Découvre la collection.
3. Ouvre une fiche robe.
4. Consulte les photos, les mesures, les tarifs et la caution.
5. Vérifie les dates libres.
6. Sélectionne les dates et le type de location.
7. Remplit ses coordonnées et les informations nécessaires.
8. Envoie sa demande.
9. La demande est enregistrée sur le site.
10. WhatsApp s'ouvre avec un message récapitulatif prérempli.
11. Leno'o échange avec la cliente et confirme les modalités.
12. La cliente règle l'acompte, puis les autres sommes selon l'échéancier.
13. L'identité est vérifiée en personne et le contrat est signé.
14. La robe est remise après réception de la caution.
15. Au retour, l'état de la robe est contrôlé.
16. La caution est restituée, ou une retenue motivée est enregistrée.

### 18.2 Parcours d'un photographe

1. Consulte la page Photographes.
2. Choisit une robe et les dates du shooting.
3. Sélectionne le tarif horaire ou demi-journée.
4. Envoie sa demande.
5. Leno'o confirme les disponibilités et les modalités.
6. Le retrait, le contrat, la caution et le retour suivent les règles de location.

### 18.3 Parcours d'une commande sur mesure

- **Pour louer :** choix du modèle, demande de confection, validation et acompte, confection, location, puis intégration de l'exemplaire au stock après le retour.
- **Pour acheter :** choix du modèle, affichage du prix fixe par modèle, prise de contact et commande. Aucun mécanisme de location ne doit être déclenché.

---

## 19. Back-office — organisation recommandée

Le back-office est réservé à Leno'o.

### 19.1 Tableau de bord « Aujourd'hui »

Afficher en priorité :

- nouvelles demandes ;
- demandes en attente de confirmation ;
- acomptes attendus ;
- soldes à recevoir ;
- cautions attendues ;
- retraits du jour ;
- retours du jour ;
- retours en retard ;
- contrôles de robes à effectuer ;
- cautions à restituer ;
- indicateurs d'activité et chiffre d'affaires de location.

Les cautions doivent rester séparées du chiffre d'affaires.

### 19.2 Calendrier

- Vue par jour, semaine et mois.
- Vue par robe et par exemplaire.
- Réservations et périodes de blocage.
- Motifs de blocage : entretien, retouche, confection ou usage personnel.
- Prévention des chevauchements au niveau de la base de données.

### 19.3 Gestion des robes

- Créer, modifier, publier, archiver un modèle.
- Gérer les photos.
- Définir les références.
- Gérer les exemplaires et les tailles.
- Ajouter les mesures et le caractère ajustable.
- Définir les prix et la caution.
- Définir la valeur de remplacement.
- Ajouter les consignes d'entretien.
- Suivre l'état de chaque exemplaire.

### 19.4 Gestion des réservations

- Liste avec recherche par référence ou téléphone.
- Filtres par statut, robe et dates.
- Fiche détaillée.
- Historique des changements de statut.
- Gestion des paiements.
- Gestion de la caution.
- Annulation et remboursement.
- Calcul des pénalités.
- Génération du contrat PDF.
- Messages WhatsApp préremplis.
- Photos de contrôle au départ et au retour.

### 19.5 Gestion des clientes

- Coordonnées et historique des réservations.
- Historique des paiements et cautions.
- Informations utiles à la location.
- Anonymisation des données lorsque nécessaire.
- Ne pas stocker de copie de pièce d'identité ni son numéro.

### 19.6 Exports et statistiques

- ✅ *(v1.10)* Export **PDF** des réservations d'une période (RM-72).
- ✅ *(v1.10)* Export **Excel** des réservations d'une période, avec une feuille de résumé (RM-72).
- Statistiques de visites et pages consultées, sous réserve du consentement.
- Indicateurs de réservations, locations et revenus, en séparant les cautions.

---

## 20. Règles métier à retenir pour l'interface

| Sujet | Règle à afficher ou appliquer |
|---|---|
| Zone de location | Bouaké uniquement. Pas de location hors de Bouaké. |
| Durée standard | 24 heures. |
| Remise en disponibilité | Au moins 24 h entre le retour et la remise en location : une robe louée du 27 au 28 redevient disponible le 29 (RM-49). |
| Acompte | 50 % du montant de location pour bloquer la date. |
| Caution | Entre 30 000 et 50 000 FCFA selon la robe ; payée en une fois avant la remise de la tenue. |
| Remise de la robe | Jamais avant réception de la caution, vérification d'identité et signature du contrat. |
| Paiements | Wave, Orange Money, MTN, Moov ou espèces ; confirmation manuelle par Leno'o. |
| Retard de retour | Dernière précision : 10 % par jour, calculés sur la caution. La tolérance éventuelle reste à confirmer. |
| Retour de caution | Dernière précision : au plus tard 24 h après le retour, après vérification de la robe. |
| Nettoyage | La cliente fait nettoyer la robe au pressing et la rend dans l'état où elle l'a reçue. Si Leno'o doit refaire l'entretien, les frais sont retenus sur la caution. |
| Dégâts réparables | Retenue correspondant au coût exact de réparation. |
| Perte ou robe irréparable | La cliente doit la valeur exacte de remplacement ; le prix de location et la caution déjà versés sont imputés sur cette valeur. Seule une différence éventuelle reste à payer. |
| Sur mesure pour location | L'exemplaire rejoint le stock après sa première location et son retour. |
| Sur mesure à l'achat | Prix fixe par modèle, selon la dernière précision de la cliente. |
| Livraison à Bouaké | 500 à 1 000 FCFA selon le quartier, selon la dernière précision de la cliente. |
| Expédition à Abidjan | À distinguer de la location : expédition envisagée pour les créations/produits vendus, selon les gares disponibles. Livraison finale possible si une représentante est trouvée. Ne pas présenter cela comme une location hors de Bouaké. |
| Retard de paiement du solde | La cliente a confirmé l'existence d'une pénalité, mais le taux, la base de calcul et le déclenchement exact restent à préciser. |

### 20.1 Points à ne pas inventer

Les éléments suivants ne doivent pas être présentés comme définitifs tant qu'ils ne sont pas validés :

- taux et mode de calcul de la pénalité en cas de retard de paiement du solde ;
- délai de tolérance en cas de retard de retour ;
- éventuel délai de grâce avant application de la pénalité de retour ;
- montants précis par robe et par formule photographe ;
- seuil exact de réservation minimum pour une robe disponible (7 ou 14 jours) ;
- date limite d'annulation ;
- grille tarifaire complète des accessoires et créations crochet ;
- slogan définitif et histoire de marque ;
- conditions contractuelles finales.

---

## 21. Direction artistique et expérience visuelle

### 21.1 Palette

| Couleur | Code | Usage |
|---|---|---|
| Vert du logo | `#0C2014` | Couleur principale, navigation, fonds forts. La proposition validée indiquait un vert émeraude `#073B2E` ; le vert mesuré sur le logo reçu le remplace (§4.2) |
| Or champagne | `#C5A15B` | Accents, détails, séparateurs, éléments premium |
| Ivoire | `#F8F5EF` | Fond principal, respiration visuelle |

### 21.2 Typographies

- **Cormorant Garamond** : titres éditoriaux, noms de collections et accroches.
- **Manrope** ou **DM Sans** : navigation, paragraphes, formulaires et informations pratiques.

### 21.3 Principes de design

- Univers élégant, raffiné et intemporel.
- Photographies grandes et de qualité, avec beaucoup d'espace.
- Hiérarchie visuelle claire.
- Peu de couleurs concurrentes.
- Boutons et formulaires simples.
- Animations discrètes, lentes et au service du contenu.
- Priorité à la lisibilité mobile.
- Éviter l'effet « marketplace générique » : le site doit d'abord raconter une marque et mettre les créations en valeur.

### 21.4 Pistes de mise en page

- Accueil éditorial avec une grande image forte.
- Collection organisée comme un catalogue de créateur.
- Fiches robes avec galerie généreuse et informations de réservation clairement structurées.
- Calendrier sobre, lisible et accessible.
- Transitions douces entre les sections.
- Micro-interactions sur les cartes, boutons et menus, sans ralentir le site.

---

### 21.5 Mise en page éditoriale « luxe minimal » *(v1.13, décision du 10 déc. 2026)*

Référence : maquette fournie par la cliente (fond sombre, grand titre à gauche, petit texte justifié à droite).
- **Deux colonnes, même sur téléphone** : petite marge à gauche (36 %) = **titre de section, un ou deux mots, très grand** (Cormorant Garamond Light, 300) ; grande marge à droite (64 %) = **petit texte** (Manrope, ≈ 13 à 15 px), interligne 1,7, **justifié à partir de 768 px** (aligné à gauche sur téléphone pour éviter les « rivières »).
- **Taille du titre liée à sa colonne** (unités de conteneur) : il ne déborde jamais. **Règle de rédaction : huit lettres au plus par ligne** (Passion, Vision, Matière, Chiffres, Robes, Leno'o).
- Fond **vert profond** (`#0C2014`, le « noir » de la marque) ou **ivoire** ; filets fins, or sur vert seulement (jamais en texte sur ivoire) ; pas de cartes, pas d'ombres, pas d'effet d'entrée sur chaque section. Un seul geste vedette par page : la scène vidéo à l'accueil.
- Composant : `EditorialSection` (`src/components/ui/`) ; feuille : `src/styles/editorial.css`. Corps de texte 13 px minimum, contraste ≥ 4,5:1 (vérifié par les jetons de la charte).

### 21.6 Mesure d'audience maison *(lot G, v1.17)*

Reprise de l'analytique de la boutique d'origine, **adaptée à la location**. **RM-81** : elle ne s'exécute **qu'après « Accepter »** (cookies par catégories), n'enregistre **aucune donnée personnelle** (ni texte saisi, ni date, ni montant, ni lien avec une réservation) et ne reconnaît que des **listes fermées** : le serveur refuse tout type d'événement ou identifiant de bouton absent de `src/lib/analytics/events.ts`.
- **Parcours de réservation** (visiteurs distincts par étape) : **fiche robe vue** (adresse `/robe/…`) → **dates choisies** (période complète, une fois par chargement de la fiche) → **demande envoyée** (la demande est enregistrée sur le serveur).
- **Boutons suivis** (18) : logo, menu, liens du menu, boutons du héros (collection, WhatsApp), cartes de robes, curseur (Précédente, Suivante), liens « Voir toute la collection », « Lire son histoire », « Voir le détail des règles », WhatsApp (pages d'information, appel final, pied de page, contact, après la demande), liens du pied de page, réseaux.
- **Scène vidéo « atelier »** : trois étapes, **départ, mi-parcours, fin**, une fois chacune par chargement de la page.
- **Côté boutique** (onglet Analytics) : demandes enregistrées sur la période et **part dont l'acompte est reçu**, lues **dans les réservations** et non dans les visites : l'acompte est confirmé par Leno'o, jamais par le navigateur du visiteur. Les anciennes étapes de panier de la boutique d'origine sont supprimées.
- **Tests** : `analytics-targets.test.ts` vérifie que chaque `data-track` posé est dans la liste, que chaque identifiant de la liste est posé, que chaque libellé existe, et que la fiche robe est mesurée sous `/robe/` (l'ancienne adresse `/produit/` ne comptait aucune vue).
- ⚠️ La politique de confidentialité et la page cookies décrivent encore l'analytique de la boutique d'origine : **à relire avec le légal**, mis de côté.

## 22. Sites de référence et inspirations

Ces sites servent de références d'expérience, de présentation et de direction artistique. Ils ne doivent pas être copiés à l'identique : l'objectif est d'en tirer des idées adaptées à une marque locale de location de robes à Bouaké.

### 22.1 Références spécialisées dans la location

| Site | Lien | Ce qu'il faut observer |
|---|---|---|
| HURR | https://www.hurrcollective.com/collections/dresses | Présentation des robes, catégories, filtres, prix et expérience de location. |
| By Rotation | https://byrotation.com/ | Navigation par occasions, catégories, tailles et découverte de pièces. |
| Nuuly | https://www.nuuly.com/ | Organisation des collections, catégories et présentation des vêtements. |
| Rent the Runway | https://www.renttherunway.com/ | Parcours de location, fiches produits et merchandising mode. |
| High Street Runway | https://highstreetrunway.com/ | Logique de disponibilité, réservation d'articles et gestion des locations. |
| My Wardrobe HQ | https://www.mywardrobehq.com/ | Référence historique de location de mode ; vérifier l'état actuel du service avant toute analyse fonctionnelle. |

**À retenir pour Crochet Fantaisie :**
- une fiche robe claire et visuelle ;
- la disponibilité visible avant la demande ;
- les informations de taille et de prix accessibles ;
- un parcours de réservation court ;
- une séparation nette entre location, sur mesure et vente.

### 22.2 Références de marques et direction artistique

| Site | Lien | Ce qu'il faut observer |
|---|---|---|
| Self-Portrait | https://www.self-portrait.com/ | Mise en scène des robes, catégories, photos et présentation éditoriale. |
| Hanifa | https://hanifa.co/ | Univers d'une marque africaine contemporaine, identité visuelle et valorisation des créations. |
| Christie Brown | https://christiebrownonline.com/ | Storytelling, héritage créatif, élégance et présentation d'une marque africaine. |
| Jacquemus | https://www.jacquemus.com/ | Direction artistique minimaliste, grandes images, rythme des pages et identité forte. |

**À retenir pour Crochet Fantaisie :**
- une identité reconnaissable dès le premier écran ;
- des photos qui donnent envie de porter la création ;
- une histoire de marque mise en avant sans surcharger la page ;
- une présentation cohérente des collections ;
- une esthétique premium, mais adaptée au contexte et aux moyens de production.

### 22.3 Comment utiliser les références

Pour chaque site, analyser :

1. Le premier écran : image, titre, navigation et appel à l'action.
2. La structure de l'accueil : ordre des sections et rythme visuel.
3. La grille de collection : format des cartes et informations affichées.
4. La fiche produit : galerie, tailles, prix, disponibilité et actions.
5. Le mobile : menu, images, formulaires et facilité de navigation.
6. Les animations : durée, discrétion et utilité.
7. Le footer : navigation secondaire, réseaux et informations pratiques.

Ne pas reprendre les modèles d'abonnement, les paiements ou les règles de location de ces plateformes sans les adapter au fonctionnement réel de Leno'o.

---

## 23. Recommandation de réalisation

### Priorité 1 — Fondations et identité

- Nettoyer et adapter la base Meëra Kinks.
- Installer la palette et les typographies.
- Créer le header, le footer et les composants visuels.
- Construire la page teaser.
- Préparer les pages légales et la liste d'attente.

### Priorité 2 — Catalogue public

- Modèles et exemplaires.
- Collection.
- Fiches robes.
- Photos Cloudinary.
- Mesures, tailles et consignes.
- Calendrier de disponibilité interactif, avec l'état « Réservé ».

### Priorité 3 — Réservation

- Calcul des montants côté serveur.
- Formulaire de demande.
- Protection contre les doubles réservations.
- Enregistrement avant ouverture de WhatsApp.
- Confirmation et récapitulatif.

### Priorité 4 — Back-office

- Tableau de bord.
- Calendrier et blocages.
- Réservations et clientes.
- Paiements et cautions.
- Contrôles photo.
- Contrats PDF.
- Exports PDF et Excel.

### Priorité 5 — Finition et lancement

- Pages Comment ça marche, Photographes, Sur mesure, À propos, FAQ et Contact.
- SEO local sur « location robe Bouaké ».
- Tests mobiles et parcours complet.
- Recette avec Leno'o.
- Mise en ligne.

### V2

- Vente des créations crochet et accessoires.
- Collection homme en vente et location.
- Catégories et audience (Femme / Homme) ouvertes par interrupteur ; règle d'adresses à trancher (§14.2-5).
- Commandes et panier pour les produits vendus.
- Gestion des expéditions et éventuelle livraison par représentante.
- Promotions et fidélité automatisées.

---

## 24. Dernières précisions cliente — addendum du 27 novembre 2026

Les précisions suivantes complètent le cahier des charges initial et doivent être prises en compte dans les écrans, calculs et textes du site :

| Sujet | Précision récente | Conséquence |
|---|---|---|
| Pénalité de retard de retour | 10 % par jour, calculés sur la caution | Mettre à jour la base de calcul de l'ancienne proposition P-02, qui mentionnait le prix de location. |
| Restitution de la caution | Au plus tard 24 h après le retour, après vérification | Remplacer l'ancien délai proposé de 48 h (P-10). |
| Sur mesure à l'achat | Prix fixe par modèle | Remplacer l'ancienne proposition « sur devis » de P-16. |
| Livraison à Bouaké | 500 à 1 000 FCFA selon le quartier | Afficher le montant exact selon la zone configurée ; ne pas afficher un tarif unique inventé. |
| Expédition à Abidjan | Expédition par les gares disponibles ; livraison finale possible si une représentante est trouvée | À prévoir pour les produits vendus/commandes crochet, sans étendre la zone de location des robes. |
| Retard de paiement du solde | Une pénalité existe | Le taux, la base de calcul et le moment de déclenchement restent à demander à la cliente. |

**Attention :** le cahier des charges initial contient encore quelques propositions antérieures. En cas de contradiction, appliquer les précisions récentes de ce tableau et corriger les règles métier, les paramètres, les tests et les textes d'interface avant la mise en production.

---

## 25. État d'avancement du code au 6 décembre 2026 (v0.6)

Les schémas des parcours sont dans `docs/flows/` (dix SVG, à ouvrir sur téléphone ; cinq mis à jour en v0.4, le plan du site (`01`) mis à jour en v0.5 (étape 7)).

| Étape | État | Détail |
|---|---|---|
| 0. Préparation du dépôt | ✅ | Dépôt repris de Meëra, nettoyé, renommé |
| 1. Habillage | ✅ | Charte, polices, en-tête, menu, pied de page, cookies |
| 2. Teaser | ✅ | Teaser, liste d'attente (+ page admin et export), pages légales provisoires, analytique |
| 3. Catalogue | ✅ | Modèles et exemplaires, fiche robe, **écran admin « Robes »** (RM-59), redirection des anciens liens, seed de robes de démonstration |
| 4. Disponibilités | ✅ | Moteur, occupations, contrainte d'exclusion (SQL), calendrier public, **planning du mois et blocages manuels** (v0.4, RM-67) |
| 5. Réservation publique | ✅ mode événement | Devis serveur, formulaire, création transactionnelle avec blocage, idempotence, WhatsApp, confirmation, retour « Réservé ». 🔶 Mode photographe, ouverture publique de la ligne sur mesure (le back-office la traite, RM-66), courriel facultatif |
| 6. Back-office des réservations | ✅ | « Aujourd'hui », liste et fiche, paiements par lignes et statuts calculés, caution, remise bloquée sans conditions, annulation et décompte du retour proposés puis validés, contrôle photo, contrat PDF figé, messages WhatsApp, planning et blocages, ligne sur mesure, commandes de création, numéros de paiement (RM-60 à RM-69) |
| 7. Paramètres, exports, tâche d'expiration | ✅ | Tâche planifiée `/api/cron/reservations` (RM-70), écran « Réglages de la location » (RM-71), export Excel et PDF d'une période (RM-72), accès propriétaire et journal (RM-73). À brancher chez vous : `vercel.json` et `CRON_SECRET` (§14.2, point 15) |
| 8. Contenus, SEO, recette, lancement | 🔶 commencée | ✅ Comment ça marche, FAQ, Conditions de location (provisoire), Photographes, Sur mesure, Contact ; référencement local et données structurées ; `docs/RECETTE-ET-LANCEMENT.md`. 🔶 Accueil complet (photo du héros et textes attendus), branchement du menu, du pied de page et du plan du site, fiche Google Business Profile, Search Console, recette sur téléphone, mise en ligne |

**Vérifié hors ligne (v0.5)** : 65 nouveaux tests (réglages et schéma, calculs de l'export, classeur Excel relu par `openpyxl`, PDF relu par `pdftotext`, services contre une base simulée, authentification de la tâche) exécutés sur un **banc d'essai minimal compatible Vitest** (le registre npm n'était pas joignable : ce n'est PAS le vrai Vitest) ; contrôle TypeScript **strict** des modules et services avec des déclarations de remplacement pour Prisma et le dépôt (les composants React n'ont pu être contrôlés que pour la syntaxe) ; 4 fichiers de test de la v0.4 relancés sans régression (66 tests ; 9 autres non exécutables ici faute de modules du dépôt). **Non vérifié** : `build`, `lint`, le typecheck du dépôt complet, le vrai Vitest, les types Prisma réels, PostgreSQL réel, la tâche sur Vercel, le rendu des deux écrans sur téléphone. Détail et commandes à lancer : `docs/ETAT-DU-PROJET.md`.

**Vérifié hors ligne (v0.6, étape 8)** : 71 nouveaux tests sur le même banc d'essai minimal compatible Vitest (pas le vrai Vitest) : contenus et règles (nombres suivant les réglages, garde-fou « rien d'inventé » contrôlé par mutation, cohérence avec le contrat), référencement (limites de longueur, une page = un fichier, plan du site, données structurées), rendu des six vues et des six pages appelées comme Next les appelle, service d'informations contre une base simulée ; TypeScript strict sur les modules et le service (déclarations de remplacement) ; pages rendues avec leur CSS en 390 px de large et regardées en image. **Non vérifié** : `build`, `lint`, typecheck des composants React (types React absents), rendu dans le vrai en-tête et le vrai pied de page, titres avec le vrai modèle de titre, Lighthouse, Search Console.

---

## 26. Retours de la cliente — 11 décembre 2026 *(v1.18)*

Source : « Synthèse des informations communiquées par la cliente » (11 déc. 2026). **Seules les informations effectivement communiquées sont reprises ; rien d'autre n'a été ajouté.** Le numéro WhatsApp personnel de la cliente, donné dans la même synthèse, n'est volontairement pas recopié dans ce dépôt.

### 26.1 Réponses et effets

| Sujet | Réponse de la cliente | Effet sur le cahier | Réf. |
|---|---|---|---|
| Statut | Entreprise ; la responsable est CEO | Identité légale à compléter (nom, immatriculation, adresse) pour les mentions légales (légal mis de côté en v1.17) | D-55, Q-R7 |
| WhatsApp | **Marque : +225 07 09 06 25 50** ; un nouveau téléphone sera acheté pour la marque | Numéro public à remplacer dans les réglages ; l'ancien (personnel) n'est plus publié (§1.5) | D-42 |
| Expérience | Plus d'une cinquantaine de clientes servies et de livraisons | Chiffres réels autorisés pour le bandeau de l'accueil (RM-78) **si la cliente valide l'affichage** | Q-R8 |
| Créations | À partir de **5 000 FCFA**, prix définitif variable selon le modèle ; délai moyen **24 heures** ; modèles personnalisés possibles | Pages Sur mesure et créations (§17.7, RM-52) ; le délai de 24 h ne concerne pas la robe à confectionner de RM-12 (30 jours) | D-56, Q-R10 |
| Livraison | À domicile, délai moyen 24 h ; **Bouaké 500 à 1 000 FCFA** selon le quartier ; **Abidjan dès 1 500 FCFA** selon le quartier ; **frais facturés séparément** | RM-36 ; frais en ligne distincte du solde (§14.1 n° 24) | D-43, D-44 |
| Abidjan | Un **livreur partenaire** récupère les commandes et livre les clientes | Périmètre (location, créations ou les deux) à confirmer avant de lever D-02 / RM-37 | Q-R1 |
| Catalogue | **5 robes** prévues au départ ; tous types d'événements ; toutes tailles, robes ajustables ; pressing ; noms, descriptions et caractéristiques à définir à leur réception | Seed et fiches (§3.13, §15.x) ; **les 3 modèles déjà transmis sont des réalisations personnelles, pas le catalogue de location** | D-54, Q-R5, Q-R6 |
| Durée | Location minimale **1 journée** | Cohérent avec la durée de 24 h (RM-49) | D-45 |
| Annulation | Délai de **72 heures après la réservation** ; après paiement intégral : **80 % remboursés, 20 % retenus** | RM-28 à compléter (§14.1 n° 7 et 25) | D-46, Q-R2 |
| Retard | **Aucune tolérance** ; des pénalités seront appliquées | P-02 : tolérance d'une heure abandonnée (déjà absente du code) | D-47, Q-R3 |
| Caution | Restituée **quelques heures après vérification** | P-10 ; compatible avec le délai de 24 h codé | D-48 |
| Retour | **À la charge de la cliente** ; adresse de restitution **à définir** | RM-55 inchangée ; adresse et horaires manquent | Q-R4 |
| Photos à la livraison | **Facultatives** | RM-29 / RM-63 : ne plus bloquer la remise | D-49 |
| Essayage insatisfaisant | Une autre robe est proposée, ou une nouvelle robe est confectionnée selon le modèle souhaité | RM-33 | D-50 |
| Délai de réservation | **Recommandé : au moins un mois à l'avance** | Conseil affiché ; RM-12 inchangé tant que non précisé | D-51, Q-R11 |
| Paiement reçu après expiration | **Opération enregistrée** + alerte **« À rembourser »** ; **pas de réactivation automatique** (fonctionnement validé par la cliente) | Remplace le simple « à vérifier » du lot B pour ce cas (plan, chantier R5) | D-52 |
| Dates de référence | Livraisons : **date effective de livraison** ; recettes : **date effective de réception du paiement** | Export et chiffres du tableau de bord (RM-60, RM-72) | D-53 |
| Témoignages | La cliente cherche des avis ; elle prévoit d'envoyer des **captures WhatsApp** et de publications de clientes | Section d'avis à prévoir ; captures = données de clientes (consentement, masquage) | D-57, Q-R9 |

### 26.2 Décisions enregistrées

- **D-42** Le numéro WhatsApp public est celui de la **marque** (+225 07 09 06 25 50).
- **D-43** Livraison à **Abidjan** par un **livreur partenaire**, dès 1 500 FCFA selon le quartier, délai moyen 24 h (périmètre : Q-R1).
- **D-44** Les **frais de livraison sont facturés séparément** du prix de location.
- **D-45** Durée minimale de location : **une journée**.
- **D-46** Annulation : **72 heures après la réservation** ; après paiement intégral : **80 % remboursés, 20 % retenus**.
- **D-47** **Aucune tolérance de retard** ; pénalités appliquées.
- **D-48** Caution restituée **quelques heures après vérification** de la robe.
- **D-49** **Photos de contrôle à la livraison facultatives.**
- **D-50** Essayage insatisfaisant : **autre robe** ou **nouvelle robe** selon le modèle souhaité.
- **D-51** Réservation **recommandée au moins un mois à l'avance** (conseil, pas un minimum).
- **D-52** Paiement reçu après expiration : **enregistré + alerte « À rembourser »**, **sans réactivation automatique**.
- **D-53** Date de référence : livraisons = **date effective de livraison** ; recettes = **date effective de réception du paiement**.
- **D-54** Catalogue initial : **5 robes** ; les 3 modèles transmis ne sont **pas** le catalogue de location.
- **D-55** Statut : **entreprise** ; responsable : **CEO**.
- **D-56** Créations : **dès 5 000 FCFA**, prix variable selon le modèle, délai moyen 24 h, personnalisation possible.
- **D-57** Témoignages : la cliente les rassemble (captures WhatsApp possibles).

### 26.3 Questions ouvertes ❓

- **Q-R1** **Abidjan** : la livraison concerne-t-elle la **location**, les **créations**, ou les deux ? Qui est le livreur partenaire, quel tarif exact, et qui le paie ? (D-02 / RM-37 restent « Bouaké uniquement » pour la location d'ici là.)
- **Q-R2** **Annulation** : les « 72 heures après la réservation » sont-elles une fenêtre d'annulation avec remboursement de l'acompte ? Quelle règle entre 72 h et le paiement du solde ? RM-28 (caution + 25 % de l'acompte) reste-t-elle valable ?
- **Q-R3** **Pénalités de retard** : le taux (10 % de la caution par jour, par tranche de 24 h commencée) est-il confirmé ?
- **Q-R4** **Adresse et horaires de restitution** de la robe.
- **Q-R5** **Les 5 robes** : noms, descriptions, tailles et mesures, tarifs, caution, photos.
- **Q-R6** Les **3 modèles** déjà transmis : affichés comme **réalisations** (portfolio) ou retirés du site ?
- **Q-R7** **Identité légale** : nom de l'entreprise, immatriculation (RCCM), adresse.
- **Q-R8** Afficher « **plus de 50 clientes** » sur l'accueil (RM-78) ?
- **Q-R9** **Témoignages** : accord des clientes pour publier leurs captures WhatsApp, masquage des noms et numéros.
- **Q-R10** **Délai de 24 h** : il concerne-t-il uniquement les créations simples (la robe à confectionner reste-t-elle à 30 jours, RM-12) ?
- **Q-R11** Faut-il **porter le délai minimum de réservation à un mois** (aujourd'hui 7 jours pour une robe disponible), ou le garder et afficher seulement le conseil ?
- **Q-R12** Les **frais de livraison** s'ajoutent-ils au solde à régler avant l'essayage (en ligne distincte, hors loyer et hors chiffre d'affaires de location) ?

