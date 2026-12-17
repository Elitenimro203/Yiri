import { apiRequest } from './client';

// Ambiances musicales : choisies d'un geste pendant un bloc. Chacune range
// un ou plusieurs sons (playlists Boomplay, YouTube…) ; Yiri ouvre le
// suivant à chaque fois, pour ne pas toujours entendre le même.
export interface Son {
  lien: string;
  titre?: string;
}

export type Teinte = 'ambre' | 'braise' | 'nuit' | 'violet' | 'lagune' | 'sable';
export const TEINTES: Teinte[] = ['ambre', 'braise', 'nuit', 'violet', 'lagune', 'sable'];

export interface Ambiance {
  nom: string;
  lien: string; // premier son, pour les anciennes versions
  detail?: string;
  sons?: Son[];
  teinte?: Teinte | '';
}

/** Les sons d'une ambiance ; une ancienne ambiance n'a que son lien. */
export function sonsDe(a: Ambiance): Son[] {
  if (a.sons && a.sons.length) return a.sons;
  return a.lien.trim() ? [{ lien: a.lien.trim() }] : [];
}

/** La couleur d'humeur : celle choisie, sinon devinée d'après le nom. */
export function teinteDe(a: Ambiance, rang: number): Teinte {
  if (a.teinte) return a.teinte;
  const n = a.nom.toLowerCase();
  if (/gospel|louange|adoration|chorale/.test(n)) return 'ambre';
  if (/rap|drill|trap|afro|coup[eé]/.test(n)) return 'braise';
  if (/calme|piano|m[eé]lodie|instrument|lo-?fi|classique|kora/.test(n)) return 'nuit';
  if (/anime|manga|opening|ending|jeu/.test(n)) return 'violet';
  return TEINTES[rang % TEINTES.length];
}

/** Prête à envoyer : le premier son devient le lien de compatibilité. */
export function propre(a: Ambiance): Ambiance {
  const sons = (a.sons ?? []).map((s) => ({ lien: s.lien.trim(), titre: (s.titre ?? '').trim() })).filter((s) => s.lien);
  return { nom: a.nom.trim(), lien: sons[0]?.lien ?? a.lien.trim(), detail: (a.detail ?? '').trim(), sons, teinte: a.teinte ?? '' };
}

export const listerAmbiances = (): Promise<Ambiance[]> =>
  apiRequest<{ ambiances: Ambiance[] }>('/ambiances').then((r) => r.ambiances);

export const enregistrerAmbiances = (ambiances: Ambiance[]): Promise<Ambiance[]> =>
  apiRequest<{ ambiances: Ambiance[] }>('/ambiances', { method: 'PUT', body: { ambiances: ambiances.map(propre) } }).then((r) => r.ambiances ?? ambiances);
