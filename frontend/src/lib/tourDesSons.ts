// Une ambiance peut ranger plusieurs sons : Yiri ouvre le suivant à chaque
// fois, pour que tu n'entendes pas toujours la même playlist. Gardé sur le
// téléphone (hors connexion compris).

const cle = (compte: string | number | null) => `yiri.ambiances.tour.${compte ?? 'anonyme'}`;

function lire(compte: string | number | null): Record<string, number> {
  try {
    const brut = JSON.parse(localStorage.getItem(cle(compte)) ?? '{}');
    return brut && typeof brut === 'object' ? brut : {};
  } catch {
    return {};
  }
}

/** Le son à ouvrir pour cette ambiance, et les tours après ce lancement. */
export function avancer(tours: Record<string, number>, ambiance: string, combien: number): [number, Record<string, number>] {
  if (combien <= 1) return [0, tours];
  const i = (((tours[ambiance] ?? 0) % combien) + combien) % combien;
  return [i, { ...tours, [ambiance]: i + 1 }];
}

/** L'indice du son à ouvrir maintenant pour cette ambiance, puis on avance d'un cran. */
export function prochainSon(compte: string | number | null, ambiance: string, combien: number): number {
  const [i, tours] = avancer(lire(compte), ambiance, combien);
  try {
    localStorage.setItem(cle(compte), JSON.stringify(tours));
  } catch {
    /* navigation privée : on recommence au premier */
  }
  return i;
}
