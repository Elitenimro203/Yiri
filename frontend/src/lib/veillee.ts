import { ecartEnJours, formatJourLocal } from './dates';
import { lundiDe } from './trajectoireFils';

// La veillée : relire sa semaine, pas à pas, le dimanche. Proposée le
// dimanche, et encore le lundi pour la semaine écoulée, tant qu'aucune
// réflexion n'a été écrite pour cette semaine. Jamais imposée, jamais
// rappelée en boucle : une carte sur Aujourd'hui, c'est tout.

/** Le lundi de la semaine à relire aujourd'hui, ou null s'il n'y a rien à proposer. */
export function semaineARelire(maintenant: Date): string | null {
  const jour = formatJourLocal(maintenant);
  const j = maintenant.getDay(); // 0 = dimanche
  if (j === 0) return lundiDe(jour);
  if (j === 1) {
    const hier = new Date(maintenant);
    hier.setDate(hier.getDate() - 1);
    return lundiDe(formatJourLocal(hier));
  }
  return null;
}

export function veilleeProposee(maintenant: Date, datesReflexions: string[]): boolean {
  const lundi = semaineARelire(maintenant);
  if (!lundi) return false;
  // Une réflexion écrite depuis le lundi de la semaine à relire suffit.
  return !datesReflexions.some((d) => ecartEnJours(lundi, d.slice(0, 10)) >= 0);
}

/** Les 7 jours (lundi → dimanche) de la semaine à relire. */
export function joursDeLaSemaine(lundi: string): string[] {
  const [a, m, d] = lundi.split('-').map(Number);
  return Array.from({ length: 7 }, (_, i) => formatJourLocal(new Date(a, m - 1, d + i)));
}

/**
 * Ce que tu as gardé pour la semaine, à la veillée (troisième question) :
 * tes propres mots, affichés sur Aujourd'hui pendant les sept jours qui
 * suivent. La plus récente gagne. Ce n'est pas une liste de tâches : rien ne
 * se coche, rien ne se compte.
 */
export function ceQueTuGardes(
  reflexions: { ajustement_semaine_suivante: string | null; date_creation: string }[],
  maintenant: Date,
): string | null {
  const aujourdhui = formatJourLocal(maintenant);
  const recentes = reflexions
    .filter((r) => r.ajustement_semaine_suivante?.trim())
    .filter((r) => {
      const ecart = ecartEnJours(r.date_creation.slice(0, 10), aujourdhui);
      return ecart >= 0 && ecart <= 7;
    })
    .sort((a, b) => b.date_creation.localeCompare(a.date_creation));
  return recentes[0]?.ajustement_semaine_suivante?.trim() ?? null;
}
