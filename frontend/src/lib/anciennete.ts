import { ecartEnJours } from './dates';

/** « Il y a 3 semaines », « Il y a 2 mois », « Il y a 1 an » — arrondi, jamais au jour près. */
export function ilYA(jour: string, aujourdhui: string): string {
  return `Il y a ${duree(ecartEnJours(jour, aujourdhui))}`;
}

/** « 3 semaines », « 2 mois », « 1 an ». */
export function duree(jours: number): string {
  if (jours < 14) return jours <= 1 ? '1 jour' : `${jours} jours`;
  if (jours < 60) return `${Math.round(jours / 7)} semaines`;
  if (jours < 365) return `${Math.round(jours / 30.4)} mois`;
  const ans = Math.floor(jours / 365);
  return ans === 1 ? '1 an' : `${ans} ans`;
}
