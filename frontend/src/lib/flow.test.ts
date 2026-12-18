import { describe, expect, it } from 'vitest';
import { DUREE_SOUFFLE_S, decouperLibelle, intentionDuJour, intentionPrecedente, poserIdee, poserIntention, souffleA } from './flow';

describe('souffleA', () => {
  it('commence par inspirer, cercle vide', () => {
    const s = souffleA(0);
    expect(s.phase).toBe('inspire');
    expect(s.respiration).toBe(1);
    expect(s.compte).toBe(4);
    expect(s.ampleur).toBeCloseTo(0);
  });
  it('expire après 4 secondes, cercle plein', () => {
    const s = souffleA(4);
    expect(s.phase).toBe('expire');
    expect(s.compte).toBe(6);
    expect(s.ampleur).toBeCloseTo(1);
  });
  it('compte les respirations et finit après trois', () => {
    expect(souffleA(10).respiration).toBe(2);
    expect(souffleA(25).respiration).toBe(3);
    expect(souffleA(DUREE_SOUFFLE_S).phase).toBe('fini');
  });
});

describe('intentions', () => {
  it('une par bloc et par jour, la plus récente gagne', () => {
    let l = poserIntention([], 'Projet data', 'écrire la requête', '2026-12-18');
    l = poserIntention(l, 'projet  DATA', 'tester le pipeline', '2026-12-18');
    expect(l).toHaveLength(1);
    expect(intentionDuJour(l, 'Projet data', '2026-12-18')).toBe('tester le pipeline');
  });
  it('une intention vide efface celle du jour', () => {
    const l = poserIntention(poserIntention([], 'A', 'x', 'j1'), 'A', '  ', 'j1');
    expect(l).toHaveLength(0);
  });
  it('retrouve la précédente d’un autre jour', () => {
    let l = poserIntention([], 'Lecture', 'chapitre 3', '2026-12-16');
    l = poserIntention(l, 'Lecture', 'chapitre 4', '2026-12-17');
    l = poserIntention(l, 'Lecture', 'chapitre 5', '2026-12-18');
    expect(intentionPrecedente(l, 'Lecture', '2026-12-18')?.texte).toBe('chapitre 4');
    expect(intentionPrecedente(l, 'Sport', '2026-12-18')).toBeNull();
  });
});

describe('idées', () => {
  it('ignore le vide et garde les 30 dernières', () => {
    let l = poserIdee([], '   ', 1);
    expect(l).toHaveLength(0);
    for (let k = 0; k < 35; k++) l = poserIdee(l, `idée ${k}`, k);
    expect(l).toHaveLength(30);
    expect(l[0].texte).toBe('idée 5');
  });
});

describe('decouperLibelle', () => {
  it('sépare la tête et la suite autour du point médian', () => {
    expect(decouperLibelle('Projet data · pipeline')).toEqual({ tete: 'Projet data', suite: 'pipeline' });
  });
  it('accepte un tiret entouré d’espaces', () => {
    expect(decouperLibelle('Sport - footing')).toEqual({ tete: 'Sport', suite: 'footing' });
  });
  it('garde un nom simple entier, sans couper les mots composés', () => {
    expect(decouperLibelle('Petit-déjeuner')).toEqual({ tete: 'Petit-déjeuner', suite: null });
    expect(decouperLibelle('  Méditation ')).toEqual({ tete: 'Méditation', suite: null });
  });
});
