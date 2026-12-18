import { describe, expect, it, beforeEach } from 'vitest';
import { hauteursOnde, lireForme, motifTissage } from './formeAmbiance';

describe('forme des ambiances', () => {
  beforeEach(() => localStorage.clear());

  it('garde le disque par défaut', () => {
    expect(lireForme('')).toBe('disque');
  });

  it('retient la forme demandée dans l’adresse', () => {
    expect(lireForme('?forme=tissage')).toBe('tissage');
    expect(lireForme('')).toBe('tissage');
  });

  it('ignore une forme inconnue', () => {
    expect(lireForme('?forme=carre')).toBe('disque');
  });

  it('donne à chaque ambiance une onde et un motif stables', () => {
    expect(hauteursOnde('Mélodies calmes')).toEqual(hauteursOnde('Mélodies calmes'));
    expect(hauteursOnde('Rap')).toHaveLength(7);
    for (const h of hauteursOnde('Anime')) expect(h).toBeGreaterThan(10);
    for (const h of hauteursOnde('Anime')) expect(h).toBeLessThanOrEqual(100);
    expect([0, 1, 2, 3]).toContain(motifTissage('Gospel et paroles'));
  });
});
