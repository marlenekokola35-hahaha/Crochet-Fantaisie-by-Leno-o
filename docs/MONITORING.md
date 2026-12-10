# Surveillance des services : `/admin/infrastructure` (lot H)

Repris de Meëra Kinks (lot 4) et adapté à Crochet Fantaisie : **trois** services, **sans Vercel**, **sans saisie manuelle**, page réservée à la **propriétaire**.
Elle montre ce que consomme le site chez ses services gratuits, prévient par e-mail quand une limite approche et garde un historique de 30 jours.

| Service | Ce qui est mesuré | D'où vient le chiffre |
| --- | --- | --- |
| Neon | taille de la base ; heures de calcul et transfert du mois | la base elle-même (`pg_database_size`) ; l'API Neon si `NEON_API_KEY` et `NEON_PROJECT_ID` existent |
| Cloudinary | crédits du mois (avec stockage, bande passante, transformations) | API « usage » de Cloudinary (les trois clés déjà utilisées pour les photos) |
| Resend | e-mails envoyés aujourd'hui et ce mois-ci, e-mails abandonnés | **comptés dans notre base** (Resend n'a pas d'API de consommation) |

Chaque chiffre porte son étiquette de source (API, Base, Comptage) et sa date. Un service qui ne répond pas affiche « Erreur du fournisseur » avec la raison : les autres cartes restent affichées.

## Hébergement (Vercel) : un rappel, pas une mesure
Vercel n'est pas surveillé ici. En revanche l'offre **Hobby** est réservée à l'usage personnel et non commercial, quel que soit le trafic (plan maj 9, décision 9) : tant que `HOSTING_PLAN` vaut `'hobby'` dans `src/lib/constants/service-limits.ts`, la page affiche un rappel à lever **avant la première vraie réservation ou le premier vrai paiement**. Passer en Pro, puis mettre `'pro'` pour retirer le rappel.

## Niveaux et alertes
| Consommation | Niveau | Ce qui se passe |
| --- | --- | --- |
| 0 – 69 % | Normal | rien |
| 70 – 84 % | Attention | badge jaune + e-mail |
| 85 – 94 % | Avertissement | e-mail : préparer l'optimisation |
| 95 – 99 % | Critique | e-mail : intervention prioritaire |
| 100 % et plus | Limite atteinte | e-mail : plan d'action |

- Le niveau se calcule sur le pourcentage exact ; l'affichage arrondit vers le bas (69,9 % reste « Normal » et s'affiche 69 %).
- **Une alerte par niveau, par mesure et par mois** : clé `monitor:SERVICE:MESURE:NIVEAU:AAAA-MM`, unique en base (`ServiceAlert`). L'alerte et sa ligne d'e-mail naissent dans la même transaction.
- L'e-mail passe par la boîte d'envoi existante (type `MONITOR_ALERT`) : mêmes reprises, même limite de tentatives. Il part à l'adresse de notification des paramètres de la boutique ; **sans cette adresse, l'alerte reste visible dans la page** mais aucun e-mail n'est écrit. Il ne contient ni clé ni donnée de cliente.
- Les mesures sans limite propre (stockage et bande passante Cloudinary, e-mails abandonnés) n'ont ni anneau ni niveau.
- Une mesure de plus de 48 h est affichée « Mesure ancienne » et n'est plus qualifiée.

## Quand la collecte tourne
- **Chaque jour à 06:00 UTC** : `/api/cron/daily` (seule tâche planifiée, Vercel Hobby n'en autorise qu'une par jour) enchaîne (1) l'expiration des demandes de réservation non payées, (2) la **collecte** de surveillance, (3) l'envoi des e-mails en attente, (4) la rétention des données (dont la purge des relevés de plus de 30 jours). La collecte passe **avant** les e-mails : une alerte créée le matin part dans le même passage. Une étape en échec n'empêche jamais les suivantes.
- **À la demande** : le bouton « Actualiser » de la page (propriétaire seulement, limité à une fois toutes les 60 s) lance la collecte tout de suite et tente d'envoyer les alertes créées.
- Les routes `/api/cron/reservations`, `/api/cron/send-emails` et `/api/cron/retention` restent disponibles pour relancer UNE étape à la main (même secret `CRON_SECRET`).

## Variables d'environnement (facultatives, côté serveur seulement)
`NEON_API_KEY`, `NEON_PROJECT_ID` : sans elles, la carte Neon ne montre que la taille de la base. Cloudinary réutilise `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` et `CLOUDINARY_API_SECRET`. Elles ne sont jamais renvoyées au navigateur ni écrites dans les journaux.

## Lecture de la page
1. **Bandeau d'état** : la liste des alertes ; ou « Tout va bien » quand il n'y en a aucune **et** qu'au moins une mesure récente existe (jamais de rassurance sans mesure).
2. **Consommation actuelle** : un anneau par mesure qui a une limite (base, calcul et transfert Neon, crédits Cloudinary, e-mails du jour et du mois Resend).
3. **Santé du site** : trois pastilles (base, dernière collecte, tâche quotidienne) ; le texte de l'état reste écrit pour les lecteurs d'écran.
4. **Une carte par service** : valeur, limite, pourcentage, niveau, source, date, et des répartitions en anneau quand elles ont un sens.
5. **Historique** de 30 jours.

Accessibilité : chaque anneau est un `role="meter"` (valeur et texte), chaque répartition un `role="img"` avec sa phrase.

## Limites connues
- Les limites des offres gratuites (`src/lib/constants/service-limits.ts`) ont été relues par Meëra le **2026-12-01** : à relire sur les pages des fournisseurs avant la mise en ligne, elles changent.
- **Ni l'API Neon ni l'API Cloudinary n'ont été appelées pour de vrai** pendant ce portage (pas de réseau, pas de clés) : seuls les tests avec réponses simulées ont tourné. À vérifier avec les vraies clés, en cliquant « Actualiser ».
- Les messages du formulaire de contact partent directement chez Resend, sans ligne en base : ils ne sont pas comptés dans « e-mails envoyés ».
- Quand la newsletter existera (lot F), ses envois s'ajouteront au même compteur d'e-mails.

## Où est le code
`src/lib/constants/service-limits.ts` · `src/lib/monitoring/{metrics,levels,format,donut}.ts` · `src/server/services/monitoring.service.ts` et `monitoring/{neon,cloudinary,resend,http,types,index}.ts` · `src/server/services/daily-job.service.ts` · `src/app/api/cron/daily/route.ts` · `src/app/api/v1/admin/monitoring/refresh/route.ts` · `src/app/admin/(protege)/infrastructure/page.tsx` · `src/components/admin/infrastructure/*` · tables `ServiceUsageSnapshot` et `ServiceAlert`, type d'e-mail `MONITOR_ALERT` dans `prisma/schema.prisma`.
