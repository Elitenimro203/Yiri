import { Capacitor, registerPlugin } from '@capacitor/core';
import type { Rappel } from '../api/notifications';
import { evenementsAVenir, type EvenementBloc } from './evenements';

// Dans l'appli Android, les signes de « Ta journée » ne passent plus par le
// serveur : le téléphone garde les blocs des 14 prochains jours et sonne seul.
// Sur le web, rien ne change (notifications du navigateur comme avant).

export interface EtatAlarmes {
  notifications: boolean;
  alarmesExactes: boolean;
  libreDeVeille: boolean;
  programmes: number;
}

interface YiriAlarmesPlugin {
  programmer(o: { evenements: EvenementBloc[] }): Promise<{ programmes: number }>;
  essai(): Promise<void>;
  annuler(): Promise<void>;
  etat(): Promise<EtatAlarmes>;
  demanderNotifications(): Promise<EtatAlarmes>;
  ouvrirReglageBatterie(): Promise<void>;
  ouvrirReglagesNotifications(): Promise<void>;
  ouvrirLien(o: { url: string }): Promise<void>;
}

export const estAppliAndroid = (): boolean => Capacitor.isNativePlatform();

export const YiriAlarmes = registerPlugin<YiriAlarmesPlugin>('YiriAlarmes');

/** Programme les signes sur le téléphone. Sans effet hors de l'appli. */
export async function programmerSurLeTelephone(rappels: Rappel[]): Promise<void> {
  if (!estAppliAndroid()) return;
  try {
    await YiriAlarmes.programmer({ evenements: evenementsAVenir(rappels, new Date()) });
  } catch {
    /* un échec ici ne doit jamais casser l'écran */
  }
}

export async function annulerSurLeTelephone(): Promise<void> {
  if (!estAppliAndroid()) return;
  await YiriAlarmes.annuler().catch(() => {});
}

/**
 * Ouvre la musique d'un bloc. Dans l'appli, Android choisit l'appli qui prend
 * le lien (Boomplay, YouTube, Spotify…) ; sur le web, un nouvel onglet.
 */
export async function ouvrirMusique(url: string): Promise<void> {
  if (!/^https?:\/\//.test(url)) return;
  if (estAppliAndroid()) {
    await YiriAlarmes.ouvrirLien({ url }).catch(() => { window.open(url, '_blank', 'noopener'); });
  } else {
    window.open(url, '_blank', 'noopener');
  }
}
