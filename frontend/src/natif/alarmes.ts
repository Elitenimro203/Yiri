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
