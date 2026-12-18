import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import '../design/yiri-tokens.css';
import '../design/yiri-ui.css';
import { TypeDecision, creerReflexion } from '../api/programmes';
import { Construction, listerConstructions } from '../api/constructions';
import { Observation, listerObservations } from '../api/observations';
import { estClose } from '../lib/constructions';
import { signalerTraceAjoutee } from '../lib/evenements';

// Réfléchir, pas à pas : une question par écran, dans l'ambiance de la
// veillée. Remarquer, comprendre (provisoirement), décider, puis changer un
// geste si on veut. Rien n'est obligatoire sauf la décision, qui peut être
// « ne rien changer ».

const DECISIONS: { valeur: TypeDecision; libelle: string }[] = [
  { valeur: 'continuer', libelle: 'Continuer' }, { valeur: 'approfondir', libelle: 'Approfondir' },
  { valeur: 'modifier', libelle: 'Modifier' }, { valeur: 'reduire', libelle: 'Réduire' },
  { valeur: 'suspendre', libelle: 'Suspendre' }, { valeur: 'abandonner', libelle: 'Abandonner' },
  { valeur: 'ne_rien_changer', libelle: 'Ne rien changer' },
];

export default function ReflexionPage() {
  const navigate = useNavigate();
  const [constructions, setConstructions] = useState<Construction[]>([]);
  const [recentes, setRecentes] = useState<Observation[]>([]);
  const [etape, setEtape] = useState(0);
  const [idConstruction, setIdConstruction] = useState<number | null>(null);
  const [remarque, setRemarque] = useState('');
  const [comprehension, setComprehension] = useState('');
  const [decision, setDecision] = useState<TypeDecision | null>(null);
  const [changement, setChangement] = useState('');
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const champ = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    listerConstructions().then((l) => setConstructions(l.filter((c) => !estClose(c)).sort((a, b) => a.ordre_affichage - b.ordre_affichage))).catch(() => {});
    listerObservations().then((o) => setRecentes(o.slice(0, 3))).catch(() => {});
  }, []);
  useEffect(() => { champ.current?.focus(); }, [etape]);

  const nom = constructions.find((c) => c.id_construction === idConstruction)?.nom ?? null;
  const QUESTIONS = [
    { titre: 'À propos de quoi ?', aide: 'Une de tes Constructions, ou rien de précis.' },
    { titre: "Qu'as-tu remarqué ?", aide: 'Une chose vue sur toi-même, cette semaine ou avant.' },
    { titre: "Qu'est-ce que tu en comprends ?", aide: 'Une interprétation provisoire, pas un diagnostic.' },
    { titre: 'Que décides-tu ?', aide: nom ? `Pour ${nom}, à partir de maintenant.` : 'À partir de maintenant.' },
    { titre: "Qu'est-ce que tu changes ?", aide: 'Facultatif. Un geste concret suffit.' },
  ];
  const q = QUESTIONS[Math.min(etape, 4)];

  async function enregistrer() {
    if (!decision) return;
    setEnvoi(true);
    setErreur(null);
    try {
      await creerReflexion({
        id_axe: idConstruction, remarque: remarque.trim() || null, comprehension: comprehension.trim() || null,
        type_decision: decision, ajustement_semaine_suivante: changement.trim() || null,
      });
      signalerTraceAjoutee();
      setEtape(5);
    } catch {
      setErreur("Impossible d'enregistrer ta réflexion.");
    } finally {
      setEnvoi(false);
    }
  }

  const peutContinuer = etape !== 3 || decision !== null;
  const champTexte = etape === 1 ? [remarque, setRemarque] as const : etape === 2 ? [comprehension, setComprehension] as const : etape === 4 ? [changement, setChangement] as const : null;

  return (
    <main className="yiri y-veillee" data-zone="soir" data-yiri-theme="noir">
      <div className="y-veillee-halo" aria-hidden="true" />
      <div className="y-veillee-page">
        <header className="y-veillee-haut">
          <span className="y-refl-points" aria-hidden="true">{[0, 1, 2, 3, 4].map((i) => <i key={i} className={i < etape ? 'y-fait' : i === etape ? 'y-ici' : ''} />)}</span>
          {etape < 5 && <button type="button" className="y-btn y-btn-texte" onClick={() => navigate('/reflections')}>Plus tard</button>}
        </header>

        {etape < 5 ? (
          <section className="y-veillee-question" aria-live="polite">
            <p className="y-caption y-muted">{etape + 1} sur 5{nom && etape > 0 ? ` · ${nom}` : ''}</p>
            <h1 className="y-veillee-titre">{q.titre}</h1>
            <p className="y-label y-muted">{q.aide}</p>

            {etape === 0 && (
              <div className="y-puces" role="group" aria-label="Construction concernée">
                {constructions.map((c) => (
                  <button key={c.id_construction} type="button" className="y-puce" aria-pressed={idConstruction === c.id_construction} onClick={() => setIdConstruction(c.id_construction)}>{c.nom}</button>
                ))}
                <button type="button" className="y-puce" aria-pressed={idConstruction === null} onClick={() => setIdConstruction(null)}>Rien de précis</button>
              </div>
            )}

            {etape === 1 && recentes.length > 0 && !remarque && (
              <div className="y-refl-recentes">
                <p className="y-caption y-muted">Partir d'une remarque récente :</p>
                {recentes.map((o) => (
                  <button key={o.id_observation} type="button" className="y-refl-recente" onClick={() => setRemarque(o.contenu)}>«&nbsp;{o.contenu}&nbsp;»</button>
                ))}
              </div>
            )}

            {etape === 3 && (
              <div className="y-puces" role="radiogroup" aria-label="Ce que tu décides">
                {DECISIONS.map((d) => (
                  <button key={d.valeur} type="button" role="radio" className="y-puce" aria-checked={decision === d.valeur} aria-pressed={decision === d.valeur} onClick={() => setDecision(d.valeur)}>{d.libelle}</button>
                ))}
              </div>
            )}

            {champTexte && (
              <label>
                <span className="y-sr">{q.titre}</span>
                <textarea ref={champ} className="y-veillee-champ" rows={4} value={champTexte[0]} onChange={(e) => champTexte[1](e.target.value)} placeholder="Écris librement…" />
              </label>
            )}

            {erreur && <p className="y-erreur" role="alert">{erreur}</p>}
            <div className="y-veillee-actions">
              {etape > 0 && <button type="button" className="y-btn y-btn-texte" onClick={() => setEtape(etape - 1)}>Retour</button>}
              {etape < 4 ? (
                <button type="button" className="y-btn y-veillee-suivant" disabled={!peutContinuer} onClick={() => setEtape(etape + 1)}>
                  {champTexte && !champTexte[0].trim() ? 'Passer' : 'Continuer'}
                </button>
              ) : (
                <button type="button" className="y-btn y-veillee-suivant" onClick={enregistrer} disabled={envoi || !decision}>
                  {envoi ? 'Enregistrement…' : 'Enregistrer'}
                </button>
              )}
            </div>
            {etape === 3 && !decision && <p className="y-caption y-muted">Choisis ce que tu décides. « Ne rien changer » est un choix valable.</p>}
          </section>
        ) : (
          <section className="y-veillee-question" role="status">
            <h1 className="y-veillee-titre">C'est noté.</h1>
            {remarque.trim() && <p className="y-veillee-citation">«&nbsp;{remarque.trim()}&nbsp;»</p>}
            <p className="y-body y-muted">Tu as décidé : {DECISIONS.find((d) => d.valeur === decision)?.libelle.toLowerCase()}. Ta réflexion rejoint ton chemin.</p>
            <div className="y-veillee-actions">
              <button type="button" className="y-btn y-veillee-suivant" onClick={() => navigate('/reflections')}>Terminer</button>
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
