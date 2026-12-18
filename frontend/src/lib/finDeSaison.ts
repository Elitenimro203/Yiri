import { avecPremier } from './premier';
import type { TrajectoryEvent } from '../api/trajectory';
import { couleurFil } from './fils';
import { ecartEnJours } from './dates';

// Fin de Saison, fil par fil. Rien n'est calculé comme une note : on
// montre où sont tombés les points, et ce que la personne a elle-même dit
// (observations confirmées, décisions). Les vides restent des vides.

export interface FilSaison { idConstruction: number; nom: string; couleur: string }

/** Les Constructions qui ont des traces pendant la Saison, dans l'ordre d'affichage, trois au plus. */
export function filsDeLaSaison(
  evenements: TrajectoryEvent[],
  ordre: Map<number, number>,
  max = 3,
): FilSaison[] {
  const vus = new Map<number, string>();
  for (const e of evenements) {
    if (e.construction && (e.type === 'action' || e.type === 'observation')) vus.set(e.construction.id_construction, e.construction.nom);
  }
  return [...vus.entries()]
    .sort((a, b) => (ordre.get(a[0]) ?? 999) - (ordre.get(b[0]) ?? 999) || a[0] - b[0])
    .slice(0, max)
    .map(([id, nom], i) => ({ idConstruction: id, nom, couleur: couleurFil(i) }));
}

/** Position (0 → 1) d'un jour entre le début et la fin de la Saison. */
export function position(jour: string, debut: string, fin: string): number {
  const total = Math.max(1, ecartEnJours(debut, fin));
  return Math.min(1, Math.max(0, ecartEnJours(debut, jour) / total));
}

export function nombreDeSemaines(debut: string, fin: string): number {
  return Math.max(1, Math.round((ecartEnJours(debut, fin) + 1) / 7));
}

const SUITE: Record<string, string> = {
  continuer: 'Tu continues', modifier: 'Tu ajustes', reduire: 'Tu réduis', suspendre: 'Tu laisses reposer',
  abandonner: 'Tu arrêtes', approfondir: 'Tu approfondis', ne_rien_changer: 'Rien à changer',
};

export interface Enseignement { phrase: string | null; confirmee: boolean; suite: string | null }

/**
 * Ce que la personne a dit d'une Construction pendant la Saison : sa phrase
 * confirmée (« Toujours vrai ») la plus récente, sinon sa dernière
 * observation ; et sa dernière décision. Les événements arrivent du plus
 * récent au plus ancien.
 */
export function enseignement(evenements: TrajectoryEvent[], idConstruction: number): Enseignement {
  const siens = evenements.filter((e) => e.construction?.id_construction === idConstruction);
  const confirmee = siens.find((e) => e.type === 'revisit' && e.title === 'Toujours vrai' && e.content);
  const observation = siens.find((e) => e.type === 'observation' && e.content);
  const decision = siens.find((e) => e.type === 'decision' && e.content);
  return {
    phrase: confirmee?.content ?? observation?.content ?? null,
    confirmee: !!confirmee,
    suite: decision?.content ? SUITE[decision.content] ?? null : null,
  };
}

const jourLong = (jour: string) =>
  avecPremier(new Date(`${jour.slice(0, 10)}T00:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }));

/** « Depuis le 16 décembre 2026 », ou « Du 16 décembre 2026 au 14 mars 2027 » quand une fin est posée. */
export function periodeSaison(debut: string, fin: string | null): string {
  return fin ? `Du ${jourLong(debut)} au ${jourLong(fin)}` : `Depuis le ${jourLong(debut)}`;
}
