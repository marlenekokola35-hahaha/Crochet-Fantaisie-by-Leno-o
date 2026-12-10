// Chiffres du bandeau de l'accueil. Module pur : aucun chiffre n'est inventé.
// Total affiché = valeur de départ fournie par Leno'o (activité avant le site, `null` si aucune) + ce que la base compte.
// Un nombre n'est affiché qu'à partir de `minToShow` : « 2 livraisons » ne rassure personne.

export interface StatsConfig {
  /** Livraisons faites avant le site, fournies par Leno'o (nombre exact), ou null. */
  baselineDeliveries: number | null;
  /** Clientes servies avant le site (nombre exact), ou null. */
  baselineCustomers: number | null;
  /** Seuil minimal d'affichage d'un nombre. */
  minToShow: number;
}

export interface StatsCounts {
  deliveries: number;
  customers: number;
}

export interface VisibleStats {
  deliveries: number | null;
  customers: number | null;
}

const safe = (n: number | null | undefined): number => (typeof n === 'number' && Number.isFinite(n) && n > 0 ? Math.floor(n) : 0);

export function visibleStats(counts: StatsCounts, config: StatsConfig): VisibleStats {
  const deliveries = safe(counts.deliveries) + safe(config.baselineDeliveries);
  const customers = safe(counts.customers) + safe(config.baselineCustomers);
  return {
    deliveries: deliveries >= config.minToShow ? deliveries : null,
    customers: customers >= config.minToShow ? customers : null,
  };
}
