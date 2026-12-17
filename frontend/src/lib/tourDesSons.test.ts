import { describe, expect, it } from 'vitest';
import { avancer } from './tourDesSons';

describe('avancer', () => {
  it('passe au son suivant à chaque lancement, puis recommence', () => {
    let tours: Record<string, number> = {};
    const vus: number[] = [];
    for (let k = 0; k < 4; k++) { const [i, t] = avancer(tours, 'Gospel', 3); vus.push(i); tours = t; }
    expect(vus).toEqual([0, 1, 2, 0]);
  });
  it('chaque ambiance a son propre tour', () => {
    const [, t] = avancer({}, 'Gospel', 3);
    expect(avancer(t, 'Rap', 2)[0]).toBe(0);
    expect(avancer(t, 'Gospel', 3)[0]).toBe(1);
  });
  it('un seul son : toujours lui', () => {
    expect(avancer({ Calme: 5 }, 'Calme', 1)[0]).toBe(0);
  });
});
