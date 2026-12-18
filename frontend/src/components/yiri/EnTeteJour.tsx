import { avecPremier } from '../../lib/premier';
import { Link } from 'react-router-dom';
import type { Intensite } from '../../design/apparence';
import Icone from './Icone';
import { salut, type Humeur } from '../../lib/moment';

interface Props {
  date: Date;
  intensite: Intensite;
  saison: { nom: string } | null;
  reglagesOuverts: boolean;
  onReglages: () => void;
  humeur: Humeur;
  nom?: string | null;
}

// L'en-tête est le même aux trois humeurs (charte : seule l'ambiance change) :
// la Saison et les réglages, la date, puis un salut le matin et l'après-midi,
// la question du soir à la nuit tombée.
export default function EnTeteJour({ date, intensite, saison, reglagesOuverts, onReglages, humeur, nom }: Props) {
  const laDate = avecPremier(date.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }));

  return (
    <header className="y-entete y-entete-humeur" data-intensite={intensite} data-humeur={humeur}>
      <div className="y-entete-haut">
        {saison ? (
          <Link to="/constructions" className="y-pastille-saison" data-yiri-cible="saison">
            Saison · {saison.nom}
          </Link>
        ) : (
          <span />
        )}
        <button
          type="button"
          className="y-icone-btn"
          aria-label="Réglages"
          aria-expanded={reglagesOuverts}
          onClick={onReglages}
        >
          <Icone nom="reglages" />
        </button>
      </div>
      <p className="y-entete-date">{laDate.charAt(0).toUpperCase() + laDate.slice(1)}</p>
      <h1 className="y-entete-titre">
        {humeur === 'soir' ? "Qu'est-ce qui s'est passé aujourd'hui\u202f?" : salut(humeur, nom)}
      </h1>
    </header>
  );
}
