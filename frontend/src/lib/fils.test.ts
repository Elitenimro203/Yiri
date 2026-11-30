import { describe, expect, it } from 'vitest';
import { couleurFil, FILS } from './fils';

describe('couleurFil', () => {
  it('suit l’ordre des Constructions et boucle après trois', () => {
    expect(couleurFil(0)).toBe(FILS[0]);
    expect(couleurFil(3)).toBe(FILS[0]);
    expect(couleurFil(4)).toBe(FILS[1]);
  });
  it('ne plante pas sur un index négatif', () => {
    expect(FILS).toContain(couleurFil(-1));
  });
});
