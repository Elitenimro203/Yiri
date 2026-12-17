import type { Rappel } from '../api/notifications';
import { formatJourLocal } from './dates';

// « Ta journée » : le cadre que la personne s'est donné (ses rappels), lu
// pour aujourd'hui. Rien à cocher, rien de « raté » : on dit seulement ce
// qui est prévu maintenant et ensuite. Ce qui s'est réellement passé se
// note ailleurs, comme toujours.

export interface Bloc {
  id: number;
  heure: string;
  heureFin: string | null;
  libelle: string;
  idConstruction: number | null;
  notifier: boolean;
  musique: string | null;
  reveil: boolean;
}

const iso = (d: Date) => ((d.getDay() + 6) % 7) + 1; // 1 = lundi … 7 = dimanche
const hhmm = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
const joursDe = (r: Rappel) => r.jours_actifs.split(',').map((j) => Number(j.trim()));
/** "HH:MM" -> minutes depuis minuit. */
export const minutes = (h: string) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5));

/** Le bloc vaut-il ce jour-là (AAAA-MM-JJ) ? Sans période, toujours ; bornes incluses. */
export function valableLe(r: { valable_du?: string | null; valable_au?: string | null }, jour: string): boolean {
  const du = r.valable_du?.slice(0, 10);
  const au = r.valable_au?.slice(0, 10);
  return (!du || du <= jour) && (!au || jour <= au);
}

/**
 * Les blocs actifs du jour, dans l'ordre des heures. Un bloc sans fin posée
 * s'arrête au début du bloc suivant, même si ce suivant est en pause : une
 * pause libère son créneau, elle n'allonge pas le bloc d'avant (le 17 déc.,
 * « Douche et petit déjeuner » s'étirait de 6 h 15 à midi à cause de ça).
 */
export function blocsDuJour(rappels: Rappel[], date: Date): Bloc[] {
  const jour = iso(date);
  const jourCivil = formatJourLocal(date);
  const duJour = rappels
    .filter((r) => joursDe(r).includes(jour) && valableLe(r, jourCivil))
    .sort((a, b) => a.heure.localeCompare(b.heure) || a.id_notification - b.id_notification);
  return duJour
    .map((r, i) => ({ r, i }))
    .filter(({ r }) => r.actif)
    .map(({ r, i }) => {
      const debut = r.heure.slice(0, 5);
      const suivant = duJour.slice(i + 1).find((s) => s.heure.slice(0, 5) > debut);
      const fin = r.heure_fin ? r.heure_fin.slice(0, 5) : suivant ? suivant.heure.slice(0, 5) : null;
      return {
        id: r.id_notification,
        heure: debut,
        heureFin: fin,
        libelle: r.libelle,
        idConstruction: r.id_axe,
        notifier: r.notifier !== false,
        musique: r.musique || null,
        reveil: r.reveil === true,
      };
    });
}

type AvecHeures = { heure: string; heure_fin?: string | null; heureFin?: string | null; actif?: boolean };
const finPropre = (b: AvecHeures) => {
  const f = b.heureFin ?? b.heure_fin ?? null;
  return f ? f.slice(0, 5) : null;
};

/**
 * Heure de fin d'un bloc : sa propre fin si elle est posée, sinon le début
 * du bloc suivant ce jour-là, en pause ou non (null pour le dernier).
 */
export function finDe<T extends AvecHeures>(blocs: T[], index: number): string | null {
  const propre = finPropre(blocs[index]);
  if (propre) return propre;
  const debut = blocs[index].heure.slice(0, 5);
  const suivant = blocs.slice(index + 1).find((b) => b.heure.slice(0, 5) > debut);
  return suivant ? suivant.heure.slice(0, 5) : null;
}

/** Le bloc en cours (commencé et pas encore fini) et le suivant. */
export function situer(blocs: Bloc[], date: Date): { courant: Bloc | null; suivant: Bloc | null } {
  const maintenant = hhmm(date);
  let courant: Bloc | null = null;
  blocs.forEach((b, i) => {
    if (b.heure > maintenant) return;
    const fin = finDe(blocs, i);
    courant = fin && fin <= maintenant ? null : b;
  });
  const suivant = blocs.find((b) => b.heure > maintenant) ?? null;
  return { courant, suivant };
}

/** Où en est le bloc en cours : minutes écoulées, totales et restantes. Null s'il n'a pas de fin. */
export function progression(blocs: Bloc[], courant: Bloc, date: Date): { total: number; ecoule: number; reste: number; fin: string } | null {
  const fin = finDe(blocs, blocs.indexOf(courant));
  if (!fin) return null;
  const total = minutes(fin) - minutes(courant.heure);
  const ecoule = Math.min(total, Math.max(0, date.getHours() * 60 + date.getMinutes() - minutes(courant.heure)));
  return { total, ecoule, reste: total - ecoule, fin };
}

/** « 1 h 49 », « 25 min », « 2 h ». */
export function libelleDuree(min: number): string {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m === 0 ? `${h} h` : `${h} h ${String(m).padStart(2, '0')}`;
}

/**
 * Les blocs d'un jour de la semaine (1 = lundi … 7 = dimanche), y compris ceux
 * en pause. Avec une date (AAAA-MM-JJ), seulement ceux qui valent ce jour-là.
 */
export function blocsPourJour(rappels: Rappel[], jourIso: number, jour?: string): Rappel[] {
  return rappels
    .filter((r) => joursDe(r).includes(jourIso) && (!jour || valableLe(r, jour)))
    .sort((a, b) => a.heure.localeCompare(b.heure) || a.id_notification - b.id_notification);
}

export type ElementFrise =
  | { type: 'bloc'; rappel: Rappel; fin: string | null }
  | { type: 'libre'; debut: string; fin: string; minutes: number };

/**
 * La frise d'un jour : les blocs dans l'ordre, et le temps libre entre un
 * bloc qui a une fin et le suivant (à partir de 15 minutes).
 */
export function friseDuJour(rappels: Rappel[], jourIso: number, jour?: string): ElementFrise[] {
  const liste = blocsPourJour(rappels, jourIso, jour);
  const out: ElementFrise[] = [];
  liste.forEach((r, i) => {
    const fin = r.actif ? finDe(liste, i) : null;
    out.push({ type: 'bloc', rappel: r, fin });
    const suivant = liste.slice(i + 1).find((b) => b.actif);
    if (r.actif && fin && suivant) {
      const ecart = minutes(suivant.heure) - minutes(fin);
      if (ecart >= 15) out.push({ type: 'libre', debut: fin, fin: suivant.heure.slice(0, 5), minutes: ecart });
    }
  });
  return out;
}

/** Les dates (lundi → dimanche) de la semaine qui contient `date`. */
export function semaineDe(date: Date): Date[] {
  const lundi = new Date(date.getFullYear(), date.getMonth(), date.getDate() - (iso(date) - 1));
  return Array.from({ length: 7 }, (_, k) => new Date(lundi.getFullYear(), lundi.getMonth(), lundi.getDate() + k));
}

export const jourIsoDe = iso;
export const heureDe = hhmm;

/** Les blocs de ce jour de la semaine qui ne valent pas à cette date (une autre phase). */
export function horsPeriode(rappels: Rappel[], jourIso: number, jour: string): Rappel[] {
  return rappels
    .filter((r) => joursDe(r).includes(jourIso) && !valableLe(r, jour))
    .sort((a, b) => (a.valable_du ?? '').localeCompare(b.valable_du ?? '') || a.heure.localeCompare(b.heure));
}
