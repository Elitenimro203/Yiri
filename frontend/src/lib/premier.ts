// En français, le premier jour du mois s'écrit « 1er » : « 1er décembre »,
// « vendredi 1er janvier ». toLocaleDateString écrit « 1 décembre ».
export const avecPremier = (texte: string): string => texte.replace(/(^|\s)1 (?=\p{L})/u, '$11er ');
