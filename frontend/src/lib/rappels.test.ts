import { describe, it, expect } from 'vitest';
import { libelleJours, libellePeriode } from './rappels';

describe('libelleJours', () => {
  it('nomme les cas courants', () => {
    expect(libelleJours('1,2,3,4,5,6,7')).toBe('Tous les jours');
    expect(libelleJours('5,4,3,2,1')).toBe('En semaine');
    expect(libelleJours('6,7')).toBe('Le week-end');
  });
  it('liste les jours sinon, dans l’ordre', () => {
    expect(libelleJours('3,1')).toBe('lundi, mercredi');
  });
  it('ignore les valeurs invalides', () => {
    expect(libelleJours('0,2,9')).toBe('mardi');
  });
});

describe('libellePeriode', () => {
  it('dit la période d’un bloc, ou rien', () => {
    expect(libellePeriode(null, null)).toBeNull();
    expect(libellePeriode('2027-01-17', '2027-02-13')).toBe('du 17 janv. au 13 févr.');
    expect(libellePeriode('2027-01-17', null)).toBe('à partir du 17 janv.');
    expect(libellePeriode(null, '2027-01-16')).toBe('jusqu’au 16 janv.');
  });
});
