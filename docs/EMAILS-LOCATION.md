# E-mails automatiques de la location (lot C)

WhatsApp reste le canal principal (P-06). Les e-mails s'ajoutent ; une réservation ne dépend jamais d'eux.

## Qui reçoit quoi, et quand

| E-mail | Destinataire | Déclencheur |
|---|---|---|
| Nouvelle demande | Leno'o (« E-mail qui reçoit les alertes » des paramètres) | demande envoyée par le site |
| Demande reçue | cliente | demande envoyée par le site |
| Réservation confirmée | cliente | acompte reçu (saisi ou en ligne) : passage automatique en « Confirmée » |
| Acompte reçu en ligne | Leno'o | paiement SasPay crédité (une saisie de Leno'o ne lui écrit pas) |
| Paiement à vérifier | Leno'o | paiement SasPay reçu mais non enregistré (montant, doublon, demande expirée…) |
| Rappel de livraison (avec le solde restant) | cliente | tâche quotidienne : livraison d'ici la fin de demain |
| Rappel du retour | cliente | tâche quotidienne : robe livrée, retour d'ici la fin de demain |
| Remerciement | cliente | passage en « Clôturée » |

« À la cliente » = seulement si sa fiche a une adresse e-mail (la plus récente qu'elle a donnée) et n'est pas anonymisée.

## Fonctionnement
- Chaque e-mail est une ligne `EmailNotification` créée dans la MÊME transaction que l'action ; clé anti-doublon `LOC-…:TYPE`.
- Envoi tout de suite après l'action (demande, action du back-office, webhook SasPay) ; ce qui échoue est repris par `/api/cron/daily`
  (6 h, un passage par jour sur Vercel Hobby), jusqu'à 6 tentatives. Un e-mail abandonné se relance depuis la fiche (« Renvoyer »).
- Le contenu est composé au moment de l'envoi, depuis l'état actuel de la réservation : un e-mail devenu sans objet (demande annulée,
  livraison passée) est abandonné avec sa raison, jamais envoyé à contretemps.
- Jamais de position GPS dans un e-mail ; la caution est « remise en main propre à la livraison, rendue après contrôle au retour ».

## À configurer (Vercel → Settings → Environment Variables)
- `RESEND_API_KEY` : clé Resend. Sans elle, rien ne part et rien ne bloque.
- `EMAIL_FROM` : expéditeur sur un domaine VÉRIFIÉ chez Resend, par ex. `Crochet Fantaisie <reservations@crochetfantaisie.com>`
  (ajouter chez le registrar les enregistrements DNS que Resend affiche : SPF, DKIM, et de préférence DMARC).
- `NEXT_PUBLIC_SITE_URL` : sans elle, les e-mails n'ont pas de liens (aucun lien fabriqué).
- Paramètres du back-office : « E-mail qui reçoit les alertes » (Leno'o) et « E-mail de contact » (adresse de réponse des e-mails clientes).

## Essai conseillé
Faire une demande avec une adresse à vous, saisir l'acompte, vérifier « Demande reçue » puis « Réservation confirmée », et l'état des envois
dans la section « E-mails automatiques » de la fiche.
