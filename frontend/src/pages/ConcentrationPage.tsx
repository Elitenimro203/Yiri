import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import '../design/yiri-tokens.css';
import '../design/yiri-ui.css';
import { Rappel, listRappels } from '../api/notifications';
import { Construction, listerConstructions } from '../api/constructions';
import { blocsDuJour, libelleDuree, progression, situer } from '../lib/taJournee';
import FeuilleNoter from '../components/yiri/FeuilleNoter';

// Mode concentration : le bloc en cours, en plein écran, dans le calme.
// Il n'enregistre RIEN — ni durée, ni série, ni score (vision §20) : c'est
// un appui pour être là, pas une mesure. L'écran reste allumé si le
// téléphone le permet. À la fin du bloc, Yiri propose simplement de noter.

export default function ConcentrationPage() {
  const navigate = useNavigate();
  const [rappels, setRappels] = useState<Rappel[]>([]);
  const [constructions, setConstructions] = useState<Construction[]>([]);
  const [charge, setCharge] = useState(false);
  const [maintenant, setMaintenant] = useState(() => new Date());
  const [noter, setNoter] = useState(false);
  const verrou = useRef<{ release: () => Promise<void> } | null>(null);

  useEffect(() => {
    Promise.all([listRappels().catch(() => [] as Rappel[]), listerConstructions().catch(() => [] as Construction[])])
      .then(([r, c]) => { setRappels(r); setConstructions(c); })
      .finally(() => setCharge(true));
    const t = window.setInterval(() => setMaintenant(new Date()), 15_000);
    // Garder l'écran allumé pendant la concentration (si le navigateur sait le faire).
    const nav = navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> } };
    nav.wakeLock?.request('screen').then((v) => { verrou.current = v; }).catch(() => {});
    return () => { window.clearInterval(t); verrou.current?.release().catch(() => {}); };
  }, []);

  const blocs = blocsDuJour(rappels, maintenant);
  const { courant, suivant } = situer(blocs, maintenant);
  // On garde le bloc avec lequel on est entré : s'il se termine, on le dit.
  const [bloc, setBloc] = useState<typeof courant>(null);
  useEffect(() => { if (!bloc && courant) setBloc(courant); }, [courant, bloc]);
  // Toujours l'objet du jour (même identifiant), pour que le calcul de fin le retrouve.
  const actif = (bloc && blocs.find((b) => b.id === bloc.id)) ?? courant;
  const prog = actif ? progression(blocs, actif, maintenant) : null;
  const fini = !!(actif && prog && prog.reste <= 0);
  const nom = actif?.idConstruction != null ? constructions.find((c) => c.id_construction === actif.idConstruction)?.nom ?? null : null;

  const R = 108;
  const C = 2 * Math.PI * R;
  const part = prog && prog.total > 0 ? prog.ecoule / prog.total : 0;

  return (
    <main className="yiri y-concentration" data-yiri-theme="noir">
      <div className="y-concentration-halo" aria-hidden="true" />
      <header className="y-concentration-haut">
        <span className="y-caption y-muted">Concentration</span>
        <button type="button" className="y-btn y-btn-texte" onClick={() => navigate(-1)}>Quitter</button>
      </header>

      {charge && !actif && (
        <section className="y-concentration-centre">
          <h1 className="y-veillee-titre">Pas de bloc en cours.</h1>
          <p className="y-body y-muted">{suivant ? `Ton prochain bloc commence à ${suivant.heure} : ${suivant.libelle}.` : 'Plus rien de prévu aujourd’hui.'}</p>
        </section>
      )}

      {actif && prog && (
        <section className="y-concentration-centre" aria-live="polite">
          <svg className="y-concentration-anneau" viewBox="0 0 240 240" aria-hidden="true">
            {Array.from({ length: 48 }, (_, k) => (
              <line key={k} x1="120" y1="2" x2="120" y2={k % 4 === 0 ? 9 : 6} className="y-concentration-graduation" transform={`rotate(${k * 7.5} 120 120)`} />
            ))}
            <circle cx="120" cy="120" r={R} className="y-concentration-fond" />
            <circle cx="120" cy="120" r={R} className="y-concentration-temps" strokeDasharray={`${C * part} ${C}`} transform="rotate(-90 120 120)" />
          </svg>
          <div className="y-concentration-texte">
            {fini ? (
              <>
                <h1 className="y-veillee-titre">Le bloc est fini.</h1>
                <p className="y-body y-muted">Tu veux noter ce que tu as fait&#8239;?</p>
              </>
            ) : (
              <>
                <p className="y-concentration-reste">{libelleDuree(prog.reste)}</p>
                <p className="y-concentration-legende">restantes</p>
              </>
            )}
          </div>
          <p className="y-concentration-etiquette">MAINTENANT · {actif.heure} → {prog.fin}</p>
          <h2 className="y-concentration-bloc">{actif.libelle}</h2>
          {nom && <p className="y-caption y-muted">{nom}</p>}
          {suivant && !fini && (
            <div className="y-concentration-ensuite">
              <span className="y-caption y-muted">Ensuite</span>
              <span className="y-concentration-ensuite-heure">{suivant.heure}</span>
              <span className="y-label">{suivant.libelle}</span>
            </div>
          )}
          {fini ? (
            <button type="button" className="y-btn y-veillee-suivant" onClick={() => setNoter(true)}>Noter</button>
          ) : (
            <p className="y-caption y-muted y-concentration-note">Rien n'est chronométré ni enregistré. Juste toi et ce bloc.</p>
          )}
        </section>
      )}

      {noter && <FeuilleNoter idConstructionInitiale={actif?.idConstruction ?? null} onFermer={() => { setNoter(false); navigate('/today'); }} />}
    </main>
  );
}
