import { describe, expect, it } from 'vitest';
import type { Rappel } from '../api/notifications';
import { blocsDuJour, blocsPourJour, finDe, situer } from './taJournee';

const r = (id: number, heure: string, jours: string, extra: Partial<Rappel> = {}): Rappel => ({
  id_notification: id, libelle: `B${id}`, heure: `${heure}:00`, jours_actifs: jours, actif: true, notifier: true, id_axe: null, ...extra,
});
const lundi = (h: number, m = 0) => new Date(2026, 10, 30, h, m); // 30 nov. 2026 = lundi

describe('Ta journée', () => {
  const rappels = [
    r(1, '08:30', '1,3,4', { libelle: 'Parcours Data' }),
    r(2, '08:30', '2', { libelle: 'Algorithmique' }),
    r(3, '04:30', '1,2,3,4,5,6,7'),
    r(4, '14:00', '1,2,3,4,5,6', { notifier: false }),
    r(5, '17:30', '1,2,3,4,5,6', { actif: false }),
  ];
  it('garde les blocs du jour, actifs, dans l’ordre', () => {
    expect(blocsDuJour(rappels, lundi(9)).map((b) => b.libelle)).toEqual(['B3', 'Parcours Data', 'B4']);
    expect(blocsDuJour(rappels, new Date(2026, 11, 1, 9)).map((b) => b.libelle)).toEqual(['B3', 'Algorithmique', 'B4']);
  });
  it('un bloc silencieux reste dans la journée', () => {
    expect(blocsDuJour(rappels, lundi(9)).find((b) => b.id === 4)?.notifier).toBe(false);
  });
  it('situe maintenant et ensuite', () => {
    const blocs = blocsDuJour(rappels, lundi(9));
    expect(situer(blocs, lundi(9))).toMatchObject({ courant: { libelle: 'Parcours Data' }, suivant: { id: 4 } });
    expect(situer(blocs, lundi(4))).toMatchObject({ courant: null, suivant: { id: 3 } });
    expect(situer(blocs, lundi(8, 30)).courant?.libelle).toBe('Parcours Data');
    expect(situer(blocs, lundi(23))).toMatchObject({ courant: { id: 4 }, suivant: null });
  });
});

describe('page Ta journée', () => {
  const rs = [r(1, '08:30', '1,3'), r(2, '04:30', '1,2'), r(3, '12:00', '1', { actif: false }), r(4, '14:00', '1')];
  it('blocs d’un jour, pauses comprises, triés', () => {
    expect(blocsPourJour(rs, 1).map((b) => b.id_notification)).toEqual([2, 1, 3, 4]);
    expect(blocsPourJour(rs, 2).map((b) => b.id_notification)).toEqual([2]);
  });
  it('la fin d’un bloc est le début du bloc actif suivant', () => {
    const lun = blocsPourJour(rs, 1);
    expect(finDe(lun, 1)).toBe('14:00'); // le bloc de 12:00 est en pause
    expect(finDe(lun, 3)).toBeNull();
  });
});
