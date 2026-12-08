import { Link } from 'react-router-dom';
import type { Construction } from '../../api/constructions';
import type { Engagement } from '../../api/engagements';
import { libelleJourRelatif } from '../../lib/dates';
import { ouvrirNoter } from '../../lib/evenements';
import Icone from './Icone';
import { couleurFil } from '../../lib/fils';


interface Props {
  construction: Construction;
  index: number;
  engagements: Engagement[];
  derniereTrace: string | null;
  aujourdhui: string;
  /** Affiche le bouton + qui ouvre la feuille Noter réglée sur cette Construction. */
  avecNoter?: boolean;
}

// Une Construction : ce que la personne choisit de faire évoluer. Jamais de
// pourcentage, de compteur ni de jauge — seulement ce à quoi elle s'est
// engagée et la date de sa dernière trace, comme un fait.
export default function CarteConstruction({
  construction: c, index, engagements, derniereTrace, aujourdhui, avecNoter = false,
}: Props) {
  const sousTitre = engagements[0]?.description ?? c.intention ?? null;

  return (
    <article className="y-carte">
      <div className="y-carte-ligne">
        <div className="y-carte-fil" style={{ background: couleurFil(index) }} aria-hidden="true" />
        <div className="y-carte-corps">
          <Link to={`/constructions/${c.id_construction}`} className="y-carte-nom y-title-card">{c.nom}</Link>
          {c.statut === 'en_pause' && <span className="y-statut">En pause</span>}
          {sousTitre && <p className="y-label">{sousTitre}</p>}
          <p className="y-caption">
            {derniereTrace ? `Dernière trace : ${libelleJourRelatif(derniereTrace, aujourdhui).toLowerCase()}` : 'Pas encore de trace'}
          </p>
        </div>
        {avecNoter && (
        <button type="button" className="y-carte-ajout" aria-label={`Noter ce qui s'est passé pour ${c.nom}`} onClick={() => ouvrirNoter(c.id_construction)}>
          <Icone nom="plus" />
        </button>
        )}
      </div>

    </article>
  );
}
