# Les parcours du site, dessinés

Dix schémas SVG (format portrait, faits pour être lus sur téléphone : touchez, puis pincez pour agrandir). Chaque case porte son état :
plein vert = **livré (v0.5)** ; pointillé = **à venir** ; rouge = **refus ou erreur**.

| Fichier | Ce qu'il montre |
|---|---|
| `01-plan-du-site.svg` | Toutes les pages publiques, le back-office et les routes API, avec ce qui existe et ce qui reste à faire |
| `02-interrupteurs.svg` | `NEXT_PUBLIC_RESERVATION_ENABLED` (teaser ou ouvert) et les autres interrupteurs |
| `03-parcours-cliente.svg` | De la collection à la caution rendue, en quatre phases |
| `04-demande-de-reservation.svg` | Le détail technique de la demande : navigateur, portes d'entrée du serveur, transaction unique |
| `05-blocage-et-expiration.svg` | Le blocage de 48 h, les trois façons de libérer une demande expirée, le calendrier |
| `06-statuts-reservation.svg` | Les statuts d'une réservation, de la caution et du paiement |
| `07-argent-caution.svg` | Acompte, solde, caution, annulation, retard et retenues, avec un exemple chiffré |
| `08-admin-robes.svg` | L'écran « Robes » du back-office et ses règles |
| `09-photographe-sur-mesure-creation.svg` | Les trois parcours prévus mais pas encore ouverts |
| `10-architecture.svg` | Où vit chaque règle, et ce qui garantit qu'une robe ne se loue jamais deux fois |

Les fichiers sont générés et vérifiés ; pour les modifier, éditez le texte des SVG ou redemandez-les à partir du cahier des charges.
