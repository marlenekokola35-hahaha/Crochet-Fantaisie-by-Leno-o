// Communes de Bouaké et quartiers de chacune, proposés dans le formulaire de réservation (décision de Leno'o du 7 déc. 2026 :
// deux niveaux, commune puis quartier).
//
// LISTE À FOURNIR PAR LENO'O. Tant qu'elle est vide, les deux champs restent en saisie libre. Les suggestions n'empêchent
// jamais une autre saisie : le serveur ne contrôle que la longueur et la présence (jamais l'appartenance à la liste).
//
// Exemple de forme (à remplacer par la vraie liste) :
//   { commune: 'Nom de la commune', neighborhoods: ['Quartier 1', 'Quartier 2'] },

export interface DeliveryArea {
  commune: string;
  neighborhoods: readonly string[];
}

export const DELIVERY_AREAS: readonly DeliveryArea[] = [];
