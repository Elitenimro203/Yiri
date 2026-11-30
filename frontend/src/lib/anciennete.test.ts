import { describe, expect, it } from 'vitest';
import { duree, ilYA } from './anciennete';

describe('ancienneté', () => {
  it('arrondit sans jamais compter au jour près au-delà de deux semaines', () => {
    expect(duree(21)).toBe('3 semaines');
    expect(duree(90)).toBe('3 mois');
    expect(duree(400)).toBe('1 an');
    expect(duree(800)).toBe('2 ans');
    expect(duree(1)).toBe('1 jour');
  });
  it('phrase complète', () => {
    expect(ilYA('2026-09-02', '2026-11-30')).toBe('Il y a 3 mois');
  });
});
