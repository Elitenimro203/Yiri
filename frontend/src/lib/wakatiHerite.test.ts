import { describe, expect, it } from 'vitest';
import { aUnHistoriqueWakati } from './wakatiHerite';

describe('aUnHistoriqueWakati', () => {
  it('ne parle pas de Wakati à quelqu’un qui a seulement une Saison', () => {
    expect(aUnHistoriqueWakati({ id_programme: 1 }, [])).toBe(false);
  });
  it('ne parle pas de Wakati sans programme', () => {
    expect(aUnHistoriqueWakati(null, [])).toBe(false);
  });
  it('une Réflexion de fin de Saison (sans semaine) ne fait pas un Wakati', () => {
    expect(aUnHistoriqueWakati({ id_programme: 1 }, [{ semaine: null }])).toBe(false);
  });
  it('garde le rattachement pour un vrai programme Wakati hérité', () => {
    expect(aUnHistoriqueWakati({ id_programme: 1 }, [{ semaine: 1 }])).toBe(true);
  });
});
