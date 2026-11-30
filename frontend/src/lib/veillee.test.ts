import { describe, expect, it } from 'vitest';
import { joursDeLaSemaine, semaineARelire, veilleeProposee } from './veillee';

const d = (j: number, h = 20) => new Date(2026, 10, j, h); // novembre 2026 : le 29 est un dimanche

describe('veillée', () => {
  it('dimanche : la semaine en cours ; lundi : la semaine écoulée ; sinon rien', () => {
    expect(semaineARelire(d(29))).toBe('2026-11-23');
    expect(semaineARelire(d(30, 9))).toBe('2026-11-23');
    expect(semaineARelire(d(27))).toBeNull();
  });
  it('proposée tant qu’aucune réflexion n’a été écrite pour la semaine', () => {
    expect(veilleeProposee(d(29), [])).toBe(true);
    expect(veilleeProposee(d(29), ['2026-11-20T10:00:00'])).toBe(true);
    expect(veilleeProposee(d(29), ['2026-11-25T21:00:00'])).toBe(false);
    expect(veilleeProposee(d(30, 9), ['2026-11-29T22:00:00'])).toBe(false);
    expect(veilleeProposee(d(27), [])).toBe(false);
  });
  it('sept jours du lundi au dimanche', () => {
    const j = joursDeLaSemaine('2026-11-23');
    expect(j[0]).toBe('2026-11-23');
    expect(j[6]).toBe('2026-11-29');
  });
});
