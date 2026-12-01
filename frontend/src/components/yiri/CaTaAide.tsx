import { useState } from 'react';
import { ReponseAide, Rituel, envoyerRetour } from '../../api/retours';

// « Ça t'a aidé ? » — facultatif, un geste, puis ça disparaît. Sert à savoir
// quels rituels aident vraiment ; jamais affiché comme une note.
const CHOIX: { valeur: ReponseAide; libelle: string }[] = [
  { valeur: 'non', libelle: 'Pas vraiment' },
  { valeur: 'un_peu', libelle: 'Un peu' },
  { valeur: 'oui', libelle: 'Oui' },
];

export default function CaTaAide({ rituel, question }: { rituel: Rituel; question: string }) {
  const [repondu, setRepondu] = useState(false);
  if (repondu) return <p className="y-caption y-muted" role="status">Merci, c'est noté.</p>;
  return (
    <div className="y-aide" role="group" aria-label={question}>
      <p className="y-caption y-muted">{question}</p>
      <div className="y-aide-choix">
        {CHOIX.map((c) => (
          <button
            key={c.valeur}
            type="button"
            className="y-puce"
            onClick={() => { setRepondu(true); envoyerRetour(rituel, c.valeur).catch(() => {}); }}
          >
            {c.libelle}
          </button>
        ))}
      </div>
    </div>
  );
}
