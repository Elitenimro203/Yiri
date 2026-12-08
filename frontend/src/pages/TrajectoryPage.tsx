import { Link } from 'react-router-dom';
import { useEffect, useState } from 'react';
import Sidebar from '../components/Sidebar';
import { useApparence } from '../design/apparence';
import '../design/yiri-tokens.css';
import '../design/yiri-ui.css';
import { getTrajectory, TrajectoryEvent, TypeEvenement } from '../api/trajectory';
import { Saison, getSaisonActive } from '../api/seasons';
import { Construction, listerConstructions } from '../api/constructions';
import { aujourdhuiLocal, libelleJourRelatif } from '../lib/dates';
import { attribuerVoies, voieDe, grouperParSemaine, libelleSemaine, semainesVidesEntre, libelleVide, type Voie } from '../lib/trajectoireFils';

// « Ton chemin, fil à fil ». La Trajectoire montre, met en relation,
// n'invente pas (vision §16) : pas de courbe, pas de total, pas de
// comparaison. Chaque Construction a sa voie verticale (les trois premières
// ouvertes ; les autres et les traces libres partagent la voie neutre), les
// traces s'y posent, regroupées par semaine. Un vide est dit tel quel.

const TYPE_LABELS: Record<TypeEvenement, string> = {
  season_started: 'Saison commencée',
  season_ended: 'Saison terminée',
  construction_created: 'Construction choisie',
  action: 'Action',
  observation: 'Observation',
  reflection: 'Réflexion',
  decision: 'Décision',
  revisit: 'Relue',
};

// Symbole par type : point plein = Action, anneau = Observation, losange =
// Réflexion, trait = Décision, carré = début (Construction, Saison).
const GLYPHE: Record<TypeEvenement, string> = {
  action: 'action', observation: 'observation', reflection: 'reflexion', decision: 'decision',
  construction_created: 'debut', season_started: 'debut', season_ended: 'debut', revisit: 'observation',
};

const DECISION_LABELS: Record<string, string> = {
  continuer: 'Continuer', modifier: 'Modifier', reduire: 'Réduire', suspendre: 'Suspendre',
  abandonner: 'Abandonner', approfondir: 'Approfondir', ne_rien_changer: 'Ne rien changer',
};

type Filtre = 'tout' | 'saison' | number; // number = id_construction

type Ligne =
  | { kind: 'event'; event: TrajectoryEvent }
  | { kind: 'action_group'; cle: string; constructionNom: string; actions: TrajectoryEvent[] };

// Regroupe uniquement des Actions ADJACENTES de la même Construction, dans
// une même journée. Rien n'est caché : chaque Action reste dépliable.
function construireLignes(evenements: TrajectoryEvent[]): Ligne[] {
  const lignes: Ligne[] = [];
  let i = 0;
  while (i < evenements.length) {
    const e = evenements[i];
    if (e.type === 'action' && e.construction) {
      const id = e.construction.id_construction;
      let j = i;
      const groupe: TrajectoryEvent[] = [];
      const jour = e.date.slice(0, 10);
      while (j < evenements.length && evenements[j].type === 'action' && evenements[j].construction?.id_construction === id && evenements[j].date.slice(0, 10) === jour) {
        groupe.push(evenements[j]);
        j++;
      }
      if (groupe.length >= 2) lignes.push({ kind: 'action_group', cle: `${id}-${e.source_id}`, constructionNom: e.construction.nom, actions: groupe });
      else lignes.push({ kind: 'event', event: e });
      i = j;
    } else {
      lignes.push({ kind: 'event', event: e });
      i++;
    }
  }
  return lignes;
}

function contenuAffiche(e: TrajectoryEvent): string | null {
  if (!e.content) return null;
  if (e.type === 'decision') return DECISION_LABELS[e.content] ?? e.content;
  if (e.type === 'observation' || e.type === 'reflection' || e.type === 'revisit') return `« ${e.content.trim().replace(/\n\s*\n/g, "\n")} »`;
  return e.content;
}

const PAS_VOIE = 20;
const xVoie = (v: number) => 8 + v * PAS_VOIE;
const styleVoie = (v: Voie) => ({ ['--voie-x' as string]: `${xVoie(v.voie)}px`, ['--fil' as string]: v.couleur });

function EvenementLigne({ event, voie, jour }: { event: TrajectoryEvent; voie: Voie; jour: string }) {
  const debut = GLYPHE[event.type] === 'debut';
  const contenu = debut ? null : contenuAffiche(event);
  const citation = event.type === 'observation' || event.type === 'reflection' || event.type === 'revisit';
  // Un début (Construction choisie, Saison) se lit par son nom, pas par son intention.
  const nomDebut = event.construction?.nom ?? event.season?.nom;
  const titre = debut ? `${TYPE_LABELS[event.type]}${nomDebut ? ` : ${nomDebut}` : ''}` : (contenu ?? TYPE_LABELS[event.type]);
  return (
    <li className="y-fils-ligne" style={styleVoie(voie)}>
      <span className={`y-glyphe y-glyphe-${GLYPHE[event.type]} y-fils-glyphe`} aria-hidden="true" />
      <div className="y-traj-corps">
        <p className={citation && contenu ? 'y-quote' : 'y-body'}>
          <span className="y-sr">{TYPE_LABELS[event.type]} : </span>
          {titre}
        </p>
        <p className="y-caption y-muted">
          {event.type === 'revisit' && <>{event.title} · </>}
          {contenu && event.type !== 'action' && event.type !== 'observation' && event.type !== 'revisit' && <>{TYPE_LABELS[event.type]} · </>}
          {event.construction && !debut && <>{event.construction.nom} · </>}
          {jour}
        </p>
      </div>
    </li>
  );
}

export default function TrajectoryPage() {
  const [apparence] = useApparence();
  const aujourdhui = aujourdhuiLocal();
  const [evenements, setEvenements] = useState<TrajectoryEvent[]>([]);
  const [saisonActive, setSaisonActive] = useState<Saison | null>(null);
  const [constructions, setConstructions] = useState<Construction[]>([]);
  const [filtre, setFiltre] = useState<Filtre>('tout');
  const [groupesOuverts, setGroupesOuverts] = useState<Set<string>>(new Set());
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([getSaisonActive().catch(() => null), listerConstructions().catch(() => [] as Construction[])])
      .then(([saison, liste]) => {
        setSaisonActive(saison);
        setConstructions(liste);
      });
  }, []);

  useEffect(() => {
    setChargement(true);
    const params =
      filtre === 'saison' && saisonActive ? { seasonId: saisonActive.id_saison, limit: 200 }
      : typeof filtre === 'number' ? { constructionId: filtre, limit: 200 }
      : { limit: 200 };
    getTrajectory(params)
      .then((page) => { setEvenements(page.items); setErreur(null); })
      .catch(() => setErreur('Impossible de charger ta trajectoire.'))
      .finally(() => setChargement(false));
  }, [filtre, saisonActive]);

  function basculerGroupe(cle: string) {
    setGroupesOuverts((prev) => {
      const suivant = new Set(prev);
      if (suivant.has(cle)) suivant.delete(cle);
      else suivant.add(cle);
      return suivant;
    });
  }

  const voies = attribuerVoies(constructions);
  const nbVoies = voies.size;
  const semaines = grouperParSemaine(evenements, (e) => e.date.slice(0, 10));
  const largeurVoies = xVoie(nbVoies) + 22;

  return (
    <div style={{ display: 'flex', minHeight: '100vh' }}>
      <Sidebar />
      <main className="page-main yiri" data-yiri-theme={apparence.theme} data-yiri-pret={chargement ? "0" : "1"} style={{ flex: 1, width: '100%', padding: 0 }}>
        <div className="y-page">
          <header className="y-entete-page">
            <p className="y-overline">Trajectoire</p>
            <h1 className="y-question">Ton chemin, fil à fil</h1>
            <Link to="/reflections" className="y-lien-carte y-chemin-reflechir">
              <span className="y-body" style={{ fontWeight: 600 }}>Réfléchir à ce que tu as remarqué →</span>
              <span className="y-label y-muted">Comprendre, puis décider. Une question à la fois.</span>
            </Link>
            <p className="y-body y-muted">Chaque fil est une chose que tu fais évoluer. Les points sont ce qui s'est réellement passé ; le sens, c'est toi qui le construis.</p>
          </header>

          <div className="y-puces" role="group" aria-label="Filtrer la trajectoire">
            <button type="button" className="y-puce" aria-pressed={filtre === 'tout'} onClick={() => setFiltre('tout')}>Tout</button>
            {saisonActive && (
              <button type="button" className="y-puce" aria-pressed={filtre === 'saison'} onClick={() => setFiltre('saison')}>
                Saison · {saisonActive.nom}
              </button>
            )}
            {constructions.map((c) => (
              <button
                key={c.id_construction}
                type="button"
                className="y-puce"
                aria-pressed={filtre === c.id_construction}
                onClick={() => setFiltre(c.id_construction)}
              >
                <span className="y-fils-pastille" style={{ background: voieDe(voies, c.id_construction).couleur }} aria-hidden="true" />
                {c.nom}
              </button>
            ))}
          </div>

          <p className="y-caption y-muted y-traj-legende" aria-hidden="true">
            <span className="y-glyphe y-glyphe-action" /> Action
            <span className="y-glyphe y-glyphe-observation" /> Observation
            <span className="y-glyphe y-glyphe-reflexion" /> Réflexion
            <span className="y-glyphe y-glyphe-decision" /> Décision
            <span className="y-glyphe y-glyphe-debut" /> Début
          </p>

          {chargement && <p className="y-muted">Chargement…</p>}
          {erreur && <p className="y-erreur" role="alert">{erreur}</p>}

          {!chargement && !erreur && evenements.length === 0 && (
            <div className="y-section">
              <div className="y-fil-attente" aria-hidden="true" />
              <p className="y-label y-muted">
                Rien à montrer pour l'instant. Ta trajectoire commencera à ta première trace : une action, une observation, une réflexion.
              </p>
            </div>
          )}

          {!chargement && evenements.length > 0 && (
            <div className="y-fils" style={{ ['--largeur-voies' as string]: `${largeurVoies}px` }}>
              {Array.from({ length: nbVoies + 1 }, (_, v) => (
                <span
                  key={v}
                  className={`y-fils-voie${v === 0 ? ' y-fils-voie-neutre' : ''}`}
                  style={styleVoie(v === 0 ? voieDe(voies, null) : [...voies.values()].find((x) => x.voie === v)!)}
                  aria-hidden="true"
                />
              ))}
              {semaines.map((sem, i) => {
                const vides = i > 0 ? semainesVidesEntre(semaines[i - 1].lundi, sem.lundi) : 0;
                const titre = libelleSemaine(sem.lundi, aujourdhui);
                return (
                  <section key={sem.lundi} aria-label={titre}>
                    {vides > 0 && <p className="y-caption y-muted y-fils-vide">{libelleVide(vides)}</p>}
                    <h2 className="y-overline y-muted y-fils-semaine">{titre}</h2>
                    <ul className="y-fils-liste" role="list">
                      {construireLignes(sem.elements).map((ligne) => {
                        if (ligne.kind === 'event') {
                          const e = ligne.event;
                          return <EvenementLigne key={`${e.type}-${e.source_type}-${e.source_id}`} event={e} voie={voieDe(voies, e.construction?.id_construction)} jour={libelleJourRelatif(e.date.slice(0, 10), aujourdhui)} />;
                        }
                        const premiere = ligne.actions[0];
                        const voie = voieDe(voies, premiere.construction?.id_construction);
                        const jour = libelleJourRelatif(premiere.date.slice(0, 10), aujourdhui);
                        const ouvert = groupesOuverts.has(ligne.cle);
                        return (
                          <li key={ligne.cle} className="y-fils-ligne" style={styleVoie(voie)}>
                            <span className="y-glyphe y-glyphe-action y-fils-glyphe" aria-hidden="true" />
                            <div className="y-traj-corps">
                              <button type="button" className="y-traj-groupe" aria-expanded={ouvert} onClick={() => basculerGroupe(ligne.cle)}>
                                {ligne.actions.length} actions {ouvert ? '▾' : '▸'}
                              </button>
                              <p className="y-caption y-muted">{ligne.constructionNom} · {jour}</p>
                              {ouvert && (
                                <ul className="y-traj-fil" role="list">
                                  {ligne.actions.map((a) => (
                                    <li key={`${a.source_type}-${a.source_id}`} className="y-body">{contenuAffiche(a) ?? 'Action'}</li>
                                  ))}
                                </ul>
                              )}
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                );
              })}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
