import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import { useApparence } from '../design/apparence';
import '../design/yiri-tokens.css';
import '../design/yiri-ui.css';
import { Saison, getSaison } from '../api/seasons';
import { Construction, listerConstructions } from '../api/constructions';
import { TrajectoryEvent, getTrajectory } from '../api/trajectory';
import { Bilan, TypeDecision, creerReflexion, listerMesReflexions } from '../api/programmes';
import { ApiError } from '../api/client';
import { aujourdhuiLocal } from '../lib/dates';
import TempsDeSaison from '../components/yiri/TempsDeSaison';
import { enseignement, filsDeLaSaison, nombreDeSemaines, position } from '../lib/finDeSaison';

// Fin de Saison, fil par fil : la Saison entière sur ses fils, ta phrase
// pour la retenir, et ce que chaque Construction t'a appris — avec tes
// propres mots. Les vides sont des pauses, pas des fautes.

const SUITE: { valeur: TypeDecision; libelle: string }[] = [
  { valeur: 'continuer', libelle: 'Je continue sur cette lancée' },
  { valeur: 'modifier', libelle: "J'ajuste pour la suite" },
  { valeur: 'suspendre', libelle: 'Je fais une pause' },
];

async function toutesLesTraces(from: string, to: string): Promise<TrajectoryEvent[]> {
  const items: TrajectoryEvent[] = [];
  for (let offset = 0; offset < 2000; offset += 200) {
    const page = await getTrajectory({ from, to, limit: 200, offset });
    items.push(...page.items);
    if (items.length >= page.total || page.items.length === 0) break;
  }
  return items;
}

export default function SaisonPage() {
  const { id } = useParams();
  const [apparence] = useApparence();
  const aujourdhui = aujourdhuiLocal();
  const [saison, setSaison] = useState<Saison | null>(null);
  const [evenements, setEvenements] = useState<TrajectoryEvent[]>([]);
  const [constructions, setConstructions] = useState<Construction[]>([]);
  const [retenu, setRetenu] = useState<Bilan | null>(null);
  const [phrase, setPhrase] = useState('');
  const [suite, setSuite] = useState<TypeDecision | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const [pret, setPret] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    const idSaison = Number(id);
    getSaison(idSaison)
      .then(async (s) => {
        setSaison(s);
        const [evs, cs, refl] = await Promise.all([
          toutesLesTraces(s.date_debut, s.date_fin ?? aujourdhui).catch(() => [] as TrajectoryEvent[]),
          listerConstructions().catch(() => [] as Construction[]),
          listerMesReflexions().catch(() => [] as Bilan[]),
        ]);
        setEvenements(evs);
        setConstructions(cs);
        setRetenu(refl.find((b) => b.id_programme === idSaison && b.semaine == null) ?? null);
      })
      .catch(() => setErreur('Saison introuvable.'))
      .finally(() => setPret(true));
  }, [id, aujourdhui]);

  async function garder() {
    if (!saison || !phrase.trim() || !suite) return;
    setEnvoi(true);
    setErreur(null);
    try {
      const b = await creerReflexion({ id_programme: saison.id_saison, semaine: null, id_axe: null, remarque: phrase.trim(), comprehension: null, type_decision: suite });
      setRetenu(b);
    } catch (err) {
      setErreur(err instanceof ApiError ? err.detail : "Impossible d'enregistrer. Réessaie dans un instant.");
    } finally {
      setEnvoi(false);
    }
  }

  const terminee = saison?.statut !== 'actif';
  // En cours, la Saison s'étend jusqu'à aujourd'hui ; sa fin prévue n'est qu'un repère.
  const fin = terminee ? saison?.date_fin ?? aujourdhui : aujourdhui;
  const finPrevue = !terminee && saison?.date_fin ? saison.date_fin.slice(0, 10) : null;
  const ordre = new Map(constructions.map((c) => [c.id_construction, c.ordre_affichage]));
  const fils = filsDeLaSaison(evenements, ordre);
  const court = (jour: string) => new Date(`${jour}T12:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });

  return (
    <div style={{ display: 'flex', minHeight: '100vh' }}>
      <Sidebar />
      <main className="page-main yiri" data-zone="construire" data-yiri-theme={apparence.theme} data-yiri-pret={pret ? '1' : '0'} style={{ flex: 1, width: '100%', padding: 0 }}>
        <div className="y-page">
          {!pret && <p className="y-muted">Chargement…</p>}
          {erreur && <p className="y-erreur" role="alert">{erreur}</p>}

          {saison && (
            <>
              <header className="y-entete-page">
                <div className="y-saison-haut">
                  <p className="y-overline">{terminee ? 'Fin de Saison' : 'Saison en cours'}</p>
                  <span className="y-caption y-muted">
                    {nombreDeSemaines(saison.date_debut, fin)} semaines{finPrevue ? ` · jusqu'au ${court(finPrevue)}` : ''}
                  </span>
                </div>
                <h1 className="y-saison-titre">{saison.nom}</h1>
                <p className="y-body y-muted">Voici ta Saison entière, fil par fil. Les vides sont des pauses, pas des fautes.</p>
                {!terminee && <TempsDeSaison debut={saison.date_debut} fin={finPrevue} aujourdhui={aujourdhui} />}
              </header>

              {fils.length > 0 ? (
                <div className="y-saison-fils" role="img" aria-label={`La Saison sur ses fils, du ${court(saison.date_debut)} au ${court(fin)}`}>
                  {fils.map((f) => (
                    <div key={f.idConstruction} className="y-saison-fil" style={{ ['--fil' as string]: f.couleur }}>
                      <span className="y-caption y-muted">{f.nom}</span>
                      <div className="y-saison-piste">
                        <span className="y-saison-trait" />
                        {evenements
                          .filter((e) => e.construction?.id_construction === f.idConstruction && (e.type === 'action' || e.type === 'observation'))
                          .map((e) => (
                            <span
                              key={`${e.source_type}-${e.source_id}`}
                              className={e.type === 'action' ? 'y-saison-perle' : 'y-saison-anneau'}
                              style={{ left: `${position(e.date.slice(0, 10), saison.date_debut, fin) * 100}%` }}
                            />
                          ))}
                      </div>
                    </div>
                  ))}
                  <div className="y-saison-dates y-caption y-muted"><span>{court(saison.date_debut)}</span><span>{terminee ? court(fin) : "aujourd'hui"}</span></div>
                </div>
              ) : (
                <p className="y-label y-muted">Aucune trace rattachée à une Construction pendant cette Saison.</p>
              )}

              {terminee && retenu && (
                <section className="y-carte-note" aria-label="Ce que tu retiens de cette Saison">
                  <p className="y-caption y-muted">Ce que tu retiens de cette Saison</p>
                  <p className="y-saison-retenu">«&nbsp;{retenu.remarque}&nbsp;»</p>
                </section>
              )}
              {terminee && !retenu && (
                <section className="y-carte-note" aria-labelledby="titre-retenir">
                  <h2 id="titre-retenir" className="y-title-card">Qu'est-ce que tu retiens de cette Saison&#8239;?</h2>
                  {saison.intention && <p className="y-caption y-muted">Ta phrase de départ : «&nbsp;{saison.intention}&nbsp;»</p>}
                  <label>
                    <span className="y-sr">Ce que tu retiens</span>
                    <textarea className="y-champ y-champ-zone" rows={2} value={phrase} onChange={(e) => setPhrase(e.target.value)} placeholder="Une phrase suffit." />
                  </label>
                  <div className="y-puces" role="group" aria-label="Pour la suite">
                    {SUITE.map((c) => (
                      <button key={c.valeur} type="button" className="y-puce" aria-pressed={suite === c.valeur} onClick={() => setSuite(c.valeur)}>{c.libelle}</button>
                    ))}
                  </div>
                  <div><button type="button" className="y-btn y-btn-principal" onClick={garder} disabled={envoi || !phrase.trim() || !suite}>Garder</button></div>
                </section>
              )}

              {fils.length > 0 && (
                <section className="y-section" aria-labelledby="titre-appris">
                  <h2 id="titre-appris" className="y-overline y-muted">Ce que chaque Construction t'a appris</h2>
                  {fils.map((f) => {
                    const e = enseignement(evenements, f.idConstruction);
                    return (
                      <div key={f.idConstruction} className="y-saison-appris">
                        <span className="y-saison-appris-fil" style={{ background: f.couleur }} aria-hidden="true" />
                        <div className="y-traj-corps">
                          <p className="y-title-card">{f.nom}</p>
                          {e.phrase ? <p className="y-quote">«&nbsp;{e.phrase}&nbsp;»</p> : <p className="y-label y-muted">Pas d'observation notée pendant cette Saison.</p>}
                          <p className="y-caption y-muted">
                            {[e.confirmee ? 'Toujours vrai' : null, e.suite].filter(Boolean).join(' · ')}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </section>
              )}

              {terminee && <Link to="/constructions" className="y-btn y-btn-principal y-saison-suivante">Ouvrir une nouvelle Saison</Link>}
            </>
          )}
        </div>
      </main>
    </div>
  );
}
