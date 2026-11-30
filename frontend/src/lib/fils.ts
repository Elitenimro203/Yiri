// Couleur du fil d'une Construction : même règle partout (cartes, Noter…),
// selon sa place dans la liste triée par ordre d'affichage.
export const FILS = ['var(--y-thread-2)', 'var(--y-thread-1)', 'var(--y-thread-3)'];
export const couleurFil = (index: number): string => FILS[((index % FILS.length) + FILS.length) % FILS.length];
