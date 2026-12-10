# Paiement en ligne de l'acompte (SasPay)

Plan de modification : lot B (B1). Repris de Meëra et adapté aux réservations. **Facultatif et réversible** : tant que les variables `SASPAY_*` ne sont pas renseignées, rien ne change (l'acompte se règle comme avant, avec les numéros que Leno'o donne sur WhatsApp).

## Ce que ça fait (et ne fait pas)

- La cliente peut payer **l'acompte** de sa réservation en ligne, depuis la page de confirmation (bouton « Payer … »). Le montant est celui du registre (acompte restant), **recalculé par le serveur** : le navigateur n'envoie que la référence.
- **La caution ne passe jamais en ligne** : elle se remet en main propre (décision de Leno'o du 7 déc. 2026). Le **solde** n'est pas non plus payable en ligne pour l'instant.
- **Les frais SasPay sont déduits** (`SASPAY_FEE_MODE=DEDUCTED`) : la cliente paie exactement le montant affiché ; les frais sont pris sur ce que reçoit Leno'o.
- Un paiement n'est **jamais** annoncé « reçu » sur la seule foi d'une redirection. Il est enregistré quand SasPay envoie un webhook **signé**, que le serveur **redemande le statut** (`SUCCESS`) à SasPay, que le montant et la devise (FCFA) correspondent à NOTRE tentative, et que le registre accepte la ligne. Alors : la ligne `DOWN_PAYMENT` (méthode « SasPay (en ligne) ») est écrite, et la **confirmation automatique** de la réservation se déclenche comme pour une saisie de Leno'o.
- Tout le reste part en **« à vérifier »** et n'est **pas** enregistré : montant ou devise différents, demande expirée ou annulée entre-temps, acompte déjà reçu, second paiement pour la même tentative (doublon). Leno'o le voit en bandeau sur la fiche de la réservation (« Paiement en ligne à vérifier… ») et peut rembourser depuis SasPay ou enregistrer à la main.
- Les dates d'une demande non confirmée ne sont bloquées que 48 h : au-delà, le paiement en ligne n'est plus proposé (les dates peuvent avoir été reprises).

## Les morceaux

| Où | Rôle |
|---|---|
| `src/lib/constants/saspay.ts` | Constantes (en-têtes, tolérance de signature, limites de débit). Aucun secret. |
| `src/server/integrations/saspay.ts` | Client SasPay : configuration, signature des webhooks, ouverture de session, vérification d'un paiement. |
| `src/lib/rental/online-payment.ts` | Règles pures : ce qu'on propose, montants, rattachement d'un événement à une tentative. |
| `src/server/services/reservation-online-payments.service.ts` | État, démarrage du paiement, traitement des événements. |
| `src/server/services/reservations-admin.service.ts` | `findReservationForPayment` et `recordOnlineDownPaymentTx` : mêmes verrou, vérifications et confirmation automatique que la saisie de Leno'o. |
| `src/app/api/v1/reservations/[reference]/pay/route.ts` | `GET` (état) et `POST` (ouvrir la session). Limites de débit par IP et par réservation. |
| `src/app/api/v1/webhooks/saspay/route.ts` | Réception des événements : configuration, corps borné, signature et âge, puis traitement idempotent. |
| `src/components/shop/PayOnline.tsx`, `src/content/paiement-en-ligne.ts` | Le bloc « Payer l'acompte en ligne » et ses textes. |
| `prisma/schema.prisma` | `RentalPaymentMethod.SASPAY`, `ReservationPayment.providerRef` unique, modèle `ReservationPaymentAttempt`. |

## Variables d'environnement

Toutes **facultatives** ; lues uniquement côté serveur, jamais renvoyées au navigateur ni journalisées.

| Variable | Rôle |
|---|---|
| `SASPAY_API_KEY` | Clé API serveur : `sk_test_…` (bac à sable) ou `sk_live_…` (production). |
| `SASPAY_WEBHOOK_SECRET` | Secret de signature, affiché **une seule fois** à la création du webhook. |
| `SASPAY_FEE_MODE` | `DEDUCTED` (décidé) ou `ADD_ON`. |
| `SASPAY_ENABLED` | `0` coupe le paiement en ligne sans retirer les clés. |
| `SASPAY_API_BASE` | Facultatif (par défaut `https://api.saspay.me/api/v1`). |

Sans la clé **et** le secret, le paiement en ligne reste inactif. **Ne jamais** coller une clé dans un zip, un dépôt ou une conversation.

## Mise en route (dans cet ordre)

1. **Compte marchand SasPay au nom de Leno'o.** Lui faire créer le compte ; récupérer une clé de **bac à sable** (`sk_test_…`).
2. **Webhook** : dans le tableau de bord SasPay (Développeur, Webhooks), créer un webhook vers `https://crochetfantaisie.com/api/v1/webhooks/saspay`, cocher `transaction.success` et `transaction.failed`, et **noter le secret** affiché une seule fois.
3. **Variables** : poser `SASPAY_API_KEY`, `SASPAY_WEBHOOK_SECRET` et `SASPAY_FEE_MODE=DEDUCTED` sur Vercel (environnement **Preview** d'abord), puis redéployer.
4. **Essai en bac à sable**, sur un aperçu (voir la liste ci-dessous).
5. Seulement ensuite, passer les clés `sk_live_…` en **Production** (après le passage de Vercel en **Pro** : un site qui encaisse pour une entreprise est un usage commercial, voir le plan, « Hébergement »).

## Essai en bac à sable : à faire AVANT d'ouvrir

Le format exact des données du webhook n'a pas pu être vérifié ici (même réserve que chez Meëra : le rattachement de l'événement à la tentative était **à calibrer au premier essai réel**). Le code cherche nos identifiants à plusieurs endroits plausibles et ne crédite **rien** sans montant correspondant, mais il faut le constater :

1. Envoyer un `webhook.test` depuis le tableau de bord : la route doit répondre 200.
2. Faire une réservation de test, cliquer « Payer », payer avec un moyen de test : la réservation doit passer **Confirmée** toute seule, la fiche admin montrer une ligne « SasPay (en ligne) », et la page de confirmation afficher « Acompte reçu en ligne ».
3. **Rejouer** le même webhook (tableau de bord) : rien ne doit être doublé.
4. Payer un autre montant que celui demandé (si le bac à sable le permet) : le paiement doit apparaître « à vérifier » sur la fiche, sans ligne enregistrée.
5. Laisser une demande expirer, puis payer : « à vérifier », sans ligne enregistrée.
6. Regarder les journaux Vercel : chercher `saspay.webhook.unmatched`. Si un paiement valable y apparaît, les journaux donnent les **noms des champs reçus** (jamais leurs valeurs) pour ajuster `extractHints`.

## Si un paiement est « à vérifier »

La fiche de la réservation affiche le motif et la **référence SasPay** de la transaction. Deux issues : **rembourser** depuis SasPay (doublon, demande expirée, mauvais montant), ou, si le paiement est valable, **l'enregistrer à la main** dans les paiements de la réservation (la saisie manuelle reste possible). Un e-mail d'alerte à Leno'o viendra avec le lot C (e-mails) ; d'ici là, seul le bandeau de la fiche et les journaux la préviennent.

## Limites connues

- Acompte seulement : pas de solde en ligne, pas de caution en ligne, pas encore d'achat d'articles en ligne (lot B2, V2).
- SasPay exige un e-mail client : à défaut de celui de la cliente (facultatif dans la demande), on transmet l'adresse de contact de la boutique (`contactEmail`, sinon `notificationEmail`).
- Pas de page « tous les paiements à vérifier » : seulement le bandeau sur chaque fiche.
- Sur Vercel Hobby : une seule tâche planifiée par jour ; le paiement en ligne, lui, n'en a pas besoin (le webhook arrive en temps réel).
