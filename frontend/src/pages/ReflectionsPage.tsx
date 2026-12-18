import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import { useApparence } from '../design/apparence';
import '../design/yiri-tokens.css';
import '../design/yiri-ui.css';
import { Programme, Bilan, TypeDecision, listProgrammes, listBilans, listerMesReflexions } from '../api/programmes';
import { Construction, listerConstructions } from '../api/constructions';
import { aUnHistoriqueWakati } from '../lib/wakatiHerite';

// Réfléchir (charte de l'expérience) : une entrée claire. Un seul chemin pour
// réfléchir — le pas-à-pas, une question à la fois — et la veillée du
// dimanche juste à côté. Puis tes réflexions passées, datées.

export const TYPE_DECISION_LABELS: Record<TypeDecision, string> = {
  continuer: 'Continuer', modifier: 'Modifier', reduire: 'Réduire', suspendre: 'Suspendre',
  abandonner: 'Abandonner', approfondir: 'Approfondir', ne_rien_changer: 'Ne rien changer',
};
// Vocabulaire legacy : seulement pour l'historique des anciens Bilans (§13).
const DECISION_LABELS: Record<string, string> = { avancer: 'Avancer', consolider: 'Consolider' };
function libelleDecision(b: Bilan): string {
  if (b.type_decision) return TYPE_DECISION_LABELS[b.type_decision];
  if (b.decision) return DECISION_LABELS[b.decision] ?? b.decision;
  return '—';
}
const JOURS_COURTS = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];

export default function ReflectionsPage() {
  const [apparence] = useApparence();
  const [programme, setProgramme] = useState<Programme | null>(null);
  const [bilansSemaine, setBilansSemaine] = useState<Bilan[]>([]);
  const [reflexions, setReflexions] = useState<Bilan[]>([]);
  const [constructions, setConstructions] = useState<Construction[]>([]);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    async function charger() {
      const [programmes, liste, toutes] = await Promise.all([
        listProgrammes().catch(() => [] as Programme[]),
        listerConstructions().catch(() => [] as Construction[]),
        listerMesReflexions().catch(() => [] as Bilan[]),
      ]);
      setConstructions(liste);
      setReflexions(toutes.filter((r) => r.id_programme === null).sort((a, b) => b.date_creation.localeCompare(a.date_creation)));
      const actif = programmes.find((p) => p.statut === 'actif') ?? null;
      setProgramme(actif);
      if (actif) setBilansSemaine((await listBilans(actif.id_programme)).filter((b) => b.semaine != null));
    }
    charger().catch(() => setErreur('Impossible de charger tes réflexions.')).finally(() => setChargement(false));
  }, []);

  const wakatiHerite = aUnHistoriqueWakati(programme, bilansSemaine);
  const nomDe = (id: number | null) => (id == null ? null : constructions.find((c) => c.id_construction === id)?.nom ?? null);

  return (
    <div style={{ display: 'flex', minHeight: '100vh' }}>
      <Sidebar />
      <main className="page-main yiri" data-zone="soir" data-yiri-theme={apparence.theme} data-yiri-pret={chargement ? '0' : '1'} style={{ flex: 1, width: '100%', padding: 0 }}>
        <div className="y-page">
          <header className="y-entete-page">
            <p className="y-overline">Réfléchir</p>
            <h1 className="y-chemin-titre">Qu'est-ce que tu en comprends&#8239;?</h1>
          </header>

          <Link to="/reflechir" className="y-refl-entree-carte">
            <span className="y-caption">Une question à la fois · 3 minutes</span>
            <span className="y-refl-entree-titre">Réfléchir à ce que tu as remarqué</span>
            <span className="y-refl-entree-bouton">Commencer</span>
          </Link>

          <Link to="/veillee" className="y-refl-veillee">
            <span><span className="y-body" style={{ fontWeight: 600 }}>Relire ta semaine</span><br /><span className="y-caption y-muted">La veillée du dimanche</span></span>
            <span aria-hidden="true">→</span>
          </Link>

          {chargement && <p className="y-muted">Chargement…</p>}
          {erreur && <p className="y-erreur" role="alert">{erreur}</p>}

          {reflexions.length > 0 && (
            <section className="y-section" aria-labelledby="refl-libres">
              <h2 id="refl-libres" className="y-overline y-muted">Tes réflexions</h2>
              <ul className="y-refl-liste" role="list">
                {reflexions.map((r) => {
                  const [a, m, j] = r.date_creation.slice(0, 10).split('-').map(Number);
                  const d = new Date(a, m - 1, j);
                  const nom = nomDe(r.id_axe);
                  return (
                    <li key={r.id_bilan} className="y-chemin-jour">
                      <div className="y-chemin-date" aria-hidden="true"><span className="y-caption y-muted">{JOURS_COURTS[d.getDay()]}</span><span className="y-chemin-date-num">{d.getDate()}</span></div>
                      <div className="y-refl-ligne">
                        {r.remarque && <span className="y-quote">«&nbsp;{r.remarque}&nbsp;»</span>}
                        {r.remarque
                          ? <span className="y-caption y-muted">{nom ? `${nom} · ` : ''}tu as décidé : {libelleDecision(r).toLowerCase()}</span>
                          : <><span className="y-body">Tu as décidé : {libelleDecision(r).toLowerCase()}</span>{nom && <span className="y-caption y-muted">{nom}</span>}</>}
                        {r.ajustement_semaine_suivante && <span className="y-caption y-muted">Ce que tu changes : {r.ajustement_semaine_suivante}</span>}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          {programme && wakatiHerite && (
            <details className="y-details">
              <summary className="y-label">Historique Wakati · {bilansSemaine.length} semaine{bilansSemaine.length > 1 ? 's' : ''}</summary>
              <ul className="y-traj-fil" role="list">
                {bilansSemaine.map((b) => (
                  <li key={b.id_bilan} className="y-refl-wakati">
                    <span className="y-body">Semaine {b.semaine} · {libelleDecision(b)}</span>
                    {b.remarque && <span className="y-caption y-muted">{b.remarque}</span>}
                    {b.comprehension && <span className="y-caption y-muted">Compris : {b.comprehension}</span>}
                    {b.ajustement_semaine_suivante && <span className="y-caption y-muted">Changé : {b.ajustement_semaine_suivante}</span>}
                  </li>
                ))}
              </ul>
            </details>
          )}
        </div>
      </main>
    </div>
  );
}
