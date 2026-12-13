import { liveOccupations, type Occupation } from './availability';

// Disponibilité d'une robe MAINTENANT (v0.21) : sert aux cartes de la collection (« Réservé » en rouge, photo en noir et blanc) et à la fiche
// (date de remise en disponibilité + décompte). Fonctions pures. Les dates de la location suivent déjà le battement (RM-09) : `endsAt` d'une
// occupation = retour + battement, c'est-à-dire le premier instant où la robe peut être réservée de nouveau.

export interface DressAvailability {
  /** Vrai si TOUTES les tailles proposées sont occupées en ce moment. */
  reserved: boolean;
  /** Premier instant où une taille redevient libre (ISO), seulement si `reserved`. */
  availableAtIso: string | null;
}

export const AVAILABLE_NOW: DressAvailability = { reserved: false, availableAtIso: null };

/** Instant où UN exemplaire redevient libre ; null s'il est libre maintenant. Les occupations qui se touchent ou se chevauchent s'enchaînent. */
export function freeAtForSize(occupations: readonly Occupation[], now: Date): Date | null {
  const t = now.getTime();
  const live = liveOccupations(occupations, now)
    .filter((occupation) => occupation.endsAt.getTime() > t)
    .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
  const current = live.filter((occupation) => occupation.startsAt.getTime() <= t);
  if (current.length === 0) return null;
  let free = Math.max(...current.map((occupation) => occupation.endsAt.getTime()));
  let moved = true;
  while (moved) {
    moved = false;
    for (const occupation of live) {
      if (occupation.startsAt.getTime() <= free && occupation.endsAt.getTime() > free) {
        free = occupation.endsAt.getTime();
        moved = true;
      }
    }
  }
  return new Date(free);
}

/** Une robe est « réservée » quand chacune de ses tailles l'est ; la date affichée est la première remise en disponibilité. */
export function dressAvailability(sizes: ReadonlyArray<readonly Occupation[]>, now: Date): DressAvailability {
  if (sizes.length === 0) return AVAILABLE_NOW;
  const frees = sizes.map((occupations) => freeAtForSize(occupations, now));
  if (frees.some((free) => free === null)) return AVAILABLE_NOW;
  const earliest = Math.min(...frees.map((free) => (free as Date).getTime()));
  return { reserved: true, availableAtIso: new Date(earliest).toISOString() };
}

export interface Countdown {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  done: boolean;
}

/** Temps restant jusqu'à `target`, découpé en jours, heures, minutes, secondes. `done` : la date est passée. */
export function countdownTo(target: Date, now: Date): Countdown {
  const diff = Math.max(0, target.getTime() - now.getTime());
  const totalSeconds = Math.floor(diff / 1000);
  return {
    days: Math.floor(totalSeconds / 86_400),
    hours: Math.floor((totalSeconds % 86_400) / 3600),
    minutes: Math.floor((totalSeconds % 3600) / 60),
    seconds: totalSeconds % 60,
    done: diff === 0,
  };
}
