// Champ piège anti-robots des formulaires : un champ qu'un humain ne voit pas et qu'un robot remplit.
// PIÈGE À ÉVITER (cause de messages perdus, 18 déc. 2026) : le champ s'appelait `companyFax`. Les navigateurs remplissent automatiquement les champs dont
// le nom, l'identifiant ou le libellé ressemblent à « entreprise », « fax », « société »… même quand ils sont masqués hors de l'écran. Le serveur voyait alors
// le champ piège rempli, croyait à un robot et répondait « envoyé » sans rien garder : le visiteur voyait un succès, Leno'o ne recevait rien.
// Le champ porte maintenant un nom neutre, sans lien avec une donnée d'identité, et les gestionnaires de mots de passe sont priés de l'ignorer.
// Seul le DOM change : la clé `companyFax` du corps de la requête reste celle que lisent les routes.

/** Nom du champ dans le navigateur (ce que lit le remplissage automatique) : volontairement sans « company », « fax », « phone », « address »… */
export const TRAP_DOM_NAME = 'cf-extra-note';

/** Identifiant du champ piège dans le navigateur, à partir du préfixe d'identifiants du formulaire. */
export const trapDomId = (prefix: string): string => `${prefix}-extra-note`;

/** Attributs du champ piège : hors du parcours clavier, sans remplissage automatique, ignoré des gestionnaires de mots de passe. */
export const trapDomProps = {
  name: TRAP_DOM_NAME,
  type: 'text',
  tabIndex: -1,
  autoComplete: 'off',
  inputMode: 'none',
  'data-lpignore': 'true',
  'data-1p-ignore': 'true',
  'data-bwignore': 'true',
  'data-form-type': 'other',
} as const;
