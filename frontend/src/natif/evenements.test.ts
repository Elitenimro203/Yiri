import { describe, expect, it } from 'vitest';
import type { Rappel } from '../api/notifications';
import { evenementsAVenir } from './evenements';

const r = (id: number, heure: string, heure_fin: string | null, jours = '1,2,3,4,5,6,7', extra: Partial<Rappel> = {}): Rappel => ({
  id_notification: id, libelle: `Bloc ${id}`, heure: `${heure}:00`, heure_fin: heure_fin ? `${heure_fin}:00` : null,
  jours_actifs: jours, actif: true, notifier: true, id_axe: null, ...extra,
});

// Mardi 15 décembre 2026, 17:40 (heure du téléphone)
const maintenant = new Date(2026, 11, 15, 17, 40);

describe('evenementsAVenir', () => {
  it('garde le bloc en cours, avec sa fin propre, et ce qui vient ensuite', () => {
    const ev = evenementsAVenir([r(1, '17:30', '18:30'), r(2, '20:00', '21:00')], maintenant, 1);
    expect(ev[0]).toMatchObject({ cle: '1@2026-12-15', heureDebut: '17:30', heureFin: '18:30', ensuite: '20:00 · Bloc 2', sonne: true });
    expect(ev[0].fin - ev[0].debut).toBe(60 * 60 * 1000);
    expect(ev.map((e) => e.cle)).toEqual(['1@2026-12-15', '2@2026-12-15']);
  });

  it('sans heure de fin, le bloc dure jusqu’au suivant ; le dernier n’a pas de fin', () => {
    const ev = evenementsAVenir([r(1, '17:30', null), r(2, '20:00', null)], maintenant, 1);
    expect(ev[0].heureFin).toBe('20:00');
    expect(ev[1].fin).toBe(0);
  });

  it('laisse de côté ce qui est fini, et suit les jours de la semaine', () => {
    const ev = evenementsAVenir([r(1, '08:30', '09:30', '2'), r(3, '09:00', '10:00', '3')], maintenant, 2);
    expect(ev.map((e) => e.cle)).toEqual(['3@2026-12-16']);
  });

  it('respecte les périodes et les blocs en pause', () => {
    const ev = evenementsAVenir([
      r(1, '18:00', '19:00', '1,2,3,4,5,6,7', { valable_du: '2026-12-17' }),
      r(2, '18:00', '19:00', '1,2,3,4,5,6,7', { actif: false }),
    ], maintenant, 3);
    expect(ev.map((e) => e.cle)).toEqual(['1@2026-12-17']);
  });

  it('un bloc du soir qui passe minuit finit le lendemain', () => {
    const ev = evenementsAVenir([r(1, '23:00', '00:30')], new Date(2026, 11, 16, 0, 10), 1);
    expect(ev[0].cle).toBe('1@2026-12-15');
    expect(ev[0].fin - ev[0].debut).toBe(90 * 60 * 1000);
  });

  it('un bloc silencieux ne sonne pas', () => {
    expect(evenementsAVenir([r(1, '20:00', '21:00', '2', { notifier: false })], maintenant, 1)[0].sonne).toBe(false);
  });

  it('le premier bloc du matin qui fait signe sonne comme un réveil (4 h 30, 17 déc.)', () => {
    const ev = evenementsAVenir([
      r(1, '04:15', '04:30', '1,2,3,4,5,6,7', { notifier: false }),
      r(2, '04:30', '04:45'),
      r(3, '04:45', '05:15', '1,2,3,4,5,6,7', { musique: 'https://www.boomplay.com/playlists/1' }),
    ], new Date(2026, 11, 17, 0, 0), 1);
    expect(ev.filter((e) => e.cle.endsWith('2026-12-17')).map((e) => [e.cle, e.reveil, e.musique])).toEqual([
      ['1@2026-12-17', false, ''],
      ['2@2026-12-17', true, ''],
      ['3@2026-12-17', false, 'https://www.boomplay.com/playlists/1'],
    ]);
  });

  it('pas de réveil pour un premier bloc après 10 h', () => {
    const ev = evenementsAVenir([r(1, '11:00', '12:00')], new Date(2026, 11, 17, 0, 0), 1);
    expect(ev.every((e) => !e.reveil)).toBe(true);
  });

  it('un bloc marqué « réveil » sonne comme un réveil à n’importe quelle heure (sieste de 14 h)', () => {
    const ev = evenementsAVenir([
      r(1, '04:30', '04:45'),
      r(2, '12:30', '14:00', '1,2,3,4,5,6,7', { notifier: false }),
      r(3, '14:00', '15:00', '1,2,3,4,5,6,7', { reveil: true }),
      r(4, '15:00', '16:00', '1,2,3,4,5,6,7', { reveil: true, notifier: false }),
    ], new Date(2026, 11, 17, 0, 0), 1);
    expect(ev.filter((e) => e.cle.endsWith('2026-12-17')).map((e) => [e.cle, e.reveil])).toEqual([
      ['1@2026-12-17', true],
      ['2@2026-12-17', false],
      ['3@2026-12-17', true],
      ['4@2026-12-17', false], // muet : un réveil sans signe ne sonne pas
    ]);
  });
});
