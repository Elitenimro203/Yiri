// La file d'envoi : ce que tu notes, coches ou modifies est d'abord gardé sur
// le téléphone, puis envoyé au serveur dès qu'il répond. Sans réseau, serveur
// endormi ou session expirée, rien n'est perdu : la file attend et repart
// seule (retour du réseau, retour dans Yiri, reconnexion).
//
// Ce fichier ne contient que la logique pure (testée) : quelles écritures
// peuvent attendre, la réponse provisoire, et comment montrer une écriture
// en attente dans les listes déjà gardées sur le téléphone.

export type Methode = 'POST' | 'PATCH' | 'PUT' | 'DELETE';

export interface EnvoiEnAttente {
  id: string;
  path: string;
  method: Methode;
  body?: unknown;
  quand: number; // ms depuis 1970
  idProvisoire?: number; // pour un POST : l'identifiant négatif montré en attendant
}

/** Identifiant de chaque ressource, par début de chemin. */
const CHAMP_ID: Record<string, string> = {
  observations: 'id_observation',
  actions: 'id_action',
  bilans: 'id_bilan',
  notifications: 'id_notification',
  retours: 'id_retour',
  revisites: 'id_revisite',
  sessions: 'id_session',
  engagements: 'id_engagement',
};

/**
 * Les écritures qui peuvent attendre : notes, avancées, points du soir,
 * réflexions, cases du suivi, blocs de « Ta journée ». Pas la connexion,
 * ni la création d'une Construction (la page s'ouvre sur son identifiant).
 */
export function peutAttendre(path: string): boolean {
  const p = path.split('?')[0];
  if (p.startsWith('/auth') || p.startsWith('/push')) return false;
  if (/^\/(observations|actions|retours|bilans|notifications|revisites|sessions)(\/|$)/.test(p)) return true;
  if (p === '/ambiances') return true;
  if (/^\/programmes\/\d+\/bilans(\/|$)/.test(p)) return true;
  if (/^\/axes\/\d+\/suivi\//.test(p)) return true;
  // Ce que tu acceptes de faire : l'ajouter ou le mettre en pause sans réseau.
  if (/^\/axes\/\d+\/engagements$/.test(p) || /^\/engagements\/\d+$/.test(p)) return true;
  return false;
}

const segments = (p: string) => p.split('?')[0].split('/').filter(Boolean);

function champIdPour(path: string): string | null {
  const s = segments(path);
  if (s[0] === 'programmes' && s[2] === 'bilans') return 'id_bilan';
  if (s[0] === 'axes' && s[2] === 'engagements') return 'id_engagement';
  return CHAMP_ID[s[0]] ?? null;
}

/** La réponse montrée tout de suite, en attendant celle du serveur. */
export function reponseProvisoire(e: EnvoiEnAttente): unknown {
  if (e.method === 'DELETE') return undefined;
  const corps = (e.body && typeof e.body === 'object' ? e.body : {}) as Record<string, unknown>;
  const champ = champIdPour(e.path);
  const base: Record<string, unknown> = { ...corps, provisoire: true };
  if (e.method === 'POST' && champ && e.idProvisoire != null) {
    base[champ] = e.idProvisoire;
    const iso = new Date(e.quand).toISOString();
    base.date_creation ??= iso;
    base.date_action ??= iso.slice(0, 10);
    const s = segments(e.path);
    if (s[0] === 'axes' && Number.isFinite(Number(s[1]))) base.id_axe ??= Number(s[1]);
  }
  if (e.method === 'PATCH' && champ) {
    const id = Number(segments(e.path)[1]);
    if (Number.isFinite(id)) base[champ] = id;
  }
  return base;
}

/** « axe_id=3 » doit correspondre à « id_axe: 3 » dans le corps. */
function correspondAuxFiltres(lecture: string, corps: Record<string, unknown>): boolean {
  const qs = lecture.split('?')[1];
  if (!qs) return true;
  for (const [cle, valeur] of new URLSearchParams(qs)) {
    const champ = cle.endsWith('_id') ? `id_${cle.slice(0, -3)}` : cle;
    if (champ === 'id_season') continue;
    if (String(corps[champ] ?? '') !== valeur) return false;
  }
  return true;
}

/**
 * Montre les écritures en attente dans une liste lue (copie du téléphone ou
 * réponse du serveur qui ne les a pas encore reçues) : ajouts à la fin,
 * modifications appliquées, suppressions retirées.
 */
export function appliquerEnAttente<T>(lecture: string, donnees: T, file: EnvoiEnAttente[]): T {
  if (!Array.isArray(donnees) || file.length === 0) return donnees;
  const base = lecture.split('?')[0];
  const champ = champIdPour(base);
  if (!champ) return donnees;
  let liste = [...(donnees as Record<string, unknown>[])];
  // Une liste rangée sous autre chose (« /axes/3/engagements ») se modifie
  // par sa racine (« /engagements/5 »).
  const racine = '/' + (segments(base).pop() ?? '');
  for (const e of file) {
    const p = e.path.split('?')[0];
    const corps = (e.body && typeof e.body === 'object' ? e.body : {}) as Record<string, unknown>;
    if (e.method === 'POST' && p === base) {
      if (correspondAuxFiltres(lecture, corps)) liste.push(reponseProvisoire(e) as Record<string, unknown>);
    } else if ((e.method === 'PATCH' || e.method === 'DELETE') && (p.startsWith(base + '/') || p.startsWith(racine + '/'))) {
      const debut = p.startsWith(base + '/') ? base : racine;
      const id = Number(p.slice(debut.length + 1).split('/')[0]);
      if (!Number.isFinite(id) || p.slice(debut.length + 1).includes('/')) continue;
      if (e.method === 'DELETE') liste = liste.filter((x) => x[champ] !== id);
      else liste = liste.map((x) => (x[champ] === id ? { ...x, ...corps } : x));
    }
  }
  return liste as T;
}

/** Après l'envoi d'un ajout, les envois suivants visent son vrai identifiant. */
export function remplacerIdProvisoire(file: EnvoiEnAttente[], provisoire: number, vrai: number): EnvoiEnAttente[] {
  const motif = new RegExp(`/${provisoire}(?=/|$|\\?)`);
  return file.map((e) => (motif.test(e.path) ? { ...e, path: e.path.replace(motif, `/${vrai}`) } : e));
}

/** L'identifiant renvoyé par le serveur pour un ajout. */
export function idRenvoye(path: string, reponse: unknown): number | null {
  const champ = champIdPour(path);
  if (!champ || !reponse || typeof reponse !== 'object') return null;
  const v = (reponse as Record<string, unknown>)[champ];
  return typeof v === 'number' ? v : null;
}

/** Une erreur qui vaut la peine d'attendre et de réessayer (pas un vrai « non »). */
export function estPassagere(statut: number | null): boolean {
  return statut == null || statut === 401 || statut === 408 || statut === 429 || statut >= 500;
}
