// Un lien collé tel quel, ou au milieu du texte de partage d'une appli
// (« Écoute Ma nature sur Boomplay ! https://… ») : on garde le lien seul.
const LIEN = /https?:\/\/\S+/;

/** Le premier lien web trouvé dans le texte, sans la ponctuation qui le suit ; null s'il n'y en a pas. */
export function lienDans(texte: string): string | null {
  const m = LIEN.exec(texte);
  return m ? m[0].replace(/[.,;)»"']+$/, '') : null;
}

/** Ce qu'on garde dans le champ : le lien seul s'il y en a un, sinon le texte tel quel. */
export const garderLeLien = (texte: string): string => lienDans(texte) ?? texte;
