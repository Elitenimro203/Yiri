import { apiRequest } from './client';

export interface Rappel {
  id_notification: number;
  libelle: string;
  heure: string; // "HH:MM:SS"
  heure_fin: string | null; // facultative : sans elle, le bloc dure jusqu'au suivant
  jours_actifs: string;
  actif: boolean;
  notifier: boolean;
  id_axe: number | null;
  // Période facultative (AAAA-MM-JJ, bornes incluses) : un bloc qui ne vaut que pour une phase.
  valable_du?: string | null;
  valable_au?: string | null;
}

export interface RappelCreate {
  libelle: string;
  heure: string;
  heure_fin?: string | null;
  jours_actifs: string;
  id_axe?: number | null;
  notifier?: boolean;
  valable_du?: string | null;
  valable_au?: string | null;
}

export const listRappels = (): Promise<Rappel[]> => apiRequest('/notifications');

export const creerRappel = (payload: RappelCreate): Promise<Rappel> =>
  apiRequest('/notifications', { method: 'POST', body: payload });

export const modifierRappel = (id: number, payload: Partial<RappelCreate & { actif: boolean; notifier: boolean }>): Promise<Rappel> =>
  apiRequest(`/notifications/${id}`, { method: 'PATCH', body: payload });

export const supprimerRappel = (id: number): Promise<void> =>
  apiRequest(`/notifications/${id}`, { method: 'DELETE' });
