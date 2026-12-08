// Aujourd'hui change d'intention selon l'heure : le matin, Yiri propose
// (ce qui mérite ton attention) ; le soir, il fait relire (ce qui s'est
// passé). La bascule se fait à 17 h ; la nuit compte encore comme le soir
// jusqu'à 4 h, pour quelqu'un qui note avant de dormir.
export type Moment = 'matin' | 'soir';
export const HEURE_SOIR = 17;
export const HEURE_MATIN = 4;

export function momentDuJour(date: Date): Moment {
  const h = date.getHours();
  return h >= HEURE_MATIN && h < HEURE_SOIR ? 'matin' : 'soir';
}

// Trois humeurs pour Aujourd'hui (charte de l'expérience) : même squelette,
// seule l'ambiance change. Le matin montre l'arbre de la Saison, la journée
// met le bloc en cours au premier plan, le soir fait noter, dans le noir.
export type Humeur = 'matin' | 'journee' | 'soir';
export const HEURE_JOURNEE = 12;
export const HEURE_SOIREE = 18;

export function humeurDuJour(date: Date): Humeur {
  const h = date.getHours();
  if (h >= HEURE_MATIN && h < HEURE_JOURNEE) return 'matin';
  if (h >= HEURE_JOURNEE && h < HEURE_SOIREE) return 'journee';
  return 'soir';
}

const SALUTS: Record<Humeur, string> = { matin: 'Bonjour', journee: 'Bon après-midi', soir: 'Bonsoir' };
/** « Bonjour, Peniel. » — le prénom seul, s'il y en a un. */
export function salut(humeur: Humeur, nom?: string | null): string {
  const prenom = (nom ?? '').trim().split(/\s+/)[0];
  return prenom ? `${SALUTS[humeur]}, ${prenom}.` : `${SALUTS[humeur]}.`;
}
