// L'entrée en flow : ce que Yiri garde sur le téléphone pour t'aider à
// entrer dans un bloc. Rien n'est mesuré ni envoyé : ni durée, ni série, ni
// score. Seulement ton intention (pour te la reproposer) et les idées que tu
// poses en passant (pour ne pas les perdre sans quitter le bloc).

import { simplifier } from './memoireAmbiances';

// --- Le souffle : trois respirations lentes avant d'entrer ---
export const INSPIRE_S = 4;
export const EXPIRE_S = 6;
export const CYCLE_S = INSPIRE_S + EXPIRE_S;
export const RESPIRATIONS = 3;
export const DUREE_SOUFFLE_S = CYCLE_S * RESPIRATIONS;

export interface Souffle {
  phase: 'inspire' | 'expire' | 'fini';
  /** 1, 2 ou 3 */
  respiration: number;
  /** Secondes restantes dans la phase, arrondies au-dessus. */
  compte: number;
  /** Taille du cercle, de 0 (vide) à 1 (plein). */
  ampleur: number;
}

export function souffleA(secondes: number): Souffle {
  if (secondes >= DUREE_SOUFFLE_S) return { phase: 'fini', respiration: RESPIRATIONS, compte: 0, ampleur: 0 };
  const t = Math.max(0, secondes);
  const respiration = Math.floor(t / CYCLE_S) + 1;
  const dans = t % CYCLE_S;
  if (dans < INSPIRE_S) {
    const p = dans / INSPIRE_S;
    return { phase: 'inspire', respiration, compte: Math.ceil(INSPIRE_S - dans) || 1, ampleur: Math.sin((p * Math.PI) / 2) };
  }
  const p = (dans - INSPIRE_S) / EXPIRE_S;
  return { phase: 'expire', respiration, compte: Math.ceil(EXPIRE_S - (dans - INSPIRE_S)) || 1, ampleur: Math.cos((p * Math.PI) / 2) };
}

// --- L'intention : une seule chose pour ce bloc ---
export interface Intention {
  bloc: string; // libellé simplifié
  texte: string;
  jour: string; // AAAA-MM-JJ
}

export const MAX_INTENTIONS = 60;

/** Garde la dernière intention de chaque bloc (une par bloc et par jour). */
export function poserIntention(liste: Intention[], bloc: string, texte: string, jour: string): Intention[] {
  const cle = simplifier(bloc);
  const t = texte.trim().slice(0, 200);
  const autres = liste.filter((i) => !(i.bloc === cle && i.jour === jour));
  if (!t) return autres;
  const suite = [...autres, { bloc: cle, texte: t, jour }];
  return suite.length > MAX_INTENTIONS ? suite.slice(suite.length - MAX_INTENTIONS) : suite;
}

/** L'intention de ce bloc aujourd'hui, s'il y en a une. */
export function intentionDuJour(liste: Intention[], bloc: string, jour: string): string | null {
  const cle = simplifier(bloc);
  return liste.find((i) => i.bloc === cle && i.jour === jour)?.texte ?? null;
}

/** La dernière intention posée pour ce bloc un autre jour : pour reprendre là où tu t'étais arrêté. */
export function intentionPrecedente(liste: Intention[], bloc: string, jour: string): Intention | null {
  const cle = simplifier(bloc);
  for (let k = liste.length - 1; k >= 0; k--) if (liste[k].bloc === cle && liste[k].jour !== jour) return liste[k];
  return null;
}

// --- Les idées qui passent : posées sans quitter le bloc ---
export interface Idee {
  texte: string;
  quand: number;
}

export function poserIdee(liste: Idee[], texte: string, quand: number): Idee[] {
  const t = texte.trim().slice(0, 300);
  return t ? [...liste, { texte: t, quand }].slice(-30) : liste;
}

// --- Stockage, par compte ---
const cleIntentions = (compte: number | null) => `yiri.flow.intentions.${compte ?? 'anonyme'}`;
const cleIdees = (compte: number | null, jour: string, bloc: string) => `yiri.flow.idees.${compte ?? 'anonyme'}.${jour}.${simplifier(bloc)}`;

function lire<T>(cle: string): T[] {
  try {
    const v = JSON.parse(localStorage.getItem(cle) ?? '[]');
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}
function ecrire(cle: string, v: unknown): void {
  try {
    localStorage.setItem(cle, JSON.stringify(v));
  } catch {
    /* téléphone plein : tant pis pour cette fois */
  }
}

export const lireIntentions = (compte: number | null) => lire<Intention>(cleIntentions(compte));
export const enregistrerIntention = (compte: number | null, bloc: string, texte: string, jour: string) =>
  ecrire(cleIntentions(compte), poserIntention(lireIntentions(compte), bloc, texte, jour));

export const lireIdees = (compte: number | null, jour: string, bloc: string) => lire<Idee>(cleIdees(compte, jour, bloc));
export const enregistrerIdee = (compte: number | null, jour: string, bloc: string, texte: string) =>
  ecrire(cleIdees(compte, jour, bloc), poserIdee(lireIdees(compte, jour, bloc), texte, Date.now()));
export const oublierIdees = (compte: number | null, jour: string, bloc: string) => {
  try {
    localStorage.removeItem(cleIdees(compte, jour, bloc));
  } catch {
    /* rien */
  }
};

/**
 * Le nom du bloc en deux temps, pour l'écrire en très grand :
 * « Projet data · pipeline » → tête « Projet data », suite « pipeline ».
 */
export function decouperLibelle(libelle: string): { tete: string; suite: string | null } {
  const propre = libelle.trim();
  const m = propre.match(/^(.+?)\s+[·•:|—–-]\s+(.+)$/);
  if (!m) return { tete: propre, suite: null };
  return { tete: m[1].trim(), suite: m[2].trim() };
}
