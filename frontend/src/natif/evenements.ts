import type { Rappel } from '../api/notifications';
import { blocsDuJour, finDe } from '../lib/taJournee';

// Les blocs de « Ta journée » des prochains jours, en instants précis, pour
// que le téléphone sonne seul (appli fermée, écran éteint, sans réseau).

export interface EvenementBloc {
  cle: string; // un bloc à une date : « 12@2026-12-16 »
  titre: string;
  debut: number; // millisecondes depuis 1970 (heure du téléphone)
  fin: number; // 0 si le bloc n'a pas de fin connue (dernier de la journée)
  sonne: boolean;
  heureDebut: string;
  heureFin: string;
  ensuite: string; // « 15:45 · Bloc création », ou vide
  reveil: boolean; // premier bloc du matin qui fait signe : sonne comme un réveil
  musique: string; // lien à ouvrir d'un geste, ou vide
}

/** Avant 10 h, le premier bloc qui fait signe sonne comme un réveil. */
const HEURE_LIMITE_REVEIL = '10:00';

const pad = (n: number) => String(n).padStart(2, '0');
const jourCivil = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const instant = (jour: Date, hhmm: string, decalageJours = 0) =>
  new Date(jour.getFullYear(), jour.getMonth(), jour.getDate() + decalageJours, Number(hhmm.slice(0, 2)), Number(hhmm.slice(3, 5))).getTime();

/**
 * Les débuts et fins à venir, du jour de `maintenant` sur `jours` jours.
 * Un bloc déjà fini est laissé de côté ; un bloc en cours est gardé (sa
 * bulle s'affiche dès que la liste arrive sur le téléphone).
 */
export function evenementsAVenir(rappels: Rappel[], maintenant: Date, jours = 14): EvenementBloc[] {
  const t = maintenant.getTime();
  const out: EvenementBloc[] = [];
  for (let k = -1; k < jours; k++) {
    // k = -1 : la veille, pour un bloc du soir qui passe minuit.
    const jour = new Date(maintenant.getFullYear(), maintenant.getMonth(), maintenant.getDate() + k);
    const blocs = blocsDuJour(rappels, jour);
    const premier = blocs.find((b) => b.notifier);
    const idReveil = premier && premier.heure < HEURE_LIMITE_REVEIL ? premier.id : null;
    blocs.forEach((b, i) => {
      const finH = finDe(blocs, i);
      const debut = instant(jour, b.heure);
      let fin = 0;
      if (finH) {
        fin = instant(jour, finH);
        if (fin <= debut) fin = instant(jour, finH, 1); // passe minuit
      }
      if ((fin || debut) <= t) return;
      const suivant = blocs.slice(i + 1).find((s) => s.heure > b.heure);
      out.push({
        cle: `${b.id}@${jourCivil(jour)}`,
        titre: b.libelle,
        debut,
        fin,
        sonne: b.notifier,
        heureDebut: b.heure,
        heureFin: finH ?? '',
        ensuite: suivant ? `${suivant.heure} · ${suivant.libelle}` : '',
        reveil: b.id === idReveil,
        musique: b.musique ?? '',
      });
    });
  }
  return out.sort((a, b) => a.debut - b.debut);
}
