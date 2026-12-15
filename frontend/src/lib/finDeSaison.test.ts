import { describe, expect, it } from 'vitest';
import type { TrajectoryEvent } from '../api/trajectory';
import { periodeSaison, enseignement, filsDeLaSaison, nombreDeSemaines, position } from './finDeSaison';

let n = 0;
const ev = (type: TrajectoryEvent['type'], id: number | null, content: string | null = 'x', title = ''): TrajectoryEvent => ({
  type, date: '2026-11-01T10:00:00', source_type: 's', source_id: ++n, title, content, season: null,
  construction: id == null ? null : { id_construction: id, nom: `C${id}` },
});

describe('fin de Saison', () => {
  it('fils : Constructions avec traces, dans l’ordre d’affichage, trois au plus', () => {
    const evs = [ev('action', 3), ev('observation', 1), ev('action', 2), ev('action', 4), ev('decision', 5)];
    const ordre = new Map([[1, 0], [2, 1], [3, 2], [4, 3], [5, 4]]);
    expect(filsDeLaSaison(evs, ordre).map((f) => f.idConstruction)).toEqual([1, 2, 3]);
  });
  it('position et durée', () => {
    expect(position('2026-09-14', '2026-09-14', '2026-12-06')).toBe(0);
    expect(position('2026-12-06', '2026-09-14', '2026-12-06')).toBe(1);
    expect(nombreDeSemaines('2026-09-14', '2026-12-06')).toBe(12);
  });
  it('enseignement : la phrase confirmée l’emporte, puis la dernière observation ; et la suite décidée', () => {
    const evs = [ev('observation', 1, 'récente'), ev('revisit', 1, 'confirmée', 'Toujours vrai'), ev('decision', 1, 'modifier')];
    expect(enseignement(evs, 1)).toEqual({ phrase: 'confirmée', confirmee: true, suite: 'Tu ajustes' });
    expect(enseignement([ev('observation', 2, 'seule')], 2)).toEqual({ phrase: 'seule', confirmee: false, suite: null });
    expect(enseignement([], 9)).toEqual({ phrase: null, confirmee: false, suite: null });
  });
});

describe('période de la Saison', () => {
  it('sans fin : depuis ; avec fin : du … au …', () => {
    expect(periodeSaison('2026-12-16', null)).toBe('Depuis le 16 décembre 2026');
    expect(periodeSaison('2026-12-16', '2027-03-14')).toBe('Du 16 décembre 2026 au 14 mars 2027');
  });
});
