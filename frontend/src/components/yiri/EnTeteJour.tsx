import { Link } from 'react-router-dom';
import type { Intensite } from '../../design/apparence';
import Icone from './Icone';
import type { Moment } from '../../lib/moment';

interface Props {
  date: Date;
  intensite: Intensite;
  saison: { nom: string } | null;
  reglagesOuverts: boolean;
  onReglages: () => void;
  moment?: Moment;
}

// Le jour en très grand (Fraunces 300) et la question centrale. En intensité
// Affirmée, l'en-tête se pose sur un bloc de la couleur d'accent.
// Le soir, la question change et le haut de page prend une teinte de crépuscule.
export default function EnTeteJour({ date, intensite, saison, reglagesOuverts, onReglages, moment = 'matin' }: Props) {
  const jourSemaine = date.toLocaleDateString('fr-FR', { weekday: 'long' });
  const mois = date.toLocaleDateString('fr-FR', { month: 'long' });

  return (
    <header className="y-entete" data-intensite={intensite} data-moment={moment}>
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
      <div className="y-entete-jour">
        <p className="y-numeral-day">{date.getDate()}</p>
        <p className="y-entete-mois">
          <strong>{jourSemaine}</strong>
          <br />
          {mois}
        </p>
      </div>
      <h1 className="y-question">
        {moment === 'soir' ? "Qu'est-ce qui s'est passé aujourd'hui\u202f?" : "Qu'est-ce qui mérite ton attention aujourd'hui\u202f?"}
      </h1>
    </header>
  );
}
