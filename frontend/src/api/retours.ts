import { apiRequest } from './client';

export type Rituel = 'veillee' | 'revient';
export type ReponseAide = 'non' | 'un_peu' | 'oui';

export const envoyerRetour = (rituel: Rituel, reponse: ReponseAide) =>
  apiRequest('/retours', { method: 'POST', body: { rituel, reponse } });
