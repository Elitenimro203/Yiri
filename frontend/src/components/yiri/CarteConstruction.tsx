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
  /** Jours (AAAA-MM-JJ) de la semaine en cours où une trace existe : un fait, jamais un score. */
  joursAvecTrace?: string[];
}

const INITIALES = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
function semaineDe(aujourdhui: string): string[] {
  const d = new Date(`${aujourdhui}T12:00:00`);
  const lundi = new Date(d); lundi.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, k) => { const j = new Date(lundi); j.setDate(lundi.getDate() + k); return `${j.getFullYear()}-${String(j.getMonth() + 1).padStart(2, '0')}-${String(j.getDate()).padStart(2, '0')}`; });
}

/** Les sept jours de la semaine : un point plein là où il y a une trace. Un fait, jamais un score. */
export function PointsSemaine({ joursAvecTrace, aujourdhui, couleur }: { joursAvecTrace: string[]; aujourdhui: string; couleur: string }) {
  return (
    <div className="y-semaine-points" aria-label="Cette semaine" role="list">
      {semaineDe(aujourdhui).map((j, k) => {
        const trace = joursAvecTrace.includes(j);
        return (
          <div role="listitem" key={j} className={`y-semaine-point${trace ? ' y-point-plein' : ''}${j === aujourdhui ? ' y-point-ce-jour' : ''}${j > aujourdhui ? ' y-point-avenir' : ''}`} aria-label={`${INITIALES[k]} ${trace ? 'une trace' : 'pas de trace'}`}>
            <span className="y-semaine-point-rond" style={trace ? { background: couleur } : undefined} aria-hidden="true" />
            <span className="y-semaine-point-jour" aria-hidden="true">{INITIALES[k]}</span>
          </div>
        );
      })}
    </div>
  );
}

// Une Construction : ce que la personne choisit de faire évoluer. Jamais de
// pourcentage, de compteur ni de jauge — seulement ce à quoi elle s'est
// engagée et la date de sa dernière trace, comme un fait.
export default function CarteConstruction({
  construction: c, index, engagements, derniereTrace, aujourdhui, avecNoter = false, joursAvecTrace,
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
      {joursAvecTrace && <PointsSemaine joursAvecTrace={joursAvecTrace} aujourdhui={aujourdhui} couleur={couleurFil(index)} />}
    </article>
  );
}
