// Comment Yiri dessine une ambiance : en onde (le choix de Peniel, 18 déc.),
// en disque, en lumière ou en tissage.
// Le choix reste sur le téléphone. « ?forme=… » dans l'adresse permet de
// comparer les formes (maquettes) et retient celle qu'on regarde.

export type Forme = 'disque' | 'lumiere' | 'tissage' | 'onde';
export const FORMES: Forme[] = ['disque', 'lumiere', 'tissage', 'onde'];
const CLE = 'yiri.forme.ambiance';

function estForme(v: unknown): v is Forme {
  return typeof v === 'string' && (FORMES as string[]).includes(v);
}

export function lireForme(recherche?: string): Forme {
  try {
    const demandee = new URLSearchParams(recherche ?? '').get('forme');
    if (estForme(demandee)) {
      localStorage.setItem(CLE, demandee);
      return demandee;
    }
    const gardee = localStorage.getItem(CLE);
    if (estForme(gardee)) return gardee;
  } catch {
    /* stockage indisponible : forme par défaut */
  }
  return 'onde';
}

/** Un nombre stable tiré du nom, pour que chaque ambiance garde son motif. */
export function graine(nom: string): number {
  let h = 2166136261;
  for (let i = 0; i < nom.length; i += 1) {
    h ^= nom.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Les barres d'une onde : sept hauteurs (en %) propres à chaque ambiance, plus douces au bord. */
export function hauteursOnde(nom: string, n = 7): number[] {
  let g = graine(nom) || 1;
  const out: number[] = [];
  for (let i = 0; i < n; i += 1) {
    g = (Math.imul(g, 1103515245) + 12345) >>> 0;
    const centre = 1 - Math.abs(i - (n - 1) / 2) / ((n - 1) / 2 + 1);
    out.push(Math.round(22 + (g % 1000) / 1000 * 40 * (0.5 + centre) + centre * 18));
  }
  return out;
}

export function motifTissage(nom: string): number {
  return graine(nom) % 4;
}
