/**
 * Client API centralisé — TOUT appel au backend passe par ici.
 *
 * Pourquoi centraliser plutôt que faire fetch() dans chaque composant :
 * le token, la base URL, et la gestion des erreurs 401 (token expiré, comme
 * observé pendant les tests Swagger) ne doivent exister qu'à UN seul endroit.
 * Sinon, le jour où on change la stratégie d'auth, il faut la changer dans
 * chaque composant qui fait un fetch — source classique de bugs incohérents.
 */

import {
  appliquerEnAttente,
  estPassagere,
  idRenvoye,
  peutAttendre,
  remplacerIdProvisoire,
  reponseProvisoire,
  type EnvoiEnAttente,
  type Methode,
} from '../lib/fileEnvoi';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';

const TOKEN_KEY = 'yiri_token';

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string): void {
  localStorage.setItem(TOKEN_KEY, token);
}

/** Déconnexion volontaire : on oublie le jeton et les copies du téléphone. */
export function clearToken(): void {
  localStorage.removeItem(TOKEN_KEY);
  oublierCopiesLocales();
}

/**
 * Session expirée : on oublie seulement le jeton. Les copies du téléphone et
 * les notes en attente d'envoi restent, elles repartiront après reconnexion.
 */
export function oublierJeton(): void {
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
    if (!options.asForm && peutAttendre(path)) return ecritureEnFile<T>(path, options);
    return requeteReseau<T>(path, options);
  }
  const cle = `${getToken() ?? ''}|${path}`;
  const enCache = cacheLectures.get(cle);
  if (enCache && Date.now() - enCache.quand < DUREE_CACHE_MS) return enCache.promesse as Promise<T>;
  // Partout (appli et site) : la copie gardée sur l'appareil répond quand le réseau manque.
  const brute = lectureHorsLigneDabord<T>(path, options);
  // Ce qui attend encore d'être envoyé apparaît déjà dans les listes.
  const promesse = brute.then((d) => appliquerEnAttente(path, d, fileDuCompte()));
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

  // Jeton refusé (expiré) : on prévient une seule fois l'application, qui
  // ramène à la connexion sans rien effacer de ce qui attend sur le téléphone.
  if (response.status === 401 && token && !/^\/auth\/(login|google|register)/.test(path)) {
    window.dispatchEvent(new CustomEvent('yiri:session-expiree'));
  }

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

// ---------- Hors ligne d'abord (appli et site) ----------
// Chaque lecture réussie est gardée sur l'appareil. Sans réseau, Yiri montre
// la dernière copie tout de suite ; quand le serveur met trop de temps à se
// réveiller, au bout de quelques secondes. La copie est mise à jour dès que
// le serveur répond. Les écritures passent par la file d'envoi plus bas.

const PREFIXE_COPIE = 'yiri_copie:';
const ATTENTE_MAX_MS = 6_000;

function lireCopie<T>(path: string): { quand: number; donnees: T } | null {
  try {
    const brut = localStorage.getItem(PREFIXE_COPIE + path);
    return brut ? JSON.parse(brut) : null;
  } catch {
    return null;
  }
}

function oublierCopiesLocales(): void {
  try {
    Object.keys(localStorage).filter((k) => k.startsWith(PREFIXE_COPIE)).forEach((k) => localStorage.removeItem(k));
  } catch { /* rien */ }
}

export type RaisonHorsLigne = 'reseau' | 'lent' | 'serveur' | 'session';

function signalerHorsLigne(depuis: number | null, raison: RaisonHorsLigne | null = null): void {
  window.dispatchEvent(new CustomEvent('yiri:hors-ligne', { detail: { depuis, raison } }));
}

function raisonDe(e: unknown): RaisonHorsLigne {
  if (e instanceof ApiError) return e.status === 401 ? 'session' : 'serveur';
  return typeof navigator !== 'undefined' && navigator.onLine === false ? 'reseau' : 'serveur';
}

async function lectureHorsLigneDabord<T>(path: string, options: RequestOptions): Promise<T> {
  const reseau = requeteReseau<T>(path, options).then((donnees) => {
    try { localStorage.setItem(PREFIXE_COPIE + path, JSON.stringify({ quand: Date.now(), donnees })); } catch { /* mémoire pleine : tant pis */ }
    signalerHorsLigne(null);
    return donnees;
  });
  const copie = lireCopie<T>(path);
  if (!copie) return reseau;
  const repli = (raison: RaisonHorsLigne): T => { signalerHorsLigne(copie.quand, raison); return copie.donnees; };
  // Pas de réseau du tout : inutile d'attendre, la copie répond tout de suite.
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    reseau.catch(() => {});
    return Promise.resolve(repli('reseau'));
  }
  return new Promise<T>((resolve, reject) => {
    const lent = typeof navigator !== 'undefined' && navigator.onLine === false ? 'reseau' : 'lent';
    const minuteur = window.setTimeout(() => resolve(repli(lent)), ATTENTE_MAX_MS);
    reseau.then(
      (d) => { window.clearTimeout(minuteur); resolve(d); },
      (e) => {
        window.clearTimeout(minuteur);
        // Session expirée ou serveur en panne : la copie du téléphone reste
        // affichée. Seul un vrai « non » sur la demande elle-même (404…) remonte.
        if (e instanceof ApiError && e.status !== 401 && e.status < 500) reject(e);
        else resolve(repli(raisonDe(e)));
      },
    );
  });
}

/** Ce que Yiri garde toujours, pour que l'essentiel s'ouvre sans réseau. */
const ESSENTIELS = [
  '/auth/me', '/notifications', '/constructions', '/observations', '/actions', '/bilans',
  '/seasons', '/seasons/active', '/revisites/a-revoir', '/revisites', '/ambiances', '/programmes',
];
const COPIES_MAX = 60;
const COPIE_TROP_VIEILLE_MS = 30 * 24 * 3600_000;
const ESPACE_PRECHARGEMENT_MS = 10 * 60_000;
let prechargement: Promise<void> | null = null;
let dernierPrechargementComplet = 0;

/** Les lectures déjà gardées sur l'appareil, les plus récentes d'abord. */
function copiesGardees(): string[] {
  try {
    return Object.keys(localStorage)
      .filter((k) => k.startsWith(PREFIXE_COPIE))
      .map((k) => ({ path: k.slice(PREFIXE_COPIE.length), quand: lireCopie(k.slice(PREFIXE_COPIE.length))?.quand ?? 0 }))
      .filter((c) => Date.now() - c.quand < COPIE_TROP_VIEILLE_MS)
      .sort((a, b) => b.quand - a.quand)
      .map((c) => c.path);
  } catch {
    return [];
  }
}

/** Le moment de la copie la plus récente, pour dire « à jour d'il y a… ». */
export function derniereCopie(): number | null {
  const p = copiesGardees()[0];
  return p ? lireCopie(p)?.quand ?? null : null;
}

/**
 * Garde sur l'appareil tout ce qu'il faut pour vivre une journée sans réseau :
 * l'essentiel, chaque Construction avec ce que tu acceptes d'y faire, et ce
 * que tu as déjà ouvert une fois. Quelques lectures à la fois, pour ne pas
 * réveiller le serveur d'un coup ; la mise à jour complète au plus toutes les
 * dix minutes. Ne lève jamais d'erreur.
 */
export function prechargerPourHorsLigne(): void {
  if (!getToken() || prechargement) return;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
  prechargement = (async () => {
    const lire = (p: string) => apiRequest<unknown>(p).catch(() => null);
    const lectures = await Promise.all(ESSENTIELS.map(lire));
    if (Date.now() - dernierPrechargementComplet < ESPACE_PRECHARGEMENT_MS) return;
    dernierPrechargementComplet = Date.now();
    const suite = new Set<string>();
    const constructions = lectures[ESSENTIELS.indexOf('/constructions')];
    if (Array.isArray(constructions)) {
      for (const c of constructions as { id_construction?: unknown }[]) {
        if (typeof c.id_construction !== 'number') continue;
        suite.add(`/constructions/${c.id_construction}`);
        suite.add(`/axes/${c.id_construction}/engagements`);
      }
    }
    copiesGardees().forEach((p) => suite.add(p));
    ESSENTIELS.forEach((p) => suite.delete(p));
    const liste = [...suite].slice(0, COPIES_MAX);
    for (let i = 0; i < liste.length; i += 4) await Promise.all(liste.slice(i, i + 4).map(lire));
  })().finally(() => { prechargement = null; });
}

// ---------- File d'envoi : rien de ce que tu notes ne se perd ----------
// Chaque note, avancée, point du soir ou changement de bloc est d'abord
// écrit sur le téléphone, puis envoyé dans l'ordre. Si le serveur ne répond
// pas en quelques secondes, l'écran avance quand même (réponse provisoire)
// et l'envoi repart seul : retour du réseau, retour dans Yiri, reconnexion,
// ou toutes les 30 secondes.

const CLE_FILE = 'yiri_file_envoi';
const ATTENTE_ENVOI_MS = 8_000;
const NOUVEL_ESSAI_MS = 30_000;
let utilisateurCourant: number | null = null;
let envoiEnCours: Promise<void> | null = null;
let nouvelEssai: number | null = null;
const vraisIds = new Map<number, number>();
const enAttenteDeReponse = new Map<string, { resolve: (v: unknown) => void; reject: (e: unknown) => void }>();

interface EnvoiDuCompte extends EnvoiEnAttente { compte?: number | null }

function lireFile(): EnvoiDuCompte[] {
  try { return JSON.parse(localStorage.getItem(CLE_FILE) ?? '[]'); } catch { return []; }
}

function ecrireFile(file: EnvoiDuCompte[]): void {
  try { localStorage.setItem(CLE_FILE, JSON.stringify(file)); } catch { /* rien */ }
  window.dispatchEvent(new CustomEvent('yiri:file', { detail: { enAttente: file.length } }));
}

function fileDuCompte(): EnvoiDuCompte[] {
  return lireFile().filter((e) => e.compte == null || e.compte === utilisateurCourant);
}

export function nombreEnAttente(): number {
  return fileDuCompte().length;
}

/**
 * Appelé par la session une fois la personne connue. Les envois d'un autre
 * compte (téléphone prêté, changement de compte) sont écartés, jamais envoyés
 * sous le mauvais nom.
 */
/** Le compte connecté, pour ranger ce qui reste sur le téléphone. */
export function compteCourant(): number | null {
  return utilisateurCourant;
}

export function definirUtilisateurCourant(id: number | null): void {
  utilisateurCourant = id;
  if (id == null) return;
  const file = lireFile();
  const gardee = file.filter((e) => e.compte == null || e.compte === id).map((e) => ({ ...e, compte: id }));
  if (gardee.length !== file.length || file.some((e) => e.compte == null)) ecrireFile(gardee);
  void envoyerLaFile();
}

function nouvelId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function cheminAJour(path: string): string {
  return path.replace(/\/(-\d+)(?=\/|$|\?)/g, (m, id) => {
    const vrai = vraisIds.get(Number(id));
    return vrai != null ? `/${vrai}` : m;
  });
}

function ecritureEnFile<T>(path: string, options: RequestOptions): Promise<T> {
  const method = (options.method ?? 'POST') as Methode;
  const e: EnvoiDuCompte = {
    id: nouvelId(),
    path: cheminAJour(path),
    method,
    body: options.body,
    quand: Date.now(),
    compte: utilisateurCourant,
    ...(method === 'POST' ? { idProvisoire: -Math.floor(Date.now() % 1e9) - Math.floor(Math.random() * 1000) } : {}),
  };
  ecrireFile([...lireFile(), e]);
  const resultat = new Promise<T>((resolve, reject) => {
    enAttenteDeReponse.set(e.id, { resolve: resolve as (v: unknown) => void, reject });
  });
  // Le serveur dort ou le réseau manque : l'écran avance quand même.
  window.setTimeout(() => repondre(e.id, reponseProvisoire(e)), ATTENTE_ENVOI_MS);
  void envoyerLaFile();
  return resultat;
}

function repondre(id: string, valeur: unknown, erreur?: unknown): void {
  const attente = enAttenteDeReponse.get(id);
  if (!attente) return;
  enAttenteDeReponse.delete(id);
  if (erreur !== undefined) attente.reject(erreur); else attente.resolve(valeur);
}

function programmerNouvelEssai(): void {
  if (nouvelEssai != null) return;
  nouvelEssai = window.setTimeout(() => { nouvelEssai = null; void envoyerLaFile(); }, NOUVEL_ESSAI_MS);
}

/** Envoie, dans l'ordre, tout ce qui attend sur le téléphone. Ne lève jamais d'erreur. */
export function envoyerLaFile(): Promise<void> {
  if (envoiEnCours) return envoiEnCours;
  if (!getToken() || utilisateurCourant == null) return Promise.resolve();
  envoiEnCours = (async () => {
    let bloque = false;
    try {
      for (;;) {
        const e = fileDuCompte()[0];
        if (!e) break;
        try {
          const reponse = await requeteReseau<unknown>(e.path, { method: e.method, body: e.body });
          let reste = lireFile().filter((x) => x.id !== e.id);
          if (e.method === 'POST' && e.idProvisoire != null) {
            const vrai = idRenvoye(e.path, reponse);
            if (vrai != null) {
              vraisIds.set(e.idProvisoire, vrai);
              reste = remplacerIdProvisoire(reste, e.idProvisoire, vrai);
            }
          }
          ecrireFile(reste);
          cacheLectures.clear();
          repondre(e.id, reponse);
        } catch (err) {
          const statut = err instanceof ApiError ? err.status : null;
          if (estPassagere(statut)) {
            // Pas de réseau, serveur endormi, session expirée : on garde et on réessaie.
            repondre(e.id, reponseProvisoire(e));
            bloque = true;
            programmerNouvelEssai();
            break;
          }
          // Un vrai refus (données invalides…) : inutile de réessayer.
          ecrireFile(lireFile().filter((x) => x.id !== e.id));
          if (enAttenteDeReponse.has(e.id)) repondre(e.id, undefined, err);
          else window.dispatchEvent(new CustomEvent('yiri:envoi-refuse', { detail: { path: e.path, detail: (err as Error).message } }));
        }
      }
    } finally {
      envoiEnCours = null;
    }
    if (!bloque && fileDuCompte().length > 0) void envoyerLaFile();
  })();
  return envoiEnCours;
}

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => { void envoyerLaFile(); });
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
