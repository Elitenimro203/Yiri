import { apiRequest } from './client';
import type { Observation } from './observations';

export type Verdict = 'tient' | 'change' | 'incertain';

export interface ARevoir {
  observation: Observation;
  nom_construction: string | null;
  confirmee_depuis: string | null;
}

export interface Revisite {
  id_revisite: number;
  id_observation: number;
  verdict: Verdict;
  id_observation_nouvelle: number | null;
  date_creation: string;
}

export const getARevoir = (): Promise<ARevoir | null> => apiRequest('/revisites/a-revoir');

export const creerRevisite = (payload: { id_observation: number; verdict: Verdict; nouveau_contenu?: string }): Promise<Revisite> =>
  apiRequest('/revisites', { method: 'POST', body: payload });

export const listerRevisites = (): Promise<Revisite[]> => apiRequest('/revisites');
