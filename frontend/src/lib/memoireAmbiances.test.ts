import { describe, expect, it } from 'vitest';
import { Choix, MAX_CHOIX, favorite, momentDe, noter, ordonner, scores, simplifier } from './memoireAmbiances';

const T = Date.UTC(2026, 11, 17, 8);
const choix = (bloc: string, moment: Choix['moment'], ambiance: string, joursAvant = 0): Choix => ({
  bloc: simplifier(bloc), moment, ambiance, quand: T - joursAvant * 86400000,
});
const amb = [{ nom: 'Gospel et paroles' }, { nom: 'Rap' }, { nom: 'Mélodies calmes' }, { nom: "Openings et endings d'anime" }];

describe('mémoire des ambiances', () => {
  it('range le moment de la journée', () => {
    expect(momentDe('04:30')).toBe('matin');
    expect(momentDe('14:00')).toBe('apres-midi');
    expect(momentDe(21)).toBe('soir');
  });

  it("sans historique, garde ton ordre et ne propose rien", () => {
    const s = scores([], 'Deep work', 'matin', T);
    expect(ordonner(amb, s).map((a) => a.nom)).toEqual(amb.map((a) => a.nom));
    expect(favorite(s)).toBeNull();
  });

  it('met en premier ce que tu choisis pour ce bloc', () => {
    const h = [choix('Deep work data', 'matin', 'Mélodies calmes'), choix('Deep Work  Data', 'matin', 'Mélodies calmes'), choix('Sport', 'matin', 'Rap')];
    const s = scores(h, 'deep work data', 'matin', T);
    expect(ordonner(amb, s)[0].nom).toBe('Mélodies calmes');
    expect(favorite(s)).toBe('Mélodies calmes');
  });

  it("le bloc pèse plus que l'heure", () => {
    const h = [choix('Lecture', 'soir', 'Gospel et paroles'), choix('Sport', 'matin', 'Rap'), choix('Code', 'matin', 'Rap')];
    const s = scores(h, 'Lecture', 'matin', T);
    // Lecture : 3 pour gospel ; Rap : 2 choix au même moment = 2.
    expect(ordonner(amb, s)[0].nom).toBe('Gospel et paroles');
  });

  it('un seul choix ne suffit pas pour proposer', () => {
    expect(favorite(scores([choix('Code', 'matin', 'Rap')], 'Code', 'matin', T))).toBeNull();
  });

  it('les vieux choix comptent moins que les récents', () => {
    const h = [choix('Code', 'matin', 'Rap', 120), choix('Code', 'matin', 'Rap', 120), choix('Code', 'matin', 'Mélodies calmes'), choix('Code', 'matin', 'Mélodies calmes')];
    expect(favorite(scores(h, 'Code', 'matin', T))).toBe('Mélodies calmes');
  });

  it(`garde au plus ${MAX_CHOIX} choix`, () => {
    let h: Choix[] = [];
    for (let i = 0; i < MAX_CHOIX + 5; i++) h = noter(h, choix('Code', 'matin', `A${i}`));
    expect(h).toHaveLength(MAX_CHOIX);
    expect(h[0].ambiance).toBe('A5');
  });
});
