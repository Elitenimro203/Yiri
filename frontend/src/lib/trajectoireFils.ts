import { ecartEnJours, formatJourLocal } from './dates';
import { couleurFil } from './fils';

// Trajectoire « fil à fil » : chaque Construction a sa voie verticale, les
// traces s'y posent, regroupées par semaine. Projection factuelle : pas de
// total, pas de score ; un vide est dit tel quel (« 2 semaines sans trace »).

export const MAX_VOIES = 3;
export const COULEUR_NEUTRE = 'var(--y-ink-muted)';

export interface Voie { voie: number; couleur: string } // voie 0 = hors Construction / autres

/** Les trois premières Constructions ouvertes ont chacune leur voie ; les autres partagent la voie 0. */
export function attribuerVoies(constructions: { id_construction: number; ordre_affichage: number; statut?: string | null }[]): Map<number, Voie> {
  const ouvertes = constructions
    .filter((c) => c.statut !== 'terminee' && c.statut !== 'abandonnee')
    .sort((a, b) => a.ordre_affichage - b.ordre_affichage)
    .slice(0, MAX_VOIES);
  return new Map(ouvertes.map((c, i) => [c.id_construction, { voie: i + 1, couleur: couleurFil(i) }]));
}

export function voieDe(voies: Map<number, Voie>, idConstruction: number | null | undefined): Voie {
  return (idConstruction != null && voies.get(idConstruction)) || { voie: 0, couleur: COULEUR_NEUTRE };
}

function versDate(jour: string): Date {
  const [a, m, j] = jour.split('-').map(Number);
  return new Date(a, m - 1, j);
}

/** Lundi de la semaine d'un jour calendaire. */
export function lundiDe(jour: string): string {
  const d = versDate(jour);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return formatJourLocal(d);
}

export function libelleSemaine(lundi: string, aujourdhui: string): string {
  const ecart = ecartEnJours(lundi, lundiDe(aujourdhui));
  if (ecart === 0) return 'Cette semaine';
  if (ecart === 7) return 'La semaine dernière';
  const d = versDate(lundi);
  const memeAnnee = d.getFullYear() === versDate(aujourdhui).getFullYear();
  return `Semaine du ${d.toLocaleDateString('fr-FR', memeAnnee ? { day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short', year: 'numeric' })}`;
}

/** Semaines vides entre deux semaines qui ont des traces (lundis, du plus récent au plus ancien). */
export function semainesVidesEntre(lundiRecent: string, lundiAncien: string): number {
  return Math.max(0, Math.round(ecartEnJours(lundiAncien, lundiRecent) / 7) - 1);
}

export function libelleVide(n: number): string {
  return n === 1 ? 'Une semaine sans trace' : `${n} semaines sans trace`;
}

/** Regroupe des éléments datés (déjà triés du plus récent au plus ancien) par semaine. */
export function grouperParSemaine<T>(elements: T[], jourDe: (e: T) => string): { lundi: string; elements: T[] }[] {
  const groupes: { lundi: string; elements: T[] }[] = [];
  for (const e of elements) {
    const lundi = lundiDe(jourDe(e));
    const dernier = groupes[groupes.length - 1];
    if (dernier && dernier.lundi === lundi) dernier.elements.push(e);
    else groupes.push({ lundi, elements: [e] });
  }
  return groupes;
}
