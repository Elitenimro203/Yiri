import type { Rappel } from '../api/notifications';

// « Ta journée » : le cadre que la personne s'est donné (ses rappels), lu
// pour aujourd'hui. Rien à cocher, rien de « raté » : on dit seulement ce
// qui est prévu maintenant et ensuite. Ce qui s'est réellement passé se
// note ailleurs, comme toujours.

export interface Bloc { id: number; heure: string; libelle: string; idConstruction: number | null; notifier: boolean }

const iso = (d: Date) => ((d.getDay() + 6) % 7) + 1; // 1 = lundi … 7 = dimanche
const hhmm = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

/** Les blocs actifs du jour, dans l'ordre des heures. */
export function blocsDuJour(rappels: Rappel[], date: Date): Bloc[] {
  const jour = iso(date);
  return rappels
    .filter((r) => r.actif && r.jours_actifs.split(',').map((j) => Number(j.trim())).includes(jour))
    .map((r) => ({ id: r.id_notification, heure: r.heure.slice(0, 5), libelle: r.libelle, idConstruction: r.id_axe, notifier: r.notifier !== false }))
    .sort((a, b) => a.heure.localeCompare(b.heure) || a.id - b.id);
}

/** Le bloc en cours (le dernier commencé) et le suivant. */
export function situer(blocs: Bloc[], date: Date): { courant: Bloc | null; suivant: Bloc | null } {
  const maintenant = hhmm(date);
  let courant: Bloc | null = null;
  for (const b of blocs) if (b.heure <= maintenant) courant = b;
  const suivant = blocs.find((b) => b.heure > maintenant) ?? null;
  return { courant, suivant };
}

/** Les blocs d'un jour de la semaine (1 = lundi … 7 = dimanche), y compris ceux en pause. */
export function blocsPourJour(rappels: Rappel[], jourIso: number): Rappel[] {
  return rappels
    .filter((r) => r.jours_actifs.split(',').map((j) => Number(j.trim())).includes(jourIso))
    .sort((a, b) => a.heure.localeCompare(b.heure) || a.id_notification - b.id_notification);
}

/** Heure de fin d'un bloc : le début du bloc actif suivant ce jour-là (null pour le dernier). */
export function finDe<T extends { heure: string; actif?: boolean }>(blocs: T[], index: number): string | null {
  const debut = blocs[index].heure.slice(0, 5);
  const suivant = blocs.slice(index + 1).find((b) => b.actif !== false && b.heure.slice(0, 5) > debut);
  return suivant ? suivant.heure.slice(0, 5) : null;
}

export const jourIsoDe = iso;
