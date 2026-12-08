import { describe, expect, it } from 'vitest';
import { momentDuJour } from './moment';

const a = (h: number, m = 0) => new Date(2026, 10, 30, h, m);

describe('momentDuJour', () => {
  it('le matin et l’après-midi, Yiri propose', () => {
    expect(momentDuJour(a(4))).toBe('matin');
    expect(momentDuJour(a(9))).toBe('matin');
    expect(momentDuJour(a(16, 59))).toBe('matin');
  });
  it('à partir de 17 h et jusqu’à 4 h, Yiri fait relire', () => {
    expect(momentDuJour(a(17))).toBe('soir');
    expect(momentDuJour(a(23, 30))).toBe('soir');
    expect(momentDuJour(a(1))).toBe('soir');
    expect(momentDuJour(a(3, 59))).toBe('soir');
  });
});

import { humeurDuJour, salut } from './moment';
describe('humeurDuJour', () => {
  it('matin de 4 h à midi, journée de midi à 18 h, soir ensuite jusqu’à 4 h', () => {
    expect(humeurDuJour(a(4))).toBe('matin');
    expect(humeurDuJour(a(11, 59))).toBe('matin');
    expect(humeurDuJour(a(12))).toBe('journee');
    expect(humeurDuJour(a(17, 59))).toBe('journee');
    expect(humeurDuJour(a(18))).toBe('soir');
    expect(humeurDuJour(a(2))).toBe('soir');
  });
  it('salue par le prénom seul', () => {
    expect(salut('matin', 'Peniel Loyi')).toBe('Bonjour, Peniel.');
    expect(salut('journee', '')).toBe('Bon après-midi.');
  });
});
