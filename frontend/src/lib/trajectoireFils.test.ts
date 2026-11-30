import { describe, expect, it } from 'vitest';
import { attribuerVoies, grouperParSemaine, libelleSemaine, libelleVide, lundiDe, semainesVidesEntre, voieDe, COULEUR_NEUTRE } from './trajectoireFils';

describe('voies', () => {
  const c = (id: number, ordre: number, statut = 'active') => ({ id_construction: id, ordre_affichage: ordre, statut });
  it('trois premières Constructions ouvertes, dans l’ordre d’affichage', () => {
    const v = attribuerVoies([c(9, 3), c(7, 1), c(8, 2), c(6, 4), c(5, 0, 'terminee')]);
    expect(voieDe(v, 7).voie).toBe(1);
    expect(voieDe(v, 8).voie).toBe(2);
    expect(voieDe(v, 9).voie).toBe(3);
    expect(voieDe(v, 6)).toEqual({ voie: 0, couleur: COULEUR_NEUTRE });
    expect(voieDe(v, 5).voie).toBe(0);
    expect(voieDe(v, null).voie).toBe(0);
  });
});

describe('semaines', () => {
  it('lundi de la semaine', () => {
    expect(lundiDe('2026-11-30')).toBe('2026-11-30'); // lundi
    expect(lundiDe('2026-11-29')).toBe('2026-11-23'); // dimanche
    expect(lundiDe('2026-12-02')).toBe('2026-11-30');
  });
  it('libellés', () => {
    expect(libelleSemaine('2026-11-30', '2026-12-03')).toBe('Cette semaine');
    expect(libelleSemaine('2026-11-23', '2026-12-03')).toBe('La semaine dernière');
    expect(libelleSemaine('2026-11-16', '2026-12-03')).toMatch(/^Semaine du 16 nov/);
    expect(libelleSemaine('2025-12-29', '2026-12-03')).toMatch(/2025/);
  });
  it('vides entre deux semaines', () => {
    expect(semainesVidesEntre('2026-11-30', '2026-11-23')).toBe(0);
    expect(semainesVidesEntre('2026-11-30', '2026-11-09')).toBe(2);
    expect(libelleVide(1)).toBe('Une semaine sans trace');
    expect(libelleVide(3)).toBe('3 semaines sans trace');
  });
  it('regroupe en gardant l’ordre', () => {
    const g = grouperParSemaine(['2026-12-01', '2026-11-30', '2026-11-29', '2026-11-10'], (x) => x);
    expect(g.map((x) => [x.lundi, x.elements.length])).toEqual([['2026-11-30', 2], ['2026-11-23', 1], ['2026-11-09', 1]]);
  });
});
