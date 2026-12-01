import { Link } from 'react-router-dom';
import type { Saison } from '../../api/seasons';
import type { Construction } from '../../api/constructions';
import type { Action } from '../../api/actions';
import type { Observation } from '../../api/observations';
import { attribuerVoies } from '../../lib/trajectoireFils';
import { position } from '../../lib/finDeSaison';

// La Saison qui avance, en une bande : un fil par Construction, une perle
// par action, du début de la Saison à aujourd'hui. Rien à atteindre, aucune
// jauge : on voit simplement où les points sont tombés. Touche → la Saison.
export default function MiniSaison({ saison, constructions, actions, observations, aujourdhui }: {
  saison: Saison; constructions: Construction[]; actions: Action[]; observations: Observation[]; aujourdhui: string;
}) {
  const voies = [...attribuerVoies(constructions).entries()].sort((a, b) => a[1].voie - b[1].voie);
  const debut = saison.date_debut.slice(0, 10);
  if (voies.length === 0 || debut >= aujourdhui) return null;
  const dansSaison = (jour: string) => jour >= debut && jour <= aujourdhui;
  return (
    <Link to={`/saison/${saison.id_saison}`} className="y-mini-saison" aria-label={`Voir la Saison ${saison.nom}, fil par fil`}>
      {voies.map(([id, v]) => (
        <span key={id} className="y-mini-fil" style={{ ['--fil' as string]: v.couleur }} aria-hidden="true">
          <span className="y-mini-trait" />
          {actions.filter((a) => a.id_axe === id && a.date_action && dansSaison(a.date_action.slice(0, 10))).map((a) => (
            <span key={`a${a.id_entree}`} className="y-mini-perle" style={{ left: `${position(a.date_action!.slice(0, 10), debut, aujourdhui) * 100}%` }} />
          ))}
          {observations.filter((o) => o.id_axe === id && dansSaison(o.date_creation.slice(0, 10))).map((o) => (
            <span key={`o${o.id_observation}`} className="y-mini-anneau" style={{ left: `${position(o.date_creation.slice(0, 10), debut, aujourdhui) * 100}%` }} />
          ))}
        </span>
      ))}
    </Link>
  );
}
