import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import '../design/yiri-tokens.css';
import '../design/yiri-ui.css';
import { Construction, listerConstructions } from '../api/constructions';
import { Action, listerActions } from '../api/actions';
import { Observation, listerObservations } from '../api/observations';
import { TypeDecision, creerReflexion } from '../api/programmes';
import { ApiError } from '../api/client';
import { attribuerVoies, lundiDe, voieDe } from '../lib/trajectoireFils';
import { joursDeLaSemaine, semaineARelire } from '../lib/veillee';
import { aujourdhuiLocal } from '../lib/dates';
import CaTaAide from '../components/yiri/CaTaAide';

// La veillée du dimanche : relire sa semaine, une question à la fois, en
// plein écran sombre. Trois questions, aucune obligatoire sauf ce que tu
// gardes pour la suite (la décision). Le résultat est une Réflexion libre,
// visible dans Réflexions et dans la Trajectoire.

const QUESTIONS = [
  { titre: "Cette semaine, qu'est-ce qui a compté ?", aide: 'Une phrase suffit. Personne ne te note.' },
  { titre: "Qu'est-ce qui t'a surpris ?", aide: 'Une chose que tu ne savais pas sur toi lundi.' },
  { titre: 'Et la semaine prochaine, que gardes-tu ?', aide: 'Garder, ajuster ou laisser reposer : tout se vaut.' },
];

const CHOIX: { valeur: TypeDecision; libelle: string }[] = [
  { valeur: 'continuer', libelle: 'Je continue' },
  { valeur: 'modifier', libelle: "J'ajuste" },
  { valeur: 'suspendre', libelle: 'Je laisse reposer' },
  { valeur: 'ne_rien_changer', libelle: 'Rien à changer' },
];

const INITIALES = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

export default function VeilleePage() {
  const navigate = useNavigate();
  const [etape, setEtape] = useState(0); // 0..2 questions, 3 = fini
  const [compte, setCompte] = useState('');
  const [surprise, setSurprise] = useState('');
  const [garde, setGarde] = useState('');
  const [decision, setDecision] = useState<TypeDecision | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [constructions, setConstructions] = useState<Construction[]>([]);
  const [actions, setActions] = useState<Action[]>([]);
  const [observations, setObservations] = useState<Observation[]>([]);
  const [pret, setPret] = useState(false);
  const champ = useRef<HTMLTextAreaElement>(null);

  const maintenant = new Date();
  const lundi = semaineARelire(maintenant) ?? lundiDe(aujourdhuiLocal(maintenant));
  const jours = joursDeLaSemaine(lundi);

  useEffect(() => {
    Promise.all([
      listerConstructions().catch(() => [] as Construction[]),
      listerActions().catch(() => [] as Action[]),
      listerObservations().catch(() => [] as Observation[]),
    ]).then(([c, a, o]) => { setConstructions(c); setActions(a); setObservations(o); setPret(true); });
  }, []);

  useEffect(() => { champ.current?.focus(); }, [etape]);

  const voies = attribuerVoies(constructions);
  const lignes = [...voies.entries()].sort((a, b) => a[1].voie - b[1].voie);
  const nomDe = (id: number) => constructions.find((c) => c.id_construction === id)?.nom ?? '';
  const traceDuJour = (id: number, jour: string): 'a' | 'o' | null => {
    if (actions.some((a) => a.id_axe === id && a.date_action?.slice(0, 10) === jour)) return 'a';
    if (observations.some((o) => o.id_axe === id && o.date_creation.slice(0, 10) === jour)) return 'o';
    return null;
  };

  async function clore() {
    if (!decision) return;
    setEnvoi(true);
    setErreur(null);
    try {
      await creerReflexion({
        id_programme: null,
        semaine: null,
        id_axe: null,
        remarque: compte.trim() || null,
        comprehension: surprise.trim() || null,
        ajustement_semaine_suivante: garde.trim() || null,
        type_decision: decision,
      });
      setEtape(3);
    } catch (err) {
      setErreur(err instanceof ApiError ? err.detail : "Impossible d'enregistrer. Réessaie dans un instant.");
    } finally {
      setEnvoi(false);
    }
  }

  const valeurs = [compte, surprise, garde];
  const setters = [setCompte, setSurprise, setGarde];
  const q = QUESTIONS[Math.min(etape, 2)];
  const phraseFinale = compte.trim() || garde.trim() || surprise.trim();

  return (
    <main className="yiri y-veillee" data-zone="soir" data-yiri-theme="noir" data-yiri-pret={pret ? '1' : '0'}>
      <div className="y-veillee-halo" aria-hidden="true" />
      <div className="y-veillee-page">
        <header className="y-veillee-haut">
          <span className="y-caption y-muted">Relire ta semaine</span>
          {etape < 3 && <button type="button" className="y-btn y-btn-texte" onClick={() => navigate(-1)}>Plus tard</button>}
        </header>

        {lignes.length > 0 && (
          <div className="y-veillee-semaine" role="img" aria-label="Ta semaine sur tes fils, du lundi au dimanche">
            {lignes.map(([id, v]) => (
              <div key={id} className="y-veillee-fil" style={{ ['--fil' as string]: v.couleur }}>
                <span className="y-veillee-trait" />
                {jours.map((j) => {
                  const t = traceDuJour(id, j);
                  return <span key={j} className={`y-veillee-jour${t ? ` y-veillee-${t}` : ''}`} />;
                })}
              </div>
            ))}
            <div className="y-veillee-initiales">{INITIALES.map((l, i) => <span key={i}>{l}</span>)}</div>
            <div className="y-veillee-legende">
              {lignes.map(([id]) => (
                <span key={id}><i style={{ background: voieDe(voies, id).couleur }} />{nomDe(id)}</span>
              ))}
            </div>
          </div>
        )}

        {etape < 3 ? (
          <section className="y-veillee-question" aria-live="polite">
            <p className="y-caption y-muted">{etape + 1} sur 3</p>
            <h1 className="y-veillee-titre">{q.titre}</h1>
            <p className="y-label y-muted">{q.aide}</p>
            {etape === 2 && (
              <div className="y-puces" role="group" aria-label="Pour la semaine prochaine">
                {CHOIX.map((c) => (
                  <button key={c.valeur} type="button" className="y-puce" aria-pressed={decision === c.valeur} onClick={() => setDecision(c.valeur)}>
                    {c.libelle}
                  </button>
                ))}
              </div>
            )}
            <label>
              <span className="y-sr">{q.titre}</span>
              <textarea
                ref={champ}
                className="y-veillee-champ"
                rows={etape === 2 ? 2 : 4}
                value={valeurs[etape]}
                onChange={(e) => setters[etape](e.target.value)}
                placeholder={etape === 2 ? 'Ce que tu veux garder en tête cette semaine…' : 'Écris librement…'}
              />
            </label>
            {erreur && <p className="y-erreur" role="alert">{erreur}</p>}
            <div className="y-veillee-actions">
              {etape > 0 && <button type="button" className="y-btn y-btn-texte" onClick={() => setEtape(etape - 1)}>Retour</button>}
              {etape < 2 ? (
                <button type="button" className="y-btn y-veillee-suivant" onClick={() => setEtape(etape + 1)}>
                  {valeurs[etape].trim() ? 'Continuer' : 'Passer'}
                </button>
              ) : (
                <button type="button" className="y-btn y-veillee-suivant" onClick={clore} disabled={!decision || envoi}>
                  {envoi ? 'Enregistrement…' : 'Clore la semaine'}
                </button>
              )}
            </div>
          </section>
        ) : (
          <section className="y-veillee-question" role="status">
            <h1 className="y-veillee-titre">Semaine relue.</h1>
            {phraseFinale && <p className="y-veillee-citation">«&nbsp;{phraseFinale}&nbsp;»</p>}
            <p className="y-body y-muted">Ta réflexion rejoint ta Trajectoire. Elle t'attendra en fin de Saison.</p>
            <CaTaAide rituel="veillee" question={"Relire ta semaine t'a aidé\u202f?"} />
            <div className="y-veillee-actions">
              <button type="button" className="y-btn y-veillee-suivant" onClick={() => navigate('/today')}>Bonne nuit</button>
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
