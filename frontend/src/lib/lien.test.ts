import { describe, expect, it } from 'vitest';
import { garderLeLien, lienDans } from './lien';

describe('lienDans', () => {
  it('garde le lien d’un partage Boomplay', () => {
    expect(lienDans('Écoute Ma nature sur Boomplay ! https://www.boomplay.com/songs/98765?from=share'))
      .toBe('https://www.boomplay.com/songs/98765?from=share');
  });
  it('enlève la ponctuation qui suit le lien', () => {
    expect(lienDans('Ma playlist (https://youtu.be/abc).')).toBe('https://youtu.be/abc');
  });
  it('rend null sans lien', () => {
    expect(lienDans('boomplay')).toBeNull();
  });
  it('laisse un texte sans lien tel quel', () => {
    expect(garderLeLien('boom')).toBe('boom');
    expect(garderLeLien('https://a.b/c')).toBe('https://a.b/c');
  });
});
