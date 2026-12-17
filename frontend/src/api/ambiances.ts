import { apiRequest } from './client';

// Ambiances musicales : choisies d'un geste pendant un bloc. Chacune ouvre
// une playlist (Boomplay, YouTube…) qui s'enchaîne seule.
export interface Ambiance {
  nom: string;
  lien: string;
  detail?: string;
}

export const listerAmbiances = (): Promise<Ambiance[]> =>
  apiRequest<{ ambiances: Ambiance[] }>('/ambiances').then((r) => r.ambiances);

export const enregistrerAmbiances = (ambiances: Ambiance[]): Promise<Ambiance[]> =>
  apiRequest<{ ambiances: Ambiance[] }>('/ambiances', { method: 'PUT', body: { ambiances } }).then((r) => r.ambiances ?? ambiances);
