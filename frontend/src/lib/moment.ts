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
