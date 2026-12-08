import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import SessionTimer from '../components/SessionTimer';
import FilTraces from '../components/yiri/FilTraces';
import { useApparence } from '../design/apparence';
import '../design/yiri-tokens.css';
import '../design/yiri-ui.css';
import {
  Construction, getConstruction, mettreEnPauseConstruction, reprendreConstruction, terminerConstruction, abandonnerConstruction,
} from '../api/constructions';
import { Saison, listerSaisons } from '../api/seasons';
import { Engagement, TypeEngagement, listerEngagements, creerEngagement, modifierEngagement } from '../api/engagements';
import { Action, listerActions } from '../api/actions';
import { Observation, listerObservations } from '../api/observations';
import { Rappel, listRappels } from '../api/notifications';
import { libelleJours } from '../lib/rappels';
import { libelleJourRelatif } from '../lib/dates';
import { ouvrirNoter } from '../lib/evenements';
import Icone from '../components/yiri/Icone';
import {
  Axe, Bilan, EntreeSuivi, PILIER_LABELS, TypeDecision, listProgrammes, listAxes, getGrilleSuivi, listerMesReflexions,
} from '../api/programmes';
import { SessionTravail, getSessionActive } from '../api/sessions';
import { ApiError } from '../api/client';
import { aujourdhuiLocal } from '../lib/dates';
import { construireFil, type DecisionPourFil } from '../lib/traces';
import { LIBELLES_STATUT } from '../lib/constructions';
import { useTraceAjoutee } from '../lib/evenements';

// Une Construction, en portrait (charte de l'expérience) : ce qu'elle est,
// ce que j'accepte de faire, ma dernière remarque, sa place dans ma journée,
// puis son fil. Un seul bouton pour noter : la feuille commune, réglée sur
// elle. Les décisions lourdes sont rangées derrière « ··· ». Statuts sans jugement : abandonner n'est pas
// un échec (vision §20), donc pas de couleur d'alerte.
// La grille Wakati, s'il y en a une, n'est plus modifiable (décision de
// Peniel, Design 2a) : chaque case cochée créait une trace sans date réelle.

const NOMS_JOURS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
const TYPE_DECISION_LABELS: Record<TypeDecision, string> = {
  continuer: 'Continuer', modifier: 'Modifier', reduire: 'Réduire', suspendre: 'Suspendre',
  abandonner: 'Abandonner', approfondir: 'Approfondir', ne_rien_changer: 'Ne rien changer',
};

function axePourSessionTimer(c: Construction, deverrouille: boolean): Axe {
  return {
    id_axe: c.id_construction, nom: c.nom, phase_deverrouillage: null,
    ordre_affichage: c.ordre_affichage, pilier: null, jours_actifs: null, deverrouille,
  };
}

export default function ConstructionDetailPage() {
  const { id } = useParams();
  const idConstruction = Number(id);
  const [apparence] = useApparence();
  const aujourdhui = aujourdhuiLocal();

  const [construction, setConstruction] = useState<Construction | null>(null);
  const [saison, setSaison] = useState<Saison | null>(null);
  const [engagements, setEngagements] = useState<Engagement[]>([]);
  const [actions, setActions] = useState<Action[]>([]);
  const [observations, setObservations] = useState<Observation[]>([]);
  const [reflexions, setReflexions] = useState<Bilan[]>([]);
  const [axeLegacy, setAxeLegacy] = useState<Axe | null>(null);
  const [grille, setGrille] = useState<EntreeSuivi[]>([]);
  const [semaineLegacy, setSemaineLegacy] = useState<number | null>(null);
  const [sessionActive, setSessionActive] = useState<SessionTravail | null>(null);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, setEnCours] = useState(false);

  const [rappels, setRappels] = useState<Rappel[]>([]);
  const [menuOuvert, setMenuOuvert] = useState(false);

  // Nouvel Engagement
  const [formEngagement, setFormEngagement] = useState(false);
  const [descEngagement, setDescEngagement] = useState('');
  const [typeEngagement, setTypeEngagement] = useState<TypeEngagement>('recurrent');
  const [debutEngagement, setDebutEngagement] = useState(aujourdhui);

  const chargerTraces = useCallback(async () => {
    const [a, o, r] = await Promise.all([
      listerActions({ axeId: idConstruction }).catch(() => [] as Action[]),
      listerObservations({ axeId: idConstruction }).catch(() => [] as Observation[]),
      listerMesReflexions().catch(() => [] as Bilan[]),
    ]);
    setActions(a);
    setObservations(o);
    setReflexions(r.filter((b) => b.id_axe === idConstruction));
  }, [idConstruction]);

  useTraceAjoutee(() => { chargerTraces().catch(() => {}); });

  useEffect(() => {
    async function charger() {
      const c = await getConstruction(idConstruction);
      setConstruction(c);
      const [eng, saisons] = await Promise.all([
        listerEngagements(idConstruction).catch(() => [] as Engagement[]),
        listerSaisons().catch(() => [] as Saison[]),
        chargerTraces(),
      ]);
      setEngagements(eng);
      listRappels().then((r) => setRappels(r.filter((x) => x.id_axe === idConstruction && x.actif))).catch(() => {});
      setSaison(saisons.find((s) => s.id_saison === c.id_saison) ?? null);
      getSessionActive().then(setSessionActive).catch(() => {});

      // Historique Wakati, en lecture seule : seulement si cette
      // Construction est un ancien Axe avec une vraie grille hebdomadaire.
      try {
        const progs = await listProgrammes();
        const actif = progs.find((p) => p.statut === 'actif' && p.id_programme === c.id_saison);
        if (actif) {
          const axes = await listAxes(actif.id_programme);
          const axe = axes.find((x) => x.id_axe === idConstruction && x.pilier !== null) ?? null;
          if (axe) {
            setAxeLegacy(axe);
            setSemaineLegacy(actif.semaine_courante);
            setGrille((await getGrilleSuivi(actif.id_programme, actif.semaine_courante)).filter((e) => e.id_axe === idConstruction));
          }
        }
      } catch {
        /* l'historique Wakati est facultatif */
      }
    }
    charger()
      .catch(() => setErreur('Impossible de charger cette Construction.'))
      .finally(() => setChargement(false));
  }, [idConstruction, chargerTraces]);

  async function changerStatut(action: (id: number) => Promise<Construction>) {
    setEnCours(true);
    setMenuOuvert(false);
    try {
      setConstruction(await action(idConstruction));
    } catch (e) {
      setErreur(e instanceof ApiError ? e.detail : 'Impossible de changer le statut.');
    } finally {
      setEnCours(false);
    }
  }

  async function ajouterEngagement() {
    if (!descEngagement.trim()) return;
    setEnCours(true);
    try {
      const e = await creerEngagement(idConstruction, { description: descEngagement.trim(), type: typeEngagement, date_debut: debutEngagement });
      setEngagements((prev) => [...prev, e]);
      setDescEngagement('');
      setFormEngagement(false);
    } catch (e) {
      setErreur(e instanceof ApiError ? e.detail : "Impossible d'ajouter l'engagement.");
    } finally {
      setEnCours(false);
    }
  }

  async function basculerEngagement(e: Engagement) {
    try {
      const maj = await modifierEngagement(e.id_engagement, { actif: !e.actif });
      setEngagements((prev) => prev.map((x) => (x.id_engagement === maj.id_engagement ? maj : x)));
    } catch {
      setErreur("Impossible de modifier l'engagement.");
    }
  }

  const statut = construction?.statut ?? 'active';
  const decisions: DecisionPourFil[] = reflexions.flatMap((b) =>
    b.type_decision
      ? [{ id: b.id_bilan, dateCreation: b.date_creation, libelle: TYPE_DECISION_LABELS[b.type_decision], remarque: b.remarque, idConstruction: b.id_axe }]
      : [],
  );
  const fil = construireFil(actions, observations, decisions, 30);
  const engagementsActifs = engagements.filter((e) => e.actif);
  const derniereRemarque = [...observations].sort((a, b) => b.date_creation.localeCompare(a.date_creation))[0] ?? null;
  const dates = [...actions.map((a) => a.date_action), ...observations.map((o) => o.date_creation)].filter(Boolean).map((d) => String(d).slice(0, 10)).sort();
  const derniereDate = dates.length ? dates[dates.length - 1] : null;

  return (
    <div style={{ display: 'flex', minHeight: '100vh' }}>
      <Sidebar />
      <main className="page-main yiri" data-yiri-theme={apparence.theme} data-yiri-pret={chargement ? "0" : "1"} style={{ flex: 1, width: '100%', padding: 0 }}>
        <div className="y-page">
          <div className="y-portrait-barre">
            <Link to="/constructions" className="y-retour">‹ Construire</Link>
            {construction && (
              <button type="button" className="y-portrait-menu" aria-label={`Ta relation avec ${construction.nom}`} aria-haspopup="dialog" onClick={() => setMenuOuvert(true)}>···</button>
            )}
          </div>

          {chargement && <p className="y-muted">Chargement…</p>}
          {erreur && <p className="y-erreur" role="alert">{erreur}</p>}

          {construction && (
            <>
              <header className="y-portrait-entete">
                <span className="y-portrait-pastille">
                  {saison ? `Saison · ${saison.nom}` : 'Hors Saison'}
                  {axeLegacy?.pilier && ` · ${PILIER_LABELS[axeLegacy.pilier]}`}
                  {statut !== 'active' && ` · ${LIBELLES_STATUT[statut]}`}
                </span>
                <h1 className="y-portrait-nom">{construction.nom}</h1>
                <p className="y-body y-muted">
                  {construction.date_creation ? `Depuis le ${new Date(construction.date_creation).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}` : 'Ta Construction'}
                  {derniereDate && ` · dernière trace ${libelleJourRelatif(derniereDate, aujourdhui).toLowerCase()}`}
                </p>
                {construction.intention && <p className="y-body">{construction.intention}</p>}
              </header>

              <div className="y-tuiles">
                <a href="#titre-engagements" className="y-tuile y-tuile-sombre y-tuile-large">
                  <span className="y-caption">Ce que tu acceptes de faire</span>
                  <span className="y-tuile-texte">{engagementsActifs[0]?.description ?? 'Rien de précis. Y prêter attention suffit aussi.'}</span>
                  {engagementsActifs.length > 1 && <span className="y-caption">+ {engagementsActifs.length - 1} autre{engagementsActifs.length > 2 ? 's' : ''}</span>}
                </a>
                <div className="y-tuile y-tuile-accent">
                  <span className="y-caption y-muted">Ta dernière remarque</span>
                  {derniereRemarque
                    ? <><span className="y-quote">« {derniereRemarque.contenu} »</span><span className="y-caption y-muted">{libelleJourRelatif(derniereRemarque.date_creation.slice(0, 10), aujourdhui)}</span></>
                    : <span className="y-label y-muted">Pas encore de remarque. Note ce que tu observes en la pratiquant.</span>}
                </div>
                <Link to="/reminders" className="y-tuile">
                  <span className="y-caption y-muted">Dans ta journée</span>
                  {rappels.length > 0
                    ? <><span className="y-tuile-heure">{rappels[0].heure.slice(0, 5)}</span><span className="y-label">{libelleJours(rappels[0].jours_actifs)}</span>{rappels.length > 1 && <span className="y-caption y-muted">+ {rappels.length - 1} bloc{rappels.length > 2 ? 's' : ''}</span>}</>
                    : <span className="y-label">Aucun bloc pour l'instant. Lui donner une place →</span>}
                </Link>
              </div>

              {/* ---- Fil ---- */}
              <section className="y-section" aria-labelledby="titre-fil-c">
                <h2 id="titre-fil-c" className="y-overline y-muted">Son fil</h2>
                <FilTraces traces={fil} aujourdhui={aujourdhui} />
              </section>

              {/* ---- Engagements ---- */}
              <section className="y-section" aria-labelledby="titre-engagements">
                <div className="y-section-head">
                  <h2 id="titre-engagements" className="y-overline">Ce que tu acceptes de faire</h2>
                  <button type="button" className="y-btn y-btn-texte" onClick={() => setFormEngagement((v) => !v)} aria-expanded={formEngagement}>
                    {formEngagement ? 'Annuler' : '+ Engagement'}
                  </button>
                </div>
                {formEngagement && (
                  <div className="y-carte-saison">
                    <label className="y-section">
                      <span className="y-label y-muted">Ce que tu acceptes concrètement de faire</span>
                      <textarea className="y-champ y-champ-zone" value={descEngagement} onChange={(e) => setDescEngagement(e.target.value)} placeholder="Ex. 20 min de conversation, 3 fois par semaine" autoFocus />
                    </label>
                    <div className="y-form-ligne">
                      <label>
                        <span className="y-sr">Type</span>
                        <select className="y-champ y-champ-petit" value={typeEngagement} onChange={(e) => setTypeEngagement(e.target.value as TypeEngagement)}>
                          <option value="recurrent">Récurrent</option>
                          <option value="ponctuel">Ponctuel</option>
                        </select>
                      </label>
                      <label>
                        <span className="y-sr">À partir du</span>
                        <input className="y-champ y-champ-petit" type="date" value={debutEngagement} onChange={(e) => setDebutEngagement(e.target.value)} />
                      </label>
                    </div>
                    <p className="y-caption y-muted">Tu pourras le suspendre ou le reprendre à tout moment.</p>
                    <div><button type="button" className="y-btn y-btn-principal" onClick={ajouterEngagement} disabled={enCours || !descEngagement.trim()}>Ajouter</button></div>
                  </div>
                )}
                {engagements.length === 0 && !formEngagement && (
                  <p className="y-label y-muted">Pas d'engagement précis. C'est possible aussi : juste y prêter attention.</p>
                )}
                {engagements.length > 0 && (
                  <ul role="list" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
                    {engagements.map((e) => (
                      <li key={e.id_engagement} className="y-engagement" data-actif={e.actif}>
                        <div>
                          <p className="y-body">{e.description}</p>
                          <p className="y-caption y-muted">
                            {e.type === 'recurrent' ? 'Récurrent' : 'Ponctuel'}
                            {!e.actif && ' · suspendu'}
                          </p>
                        </div>
                        <button type="button" className="y-btn y-btn-secondaire" onClick={() => basculerEngagement(e)}>
                          {e.actif ? 'Suspendre' : 'Reprendre'}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              {/* ---- Sessions ---- */}
              <details className="y-details">
                <summary>Chronomètre</summary>
                <SessionTimer
                  axe={axePourSessionTimer(construction, statut !== 'abandonnee' && statut !== 'terminee')}
                  sessionActive={sessionActive}
                  onChange={setSessionActive}
                  onError={setErreur}
                />
              </details>

              {/* Un seul chemin pour noter : la feuille commune, réglée sur cette Construction. */}
              {statut !== 'terminee' && statut !== 'abandonnee' && (
                <div className="y-ancre-maintenant y-ancre-bandeau">
                  <button type="button" className="y-btn y-btn-principal y-portrait-noter" onClick={() => ouvrirNoter(idConstruction)}>
                    <Icone nom="plus" /> Noter pour {construction.nom}
                  </button>
                </div>
              )}

              {/* ---- Historique Wakati (lecture seule) ---- */}
              {axeLegacy && (
                <details className="y-details">
                  <summary>Historique Wakati</summary>
                  <div className="y-section">
                    <p className="y-caption y-muted">
                      Ancienne grille de la semaine {semaineLegacy}, conservée en lecture seule. Pour noter ce qui se passe, utilise le bouton « Noter ».
                    </p>
                    <div className="y-grille">
                      {NOMS_JOURS.map((nom, i) => {
                        const coche = grille.some((e) => e.jour === i && e.coche);
                        return (
                          <div key={nom} className="y-grille-jour" data-coche={coche}>
                            <span>{nom}</span>
                            <span aria-label={coche ? 'cochée' : 'non cochée'}>{coche ? '✓' : '·'}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </details>
              )}
            </>
          )}
          {construction && menuOuvert && (
            <div className="y-voile" onClick={() => setMenuOuvert(false)}>
              <section className="y-feuille y-portrait-feuille" role="dialog" aria-modal="true" aria-label={`Ta relation avec ${construction.nom}`} onClick={(ev) => ev.stopPropagation()}>
                <div className="y-feuille-poignee" aria-hidden="true" />
                <h2 className="y-title-card">Ta relation avec {construction.nom}</h2>
                {statut === 'active' && <button type="button" autoFocus className="y-choix-statut" disabled={enCours} onClick={() => changerStatut(mettreEnPauseConstruction)}><span>Mettre en pause</span><span className="y-caption y-muted">Elle sort de ta journée. Tu la reprends quand tu veux.</span></button>}
                {statut !== 'active' && <button type="button" autoFocus className="y-choix-statut" disabled={enCours} onClick={() => changerStatut(reprendreConstruction)}><span>Reprendre</span><span className="y-caption y-muted">Elle revient parmi ce que tu fais évoluer.</span></button>}
                {statut !== 'terminee' && <button type="button" className="y-choix-statut" disabled={enCours} onClick={() => changerStatut(terminerConstruction)}><span>Terminer</span><span className="y-caption y-muted">Tu as obtenu ce que tu cherchais.</span></button>}
                {statut !== 'abandonnee' && <button type="button" className="y-choix-statut y-choix-grave" disabled={enCours} onClick={() => changerStatut(abandonnerConstruction)}><span>Abandonner</span><span className="y-caption y-muted">Ce peut être une décision juste. Rien n'est effacé.</span></button>}
                <button type="button" className="y-btn y-btn-texte" onClick={() => setMenuOuvert(false)}>Fermer</button>
              </section>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
