import { apiRequest, getToken, setToken } from './client';

export interface Utilisateur {
  id_utilisateur: number;
  email: string;
  nom: string;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
}

export function login(email: string, motDePasse: string): Promise<TokenResponse> {
  // /auth/login attend le standard OAuth2PasswordRequestForm : champ "username"
  // (pas "email") — c'est une contrainte du backend, pas un choix du frontend.
  return apiRequest<TokenResponse>('/auth/login', {
    method: 'POST',
    asForm: true,
    body: { username: email, password: motDePasse },
  });
}

export function register(email: string, motDePasse: string, nom: string): Promise<Utilisateur> {
  return apiRequest<Utilisateur>('/auth/register', {
    method: 'POST',
    body: { email, mot_de_passe: motDePasse, nom },
  });
}

/** Échange le jeton d'identité Google contre un jeton de session Yiri. */
export function loginGoogle(credential: string): Promise<TokenResponse> {
  return apiRequest<TokenResponse>('/auth/google', { method: 'POST', body: { credential } });
}

export function getMe(): Promise<Utilisateur> {
  return apiRequest<Utilisateur>('/auth/me');
}

/** Secondes restantes avant l'expiration du jeton (null si illisible). */
export function secondesRestantes(jeton: string, maintenant = Date.now()): number | null {
  try {
    const charge = jeton.split('.')[1];
    const json = JSON.parse(atob(charge.replace(/-/g, '+').replace(/_/g, '/')));
    return typeof json.exp === 'number' ? json.exp - Math.floor(maintenant / 1000) : null;
  } catch {
    return null;
  }
}

const RENOUVELER_SOUS_S = 20 * 24 * 3600;

/**
 * Une session dure 30 jours. Dès qu'il en reste moins de 20, Yiri l'échange
 * discrètement contre une neuve : tant que tu ouvres l'appli de temps en
 * temps, tu ne te reconnectes plus. Ne lève jamais d'erreur.
 */
export async function renouvelerSiBesoin(): Promise<void> {
  const jeton = getToken();
  if (!jeton) return;
  const reste = secondesRestantes(jeton);
  if (reste != null && reste > RENOUVELER_SOUS_S) return;
  try {
    const { access_token } = await apiRequest<TokenResponse>('/auth/renouveler', { method: 'POST' });
    if (getToken() === jeton) setToken(access_token);
  } catch { /* hors ligne ou serveur endormi : on réessaiera au prochain retour */ }
}
