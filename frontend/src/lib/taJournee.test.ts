import { describe, expect, it } from 'vitest';
import type { Rappel } from '../api/notifications';
import { blocsDuJour, blocsPourJour, finDe, friseDuJour, horsPeriode, libelleDuree, progression, semaineDe, situer, valableLe } from './taJournee';

const r = (id: number, heure: string, jours: string, extra: Partial<Rappel> = {}): Rappel => ({
  id_notification: id, libelle: `B${id}`, heure: `${heure}:00`, jours_actifs: jours, actif: true, notifier: true, id_axe: null, heure_fin: null, ...extra,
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
    // Le bloc de 17:30 est en pause : le bloc de 14:00 s'arrête à 17:30, pas à minuit.
    expect(situer(blocs, lundi(16))).toMatchObject({ courant: { id: 4 }, suivant: null });
    expect(situer(blocs, lundi(23))).toMatchObject({ courant: null, suivant: null });
  });
});

describe('page Ta journée', () => {
  const rs = [r(1, '08:30', '1,3'), r(2, '04:30', '1,2'), r(3, '12:00', '1', { actif: false }), r(4, '14:00', '1')];
  it('blocs d’un jour, pauses comprises, triés', () => {
    expect(blocsPourJour(rs, 1).map((b) => b.id_notification)).toEqual([2, 1, 3, 4]);
    expect(blocsPourJour(rs, 2).map((b) => b.id_notification)).toEqual([2]);
  });
  it('la fin d’un bloc est le début du bloc suivant, même en pause', () => {
    const lun = blocsPourJour(rs, 1);
    expect(finDe(lun, 1)).toBe('12:00'); // le bloc de 12:00 est en pause : son créneau est libre
    expect(finDe(lun, 3)).toBeNull();
  });
  it('un bloc en pause n’allonge pas le bloc d’avant (douche 6 h 15 → 12 h, 17 déc.)', () => {
    const jeudi = new Date(2026, 11, 17, 9, 0);
    const matin = [
      r(10, '06:15', '4'),
      r(11, '07:00', '4', { actif: false }),
      r(12, '12:00', '4'),
    ];
    const blocs = blocsDuJour(matin, jeudi);
    expect(blocs.map((b) => [b.id, b.heureFin])).toEqual([[10, '07:00'], [12, null]]);
    expect(situer(blocs, jeudi).courant).toBeNull(); // 9 h : temps libre, pas « douche »
  });
});

describe('Ta journée v3 : fins, temps libre, temps qui reste', () => {
  const rs = [
    r(1, '12:30', '2', { heure_fin: '13:45:00' }),
    r(2, '14:00', '2', { heure_fin: '16:30:00' }),
    r(3, '17:30', '2'),
    r(4, '19:00', '2'),
  ];
  const mardi = (h: number, m = 0) => new Date(2026, 11, 8, h, m);
  it('une fin posée l’emporte sur le bloc suivant', () => {
    const l = blocsPourJour(rs, 2);
    expect(finDe(l, 1)).toBe('16:30');
    expect(finDe(l, 2)).toBe('19:00');
  });
  it('le temps libre apparaît entre une fin et le bloc suivant, dès 15 min', () => {
    const f = friseDuJour(rs, 2);
    expect(f.filter((e) => e.type === 'libre')).toEqual([{ type: 'libre', debut: '13:45', fin: '14:00', minutes: 15 }, { type: 'libre', debut: '16:30', fin: '17:30', minutes: 60 }]);
  });
  it('après la fin d’un bloc, plus rien n’est en cours', () => {
    const b = blocsDuJour(rs, mardi(17));
    expect(situer(b, mardi(17))).toMatchObject({ courant: null, suivant: { id: 3 } });
    expect(situer(b, mardi(14, 41)).courant?.id).toBe(2);
  });
  it('dit le temps qui reste dans le bloc en cours', () => {
    const b = blocsDuJour(rs, mardi(14, 41));
    const { courant } = situer(b, mardi(14, 41));
    expect(progression(b, courant!, mardi(14, 41))).toEqual({ total: 150, ecoule: 41, reste: 109, fin: '16:30' });
    expect(libelleDuree(109)).toBe('1 h 49');
    expect(libelleDuree(25)).toBe('25 min');
    expect(libelleDuree(120)).toBe('2 h');
  });
  it('la semaine va du lundi au dimanche', () => {
    expect(semaineDe(mardi(10)).map((d) => d.getDate())).toEqual([7, 8, 9, 10, 11, 12, 13]);
  });
});

describe('Ta journée : blocs datés par phase', () => {
  const phase1 = r(10, '05:00', '1,2,3,4,5', { libelle: 'Phase 1', valable_au: '2027-01-16' });
  const phase2 = r(11, '05:00', '1,2,3,4,5', { libelle: 'Phase 2', valable_du: '2027-01-17', valable_au: '2027-02-13' });
  const toujours = r(12, '20:30', '1,2,3,4,5');
  const tous = [phase1, phase2, toujours];
  it('valable : bornes incluses, sans période toujours', () => {
    expect(valableLe(toujours, '2030-01-01')).toBe(true);
    expect(valableLe(phase2, '2027-01-16')).toBe(false);
    expect(valableLe(phase2, '2027-01-17')).toBe(true);
    expect(valableLe(phase2, '2027-02-13')).toBe(true);
    expect(valableLe(phase2, '2027-02-14')).toBe(false);
  });
  it('la journée change d’elle-même au changement de phase', () => {
    expect(blocsDuJour(tous, new Date(2027, 0, 15, 9)).map((b) => b.libelle)).toEqual(['Phase 1', 'B12']); // vendredi 15
    expect(blocsDuJour(tous, new Date(2027, 0, 18, 9)).map((b) => b.libelle)).toEqual(['Phase 2', 'B12']); // lundi 18
  });
  it('la frise d’une date ne montre que ses blocs, les autres sont à part', () => {
    expect(blocsPourJour(tous, 1).length).toBe(3);
    expect(friseDuJour(tous, 1, '2027-01-18').filter((e) => e.type === 'bloc').length).toBe(2);
    expect(horsPeriode(tous, 1, '2027-01-18').map((x) => x.libelle)).toEqual(['Phase 1']);
  });
});
