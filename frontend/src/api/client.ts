/**
 * Client API centralisé — TOUT appel au backend passe par ici.
 *
 * Pourquoi centraliser plutôt que faire fetch() dans chaque composant :
 * le token, la base URL, et la gestion des erreurs 401 (token expiré, comme
 * observé pendant les tests Swagger) ne doivent exister qu'à UN seul endroit.
 * Sinon, le jour où on change la stratégie d'auth, il faut la changer dans
 * chaque composant qui fait un fetch — source classique de bugs incohérents.
 */

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';

const TOKEN_KEY = 'yiri_token';

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string): void {
  localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken(): void {
  localStorage.removeItem(TOKEN_KEY);
}

export class ApiError extends Error {
  constructor(
    public status: number,
    public detail: string
  ) {
    super(detail);
  }
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  /** true pour /auth/login qui attend du form-urlencoded, pas du JSON */
  asForm?: boolean;
}

// Réactivité : les lectures récentes sont gardées quelques secondes en
// mémoire. Passer d'un onglet à l'autre ne relance pas les mêmes requêtes, et
// deux composants qui demandent la même chose en même temps partagent un seul
// appel. Toute écriture (POST, PATCH, DELETE…) vide ce cache : on ne montre
// jamais une donnée qu'on vient soi-même de modifier.
const DUREE_CACHE_MS = 20_000;
const cacheLectures = new Map<string, { quand: number; promesse: Promise<unknown> }>();

export function viderCacheLectures(): void {
  cacheLectures.clear();
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET' } = options;
  if (method !== 'GET') {
    cacheLectures.clear();
    return requeteReseau<T>(path, options);
  }
  const cle = `${getToken() ?? ''}|${path}`;
  const enCache = cacheLectures.get(cle);
  if (enCache && Date.now() - enCache.quand < DUREE_CACHE_MS) return enCache.promesse as Promise<T>;
  const promesse = requeteReseau<T>(path, options);
  cacheLectures.set(cle, { quand: Date.now(), promesse });
  promesse.catch(() => cacheLectures.delete(cle)); // une erreur n'est jamais gardée
  return promesse;
}

async function requeteReseau<T>(path: string, options: RequestOptions): Promise<T> {
  const { method = 'GET', body, asForm = false } = options;

  const headers: Record<string, string> = {};
  const token = getToken();
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  let requestBody: BodyInit | undefined;
  if (body !== undefined) {
    if (asForm) {
      headers['Content-Type'] = 'application/x-www-form-urlencoded';
      requestBody = new URLSearchParams(body as Record<string, string>).toString();
    } else {
      headers['Content-Type'] = 'application/json';
      requestBody = JSON.stringify(body);
    }
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers,
    body: requestBody,
  });

  // 204 No Content : rien à parser, sinon response.json() lèverait une erreur
  // sur un corps vide.
  if (response.status === 204) {
    return undefined as T;
  }

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    // Cas observé pendant les tests : token expiré → 401 "Identifiants invalides
    // ou expirés". On le propage tel quel, à l'appelant (AuthContext) de décider
    // de déconnecter l'utilisateur plutôt que de le faire ici en silence — sinon
    // une page qui charge plusieurs ressources en parallèle déclencherait
    // plusieurs redirections concurrentes.
    const detail = data?.detail ?? `Erreur ${response.status}`;
    throw new ApiError(response.status, typeof detail === 'string' ? detail : JSON.stringify(detail));
  }

  return data as T;
}

/**
 * Réveille le serveur dès l'ouverture de l'app (offre gratuite de Render :
 * mise en veille après 15 min d'inactivité, environ une minute pour
 * repartir). Pendant que la personne lit ou tape ses identifiants, le
 * serveur démarre déjà. Ne lève jamais d'erreur.
 */
export function reveillerServeur(): void {
  fetch(`${API_BASE_URL}/health`, { method: 'GET' }).catch(() => { /* sans conséquence */ });
}
