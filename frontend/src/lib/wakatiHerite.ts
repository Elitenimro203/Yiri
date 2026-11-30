// Une Saison est stockée dans la même table qu'un ancien programme Wakati
// (aucune colonne ne les distingue). Seul indice fiable : un vrai programme
// Wakati a un historique de bilans hebdomadaires. Sans cet historique, on ne
// parle jamais de Wakati — sinon toute personne ayant une Saison voyait
// « Rattacher à la semaine 1 du programme Wakati ».
export function aUnHistoriqueWakati(programme: unknown | null, bilansSemaine: readonly unknown[]): boolean {
  return programme !== null && bilansSemaine.length > 0;
}
