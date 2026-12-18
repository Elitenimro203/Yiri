import { describe, expect, it } from 'vitest';
import { avecPremier } from './premier';

describe('avecPremier', () => {
  it('écrit 1er pour le premier du mois', () => {
    expect(avecPremier('1 décembre')).toBe('1er décembre');
    expect(avecPremier('vendredi 1 janvier')).toBe('vendredi 1er janvier');
    expect(avecPremier('Du 1 décembre 2026 au 14 mars 2027')).toBe('Du 1er décembre 2026 au 14 mars 2027');
  });
  it('ne touche ni au 11 ni au 21', () => {
    expect(avecPremier('11 décembre')).toBe('11 décembre');
    expect(avecPremier('21 mars')).toBe('21 mars');
  });
});
