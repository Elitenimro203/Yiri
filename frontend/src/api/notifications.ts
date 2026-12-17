import { apiRequest } from './client';
import { programmerSurLeTelephone } from '../natif/alarmes';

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
  // Musique du bloc, facultative : un lien (playlist Boomplay, YouTube…).
  musique?: string | null;
  // Sonne comme un réveil (volume Alarme, insiste), à n'importe quelle heure.
  reveil?: boolean;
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
  musique?: string | null;
  reveil?: boolean;
}

// Chaque lecture des blocs met aussi à jour les signes programmés sur le
// téléphone (appli Android) ; chaque modification relit la liste pour ça.
export const listRappels = (): Promise<Rappel[]> =>
  apiRequest<Rappel[]>('/notifications').then((rappels) => {
    void programmerSurLeTelephone(rappels);
    return rappels;
  });

const puisReprogrammer = <T,>(p: Promise<T>): Promise<T> =>
  p.then((r) => {
    void listRappels().catch(() => {});
    return r;
  });

export const creerRappel = (payload: RappelCreate): Promise<Rappel> =>
  puisReprogrammer(apiRequest('/notifications', { method: 'POST', body: payload }));

export const modifierRappel = (id: number, payload: Partial<RappelCreate & { actif: boolean; notifier: boolean; reveil: boolean }>): Promise<Rappel> =>
  puisReprogrammer(apiRequest(`/notifications/${id}`, { method: 'PATCH', body: payload }));

export const supprimerRappel = (id: number): Promise<void> =>
  puisReprogrammer(apiRequest(`/notifications/${id}`, { method: 'DELETE' }));
