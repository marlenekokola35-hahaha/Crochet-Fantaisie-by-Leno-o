# Recette et lancement — Crochet Fantaisie

Cette liste se fait **sur le téléphone de Leno'o** (le sien, pas un émulateur), avec elle. Elle suit le cahier des charges v1.11. Tout ce qui est coché ici doit l'être sur une branche de test Neon, avant d'ouvrir le site au public. Rien de cette liste n'a été exécuté : elle reste à faire.

## 0. Avant de commencer
- [ ] Branche de test Neon, `npm run db:seed`, première migration `init` et `prisma/sql/occupation_no_overlap.sql` appliquées (README, « Premières commandes »).
- [ ] `npm run typecheck && npm test && npm run build` passent chez vous. Le vrai Vitest et les types Prisma n'ont jamais été utilisés par l'auteur de ces fichiers : c'est ici qu'ils le sont.
- [ ] Variables posées : celles de Meëra, plus `NEXT_PUBLIC_RESERVATION_ENABLED` et `CRON_SECRET`. `NEXT_PUBLIC_SITE_URL` est la vraie adresse (`https://crochetfantaisie.com`).
- [ ] Un compte propriétaire (`OWNER`) et un compte employée (`STAFF`) de test.
- [ ] Un téléphone Android et un iPhone si possible, en 4G puis en réseau lent.

## 1. Parcours d'une cliente (téléphone)
- [ ] La collection s'ouvre, la fiche d'une robe montre tailles, tarifs, caution, consignes d'entretien et calendrier.
- [ ] Un jour occupé n'est pas sélectionnable ; une plage libre l'est ; le récapitulatif montre acompte, caution, solde, frais de livraison « à confirmer ».
- [ ] La demande part ; la page de confirmation donne la référence `LOC-…` et le bouton WhatsApp ouvre WhatsApp avec le message prêt.
- [ ] Une deuxième demande sur les mêmes dates est refusée proprement (deux téléphones, au même moment).
- [ ] Sans acompte, la demande **expire** à l'échéance du blocage et les dates redeviennent libres (voir §5).

- [ ] **Contact (accueil, section en bas de page)** : le formulaire montre nom, WhatsApp ou e-mail, message, case de consentement. Envoi vide : quatre messages d'erreur d'un coup et le premier champ prend le curseur. Envoi correct : message de réussite, et le message arrive chez Leno'o (objet « Autre chose »).
- [ ] Le lien « Contact » du menu et de l'en-tête descend à cette section (`/#contact`) ; il n'ouvre aucune page à part.
- [ ] Menu du téléphone : le bouton à deux traits (à gauche) ouvre le panneau plein écran, devient une croix, le logo referme le menu et mène à l'accueil.
- [ ] Première visite de la session : le loader s'affiche une fois (pas avec « réduire les animations »), puis plus.

## 2. Parcours de Leno'o (téléphone)
- [ ] Connexion, « Aujourd'hui » : la demande apparaît dans « à traiter ».
- [ ] Fiche réservation : message WhatsApp prérempli, paiement de l'acompte saisi, statut « Confirmée » calculé.
- [ ] Frais de livraison fixés, contrat PDF émis (le texte reste provisoire tant que `RENTAL_TERMS_REVIEWED` est faux).
- [ ] Remise **bloquée** tant que solde, caution, pièce d'identité, photos et signature ne sont pas là ; débloquée ensuite.
- [ ] Retour : contrôle photo, retard chiffré (proposé, puis corrigé par Leno'o), retenues, caution rendue, réservation clôturée.
- [ ] Annulation : montants proposés (caution + part de l'acompte), corrigés, validés.
- [ ] Commande de création : avance, vidéo, solde, livraison.

## 3. Pages de contenu (téléphone, une par une)
Pour chacune : titre unique, rien ne déborde à droite, boutons faciles à toucher, retour en arrière correct.
- [ ] `/comment-ca-marche` : huit étapes, six règles. **Les nombres sont ceux de `/admin/parametres/location`** (changer l'acompte à 30 %, attendre dix minutes, recharger : la page dit 30 %).
- [ ] `/faq` : treize questions qui s'ouvrent et se ferment ; une adresse comme `/faq#acompte` ouvre la bonne.
- [ ] `/conditions-de-location` : bandeau « en cours de validation » visible ; Leno'o relit **chaque phrase** et corrige ce qui n'est pas vrai chez elle.
- [ ] `/photographes` : aucun tarif ; le bouton ouvre WhatsApp avec le message prêt.
- [ ] `/sur-mesure` : deux parcours séparés, deux boutons, deux messages WhatsApp différents.
- [ ] `/contact` : WhatsApp, réseaux renseignés seulement, zone de service ; **le formulaire de contact de Meëra est revenu** si on le veut (README et CDC §14.2 point 20).
- [ ] Le menu et le pied de page proposent ces pages (branchement à faire, CDC §14.2 point 19).
- [ ] `/mentions-legales`, `/politique-de-confidentialite`, `/cookies` : textes définitifs, avec l'identité légale de l'éditrice (§14.1-12).

## 4. Sécurité et confidentialité
- [ ] Hors connexion, `/admin` renvoie à la connexion ; une employée n'ouvre ni `/admin/parametres/location` ni `/admin/exports` (renvoyée), les routes répondent 403.
- [ ] Les **numéros de paiement ne figurent sur aucune page publique** (afficher le code source des six pages, chercher le numéro).
- [ ] Aucune copie ni numéro de pièce d'identité n'est stocké.
- [ ] Un export contient noms et téléphones : un fichier descend, une ligne `export.reservations` arrive au journal.

- [ ] Formulaire de contact : limites 5 messages par 10 minutes et par connexion, 3 par heure et par numéro ou e-mail (le message refusé propose WhatsApp) ; plafond global de 25 messages par jour, tous visiteurs confondus, au-delà duquel le formulaire renvoie vers WhatsApp (vérifier aussi le compteur Resend de `/admin/infrastructure`).
- [ ] Le champ caché `companyFax` ne se remplit jamais à la main (un envoi avec ce champ rempli affiche « Merci » mais n'envoie rien).

## 5. Tâches planifiées
- [ ] `vercel.json` : l'entrée `/api/cron/reservations` toutes les 15 minutes est ajoutée aux `crons` existants.
- [ ] `curl -i -H "Authorization: Bearer $CRON_SECRET" https://…/api/cron/reservations` donne 200 ; sans l'en-tête, 401.
- [ ] Une demande dont le blocage est échu passe en « Expirée » sans que personne n'ouvre la fiche.

## 6. Performance et accessibilité
- [ ] Lighthouse mobile sur l'accueil, la collection, une fiche, la FAQ : performance, accessibilité, bonnes pratiques et SEO notés ; viser 90 et plus en accessibilité et SEO.
- [ ] Texte agrandi à 150 % dans les réglages du téléphone : rien ne se chevauche.
- [ ] Navigation au clavier (ordinateur) : l'anneau de focus doré apparaît sur chaque lien et chaque question de la FAQ.
- [ ] Le téléchargement d'un export PDF et Excel fonctionne sur **iPhone (Safari)** et sur Android.

## 7. Mise en ligne
1. Comptes **au nom de la cliente** : Vercel (Pro), Neon, Cloudinary, registrar de `crochetfantaisie.com` ; AKATech y est invité.
2. Teaser d'abord si l'ouverture n'est pas prête : `NEXT_PUBLIC_RESERVATION_ENABLED=0`. Pour ouvrir la réservation : retirer la variable (ou la mettre à 1) puis redéployer.
3. Domaine : enregistrements DNS vers Vercel, certificat HTTPS actif, redirection de `www` vers le domaine principal (ou l'inverse), une seule adresse canonique.
4. `robots.txt` autorise l'indexation ; le plan du site contient les six pages de contenu (`contentSitemapEntries`) ; l'adresse du plan est déclarée.
5. Emails (Resend) : activés seulement si Leno'o donne une adresse (§14.1-13).
6. Sauvegarde : Neon garde l'historique ; noter comment restaurer (point de restauration) et qui peut le faire.
7. Retour arrière : le déploiement précédent reste disponible sur Vercel ; la migration `init` n'a pas de retour arrière, la prendre sur la base de production **une seule fois**.

## 8. Référencement local (à faire au lancement, par Leno'o ou avec elle)
- [ ] **Google Search Console** : ajouter la propriété du domaine `crochetfantaisie.com` (vérification par DNS), envoyer le plan du site, demander l'indexation de l'accueil, de la FAQ et de « Comment ça marche ».
- [ ] **Google Business Profile** (P-15) : fiche en **zone desservie**, **sans adresse publique** (Leno'o ne reçoit pas de public, D-36) ; zone : Bouaké ; catégorie principale choisie dans la liste proposée par Google pour la location de robes ou de tenues de soirée ; téléphone WhatsApp ; lien vers le site ; photos portées des robes ; description sans promesse que le site ne tient pas. Google demande une vérification (appel, SMS ou vidéo) : prévoir Leno'o au téléphone.
- [ ] Instagram, TikTok et Facebook : même nom, même lien vers le site ; liens saisis dans les réglages de la boutique (ils alimentent `/contact` et les données structurées).
- [ ] Contrôler le résultat des pages de contenu avec l'outil de test des résultats enrichis de Google (FAQ, fil d'Ariane, activité locale) après la mise en ligne.
- [ ] Suivi à J+7 et J+30 : pages indexées, requêtes « location robe Bouaké » dans Search Console, appels et messages WhatsApp reçus.

## 9. Ce que Leno'o doit encore fournir (CDC §14.1)
Photo du héros · slogan (P-14) · histoire de Leno'o (A3) · montants des formules photographe · prix des créations et délai de confection · montants de chaque robe (24 h, jour supplémentaire, caution, valeur de remplacement) · texte définitif des conditions · liens exacts des réseaux · identité légale de l'éditrice · délai minimum exact (7 ou 14 jours) · délai limite d'annulation éventuel · lieu du retour (récupération ou dépôt) · ce qui se passe si la robe ne convient pas à l'essayage · logo vectoriel.

## 10. Décisions à confirmer avant d'ouvrir
Tolérance de retard (P-02) · période de l'export (§14.1-27) · ton « vous » des pages (§14.1-28) · livraison payante ou comprise (§14.1-29) · photos de contrôle obligatoires (§14.1-26) · frais de livraison dans le solde (§14.1-24).
