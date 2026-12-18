import { avecPremier } from '../lib/premier';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import { useApparence } from '../design/apparence';
import '../design/yiri-tokens.css';
import '../design/yiri-ui.css';
import { ARevoir, Verdict, creerRevisite, getARevoir } from '../api/revisites';
import { ApiError } from '../api/client';
import { aujourdhuiLocal, ecartEnJours } from '../lib/dates';
import CaTaAide from '../components/yiri/CaTaAide';
import { duree, ilYA } from '../lib/anciennete';

// « Ça te revient » : une ancienne observation revient, une fois par jour au
// plus. Toujours vrai → elle devient un repère ; ça a changé → la nouvelle
// phrase s'ajoute à côté, l'ancienne reste ; pas encore → elle reviendra.

type Etat = 'choix' | 'changement' | 'tient' | 'change' | 'incertain';

export default function RevientPage() {
  const [apparence] = useApparence();
  const navigate = useNavigate();
  const aujourdhui = aujourdhuiLocal();
  const [donnee, setDonnee] = useState<ARevoir | null>(null);
  const [pret, setPret] = useState(false);
  const [etat, setEtat] = useState<Etat>('choix');
  const [nouveau, setNouveau] = useState('');
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const champ = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    getARevoir().then(setDonnee).catch(() => setDonnee(null)).finally(() => setPret(true));
  }, []);
  useEffect(() => { if (etat === 'changement') champ.current?.focus(); }, [etat]);

  async function repondre(verdict: Verdict) {
    if (!donnee) return;
    setEnvoi(true);
    setErreur(null);
    try {
      await creerRevisite({
        id_observation: donnee.observation.id_observation,
        verdict,
        ...(verdict === 'change' ? { nouveau_contenu: nouveau.trim() } : {}),
      });
      setEtat(verdict);
    } catch (err) {
      setErreur(err instanceof ApiError ? err.detail : "Impossible d'enregistrer. Réessaie dans un instant.");
    } finally {
      setEnvoi(false);
    }
  }

  const jourObs = donnee?.observation.date_creation.slice(0, 10) ?? aujourdhui;
  const dateLongue = avecPremier(new Date(`${jourObs}T12:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' }));
  // « Tient depuis » : depuis le jour où tu l'as remarquée.
  const tientDepuis = duree(ecartEnJours(jourObs, aujourdhui));

  return (
    <div style={{ display: 'flex', minHeight: '100vh' }}>
      <Sidebar />
      <main className="page-main yiri" data-zone="soir" data-yiri-theme={apparence.theme} data-yiri-pret={pret ? '1' : '0'} style={{ flex: 1, width: '100%', padding: 0 }}>
        <div className="y-page y-revient">
          <header className="y-revient-haut">
            <Link to="/today" className="y-lien">‹ Aujourd'hui</Link>
            <span className="y-caption y-muted">Ça te revient</span>
          </header>

          {!pret && <p className="y-muted">Chargement…</p>}

          {pret && !donnee && etat === 'choix' && (
            <section className="y-section">
              <h1 className="y-question">Rien à relire aujourd'hui.</h1>
              <p className="y-body y-muted">Une ancienne observation revient de temps en temps, quand elle a eu le temps de mûrir.</p>
            </section>
          )}

          {donnee && (
            <section className="y-section">
              <p className="y-caption y-muted y-revient-source">
                <span className="y-glyphe y-glyphe-observation" aria-hidden="true" />
                {donnee.nom_construction ? `${donnee.nom_construction} · ` : ''}tu l'as remarqué le {dateLongue} · {ilYA(jourObs, aujourdhui).toLowerCase()}
              </p>
              <p className="y-revient-citation">«&nbsp;{donnee.observation.contenu}&nbsp;»</p>

              {etat === 'choix' && (
                <>
                  <p className="y-body">Est-ce toujours vrai&#8239;?</p>
                  <div className="y-revient-choix">
                    <button type="button" className="y-btn y-btn-principal" disabled={envoi} onClick={() => repondre('tient')}>Toujours vrai</button>
                    <button type="button" className="y-btn y-btn-secondaire" disabled={envoi} onClick={() => setEtat('changement')}>Ça a changé</button>
                    <button type="button" className="y-btn y-btn-texte" disabled={envoi} onClick={() => repondre('incertain')}>Je ne sais pas encore</button>
                  </div>
                </>
              )}

              {etat === 'changement' && (
                <>
                  <label className="y-section">
                    <span className="y-label y-muted">Qu'est-ce qui est vrai maintenant&#8239;?</span>
                    <textarea ref={champ} className="y-champ y-champ-zone" rows={3} value={nouveau} onChange={(e) => setNouveau(e.target.value)} />
                  </label>
                  <p className="y-caption y-muted">L'ancienne phrase reste dans ta Trajectoire. La nouvelle s'ajoute à côté : tu verras le chemin entre les deux.</p>
                  <div className="y-revient-choix">
                    <button type="button" className="y-btn y-btn-principal" disabled={envoi || !nouveau.trim()} onClick={() => repondre('change')}>Noter ce qui a changé</button>
                    <button type="button" className="y-btn y-btn-texte" onClick={() => setEtat('choix')}>Retour</button>
                  </div>
                </>
              )}

              {etat === 'tient' && (
                <div className="y-carte-note" role="status">
                  <span className="y-revient-badge">Tient depuis {tientDepuis}</span>
                  <p className="y-body">Cette observation devient un repère. Tu la retrouveras en fin de Saison.</p>
                </div>
              )}
              {etat === 'change' && (
                <div className="y-carte-note" role="status">
                  <p className="y-revient-citation y-revient-nouvelle">«&nbsp;{nouveau.trim()}&nbsp;»</p>
                  <p className="y-body">C'est noté. Les deux phrases restent, l'une après l'autre, dans ta Trajectoire.</p>
                </div>
              )}
              {etat === 'incertain' && (
                <p className="y-body y-muted" role="status">D'accord. Elle reviendra dans quelques semaines.</p>
              )}
              {erreur && <p className="y-erreur" role="alert">{erreur}</p>}
              {(etat === 'tient' || etat === 'change' || etat === 'incertain') && (
                <CaTaAide rituel="revient" question={"Relire cette observation t'a aidé\u202f?"} />
              )}
              {(etat === 'tient' || etat === 'change' || etat === 'incertain') && (
                <div><button type="button" className="y-btn y-btn-secondaire" onClick={() => navigate('/today')}>Revenir à Aujourd'hui</button></div>
              )}
            </section>
          )}
        </div>
      </main>
    </div>
  );
}
