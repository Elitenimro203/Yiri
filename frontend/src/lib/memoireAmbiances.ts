// Yiri retient l'ambiance que tu choisis selon le bloc et le moment de la
// journée, puis te la propose en premier. Tout reste sur le téléphone : ça
// marche hors connexion et rien ne part au serveur.

export type Moment = 'matin' | 'apres-midi' | 'soir';
export interface Choix {
  bloc: string; // libellé du bloc, simplifié
  moment: Moment;
  ambiance: string; // nom de l'ambiance
  quand: number; // ms
}

export const MAX_CHOIX = 300;
/** Au-delà de 60 jours, un choix compte à moitié : tes envies changent. */
const DEMI_VIE_MS = 60 * 24 * 3600 * 1000;

export const simplifier = (s: string) =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

export function momentDe(heure: string | number): Moment {
  const h = typeof heure === 'number' ? heure : Number(heure.slice(0, 2));
  return h < 12 ? 'matin' : h < 18 ? 'apres-midi' : 'soir';
}

export function noter(liste: Choix[], c: Choix): Choix[] {
  const suite = [...liste, { ...c, bloc: simplifier(c.bloc) }];
  return suite.length > MAX_CHOIX ? suite.slice(suite.length - MAX_CHOIX) : suite;
}

/**
 * Le poids de chaque ambiance pour ce bloc à ce moment : un choix fait sur le
 * même bloc compte 3, un choix fait au même moment de la journée compte 1.
 */
export function scores(liste: Choix[], bloc: string, moment: Moment, maintenant: number): Map<string, number> {
  const cle = simplifier(bloc);
  const s = new Map<string, number>();
  for (const c of liste) {
    const age = Math.max(0, maintenant - c.quand);
    const fraicheur = Math.pow(0.5, age / DEMI_VIE_MS);
    const poids = (c.bloc === cle ? 3 : 0) + (c.moment === moment ? 1 : 0);
    if (poids) s.set(c.ambiance, (s.get(c.ambiance) ?? 0) + poids * fraicheur);
  }
  return s;
}

/** Les ambiances, la plus probable d'abord ; à égalité, ton ordre à toi. */
export function ordonner<T extends { nom: string }>(ambiances: T[], s: Map<string, number>): T[] {
  return ambiances
    .map((a, i) => ({ a, i, p: s.get(a.nom) ?? 0 }))
    .sort((x, y) => y.p - x.p || x.i - y.i)
    .map((x) => x.a);
}

/** L'ambiance à mettre en avant : un seul choix (poids 4 au plus) ne suffit pas pour la proposer. */
export function favorite(s: Map<string, number>): string | null {
  let meilleure: string | null = null;
  let max = 0;
  for (const [nom, p] of s) if (p > max) { max = p; meilleure = nom; }
  return max > 4 ? meilleure : null;
}

// --- Stockage sur le téléphone, par compte ---
const cle = (compte: number | null) => `yiri_choix_ambiances:${compte ?? 'anonyme'}`;

export function lireChoix(compte: number | null): Choix[] {
  try {
    const v = JSON.parse(localStorage.getItem(cle(compte)) ?? '[]');
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

export function retenirChoix(compte: number | null, c: Choix): void {
  try {
    localStorage.setItem(cle(compte), JSON.stringify(noter(lireChoix(compte), c)));
  } catch {
    /* téléphone plein : tant pis pour cette fois */
  }
}
