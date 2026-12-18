import { Link } from 'react-router-dom';
import { useEffect, useState } from 'react';
import Sidebar from '../components/Sidebar';
import { useApparence } from '../design/apparence';
import '../design/yiri-tokens.css';
import '../design/yiri-ui.css';
import { getTrajectory, TrajectoryEvent, TypeEvenement } from '../api/trajectory';
import { Saison, getSaisonActive } from '../api/seasons';
import { Construction, listerConstructions } from '../api/constructions';
import { aujourdhuiLocal } from '../lib/dates';
import { attribuerVoies, voieDe, grouperParSemaine, libelleSemaine, semainesVidesEntre, libelleVide, type Voie } from '../lib/trajectoireFils';
import Icone from '../components/yiri/Icone';

// « Ton chemin ». La Trajectoire montre, met en relation, n'invente pas
// (vision §16) : pas de courbe, pas de total, pas de comparaison. Charte de
// l'expérience : une colonne de dates, la semaine en cours ouverte, les
// autres en bandes à déplier, trois signes seulement (fait, remarqué,
// réfléchi), chaque fil nommé par sa couleur. Un vide est une pause.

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
  action: 'action', observation: 'observation', reflection: 'reflexion', decision: 'reflexion',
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
  if (e.type === 'observation' || e.type === 'reflection' || e.type === 'revisit') return `«\u00a0${e.content.trim().replace(/\n\s*\n/g, "\n")}\u00a0»`;
  return e.content;
}

const JOURS_COURTS = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];
function grouperParJour(evenements: TrajectoryEvent[]): { jour: string; elements: TrajectoryEvent[] }[] {
  const out: { jour: string; elements: TrajectoryEvent[] }[] = [];
  for (const e of evenements) {
    const jour = e.date.slice(0, 10);
    const dernier = out[out.length - 1];
    if (dernier && dernier.jour === jour) dernier.elements.push(e);
    else out.push({ jour, elements: [e] });
  }
  return out;
}
function bornesSemaine(lundi: string): string {
  const [a, m, j] = lundi.split('-').map(Number);
  const debut = new Date(a, m - 1, j);
  const fin = new Date(a, m - 1, j + 6);
  const mois = (d: Date) => d.toLocaleDateString('fr-FR', { month: 'short' });
  return debut.getMonth() === fin.getMonth() ? `${debut.getDate()} → ${fin.getDate()} ${mois(fin)}` : `${debut.getDate()} ${mois(debut)} → ${fin.getDate()} ${mois(fin)}`;
}

function EvenementLigne({ event, voie }: { event: TrajectoryEvent; voie: Voie }) {
  const debut = GLYPHE[event.type] === 'debut';
  const contenu = debut ? null : contenuAffiche(event);
  const citation = event.type === 'observation' || event.type === 'reflection' || event.type === 'revisit';
  // Un début (Construction choisie, Saison) se lit par son nom, pas par son intention.
  const nomDebut = event.construction?.nom ?? event.season?.nom;
  const titre = debut ? `${TYPE_LABELS[event.type]}${nomDebut ? ` : ${nomDebut}` : ''}` : (contenu ?? TYPE_LABELS[event.type]);
  return (
    <li className="y-chemin-trace" style={{ ['--fil' as string]: voie.couleur }}>
      <span className={`y-glyphe y-glyphe-${GLYPHE[event.type]} y-chemin-glyphe`} aria-hidden="true" />
      <div className="y-traj-corps">
        <p className={citation && contenu ? 'y-quote' : 'y-body'}>
          <span className="y-sr">{TYPE_LABELS[event.type]} : </span>
          {titre}
        </p>
        <p className="y-caption y-muted">
          {event.type === 'revisit' && <>{event.title} · </>}
          {contenu && event.type !== 'action' && event.type !== 'observation' && event.type !== 'revisit' && <>{TYPE_LABELS[event.type]} · </>}
          {event.construction && !debut ? event.construction.nom : !debut ? 'Sans Construction' : ''}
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
  const [semainesOuvertes, setSemainesOuvertes] = useState<Set<string>>(new Set());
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
  const semaines = grouperParSemaine(evenements, (e) => e.date.slice(0, 10));
  const basculerSemaine = (lundi: string) => setSemainesOuvertes((prev) => {
    const n = new Set(prev); if (n.has(lundi)) n.delete(lundi); else n.add(lundi); return n;
  });

  return (
    <div style={{ display: 'flex', minHeight: '100vh' }}>
      <Sidebar />
      <main className="page-main yiri" data-zone="construire" data-yiri-theme={apparence.theme} data-yiri-pret={chargement ? "0" : "1"} style={{ flex: 1, width: '100%', padding: 0 }}>
        <div className="y-page">
          <header className="y-entete-page">
            <p className="y-overline">Trajectoire</p>
            <h1 className="y-chemin-titre">Ton chemin</h1>
            <p className="y-body y-muted">Ce qui s'est vraiment passé, semaine après semaine.</p>
            {/* Charte : Réfléchir se propose après trois choses remarquées. */}
            {evenements.filter((e) => e.type === 'observation').length >= 3 && <Link to="/reflections" className="y-lien-carte y-chemin-reflechir">
              <span className="y-body" style={{ fontWeight: 600 }}>Réfléchir à ce que tu as remarqué →</span>
              <span className="y-label y-muted">Comprendre, puis décider. Une question à la fois.</span>
            </Link>}
          </header>

          <div className="y-puces y-puces-defilantes" role="group" aria-label="Filtrer la trajectoire">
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
            <span className="y-glyphe y-glyphe-action" /> fait
            <span className="y-glyphe y-glyphe-observation" /> remarqué
            <span className="y-glyphe y-glyphe-reflexion" /> réfléchi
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
            <div className="y-chemin">
              {semaines.map((sem, i) => {
                const vides = i > 0 ? semainesVidesEntre(semaines[i - 1].lundi, sem.lundi) : 0;
                const titre = libelleSemaine(sem.lundi, aujourdhui);
                const ouverte = i === 0 || semainesOuvertes.has(sem.lundi);
                const noms = [...new Set(sem.elements.map((e) => e.construction?.nom).filter(Boolean))];
                return (
                  <section key={sem.lundi} aria-label={titre} className="y-chemin-semaine">
                    {vides > 0 && <p className="y-chemin-vide">{libelleVide(vides)} · une pause, pas une faute</p>}
                    {i === 0 ? (
                      <h2 className="y-chemin-bande-titre y-chemin-bande-ouverte">{titre === 'Cette semaine' ? titre : bornesSemaine(sem.lundi)}</h2>
                    ) : (
                      <button type="button" className="y-chemin-bande" aria-expanded={ouverte} onClick={() => basculerSemaine(sem.lundi)}>
                        <span className="y-chemin-bande-texte">
                          <span className="y-chemin-bande-titre">{bornesSemaine(sem.lundi)}</span>
                          <span className="y-caption y-muted">{sem.elements.length} trace{sem.elements.length > 1 ? 's' : ''}{noms.length > 0 && ` · ${noms.join(', ')}`}</span>
                        </span>
                        <span className={`y-frise-chevron${ouverte ? ' y-ouvert' : ''}`}><Icone nom="chevron" taille={18} /></span>
                      </button>
                    )}
                    {ouverte && grouperParJour(sem.elements).map((j) => {
                      const [a2, m2, d2] = j.jour.split('-').map(Number);
                      const date = new Date(a2, m2 - 1, d2);
                      return (
                        <div key={j.jour} className="y-chemin-jour">
                          <div className="y-chemin-date" aria-hidden="true"><span className="y-caption y-muted">{JOURS_COURTS[date.getDay()]}</span><span className="y-chemin-date-num">{date.getDate()}</span></div>
                          <ul className="y-chemin-traces" role="list" aria-label={date.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}>
                            {construireLignes(j.elements).map((ligne) => {
                              if (ligne.kind === 'event') {
                                const e = ligne.event;
                                return <EvenementLigne key={`${e.type}-${e.source_type}-${e.source_id}`} event={e} voie={voieDe(voies, e.construction?.id_construction)} />;
                              }
                              const premiere = ligne.actions[0];
                              const voie = voieDe(voies, premiere.construction?.id_construction);
                              const ouvert = groupesOuverts.has(ligne.cle);
                              return (
                                <li key={ligne.cle} className="y-chemin-trace" style={{ ['--fil' as string]: voie.couleur }}>
                                  <span className="y-glyphe y-glyphe-action y-chemin-glyphe" aria-hidden="true" />
                                  <div className="y-traj-corps">
                                    <button type="button" className="y-traj-groupe" aria-expanded={ouvert} onClick={() => basculerGroupe(ligne.cle)}>
                                      {ligne.actions.length} choses faites {ouvert ? '▾' : '▸'}
                                    </button>
                                    <p className="y-caption y-muted">{ligne.constructionNom}</p>
                                    {ouvert && (
                                      <ul className="y-traj-fil" role="list">
                                        {ligne.actions.map((x) => <li key={`${x.source_type}-${x.source_id}`} className="y-body">{contenuAffiche(x) ?? 'Action'}</li>)}
                                      </ul>
                                    )}
                                  </div>
                                </li>
                              );
                            })}
                          </ul>
                        </div>
                      );
                    })}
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
