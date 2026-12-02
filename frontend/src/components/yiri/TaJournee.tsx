import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Rappel } from '../../api/notifications';
import type { Construction } from '../../api/constructions';
import { blocsDuJour, finDe, situer } from '../../lib/taJournee';
import Icone from './Icone';

// « Ta journée » sur Aujourd'hui : maintenant, ensuite, et toute la journée
// en un toucher. C'est le cadre que tu t'es donné, affiché pour t'y
// retrouver — pas une liste à cocher. Ce qui est passé s'estompe, sans
// jamais être marqué « en retard ».
export default function TaJournee({ rappels, constructions }: { rappels: Rappel[]; constructions: Construction[] }) {
  const [maintenant, setMaintenant] = useState(() => new Date());
  const [ouverte, setOuverte] = useState(false);
  useEffect(() => {
    const t = window.setInterval(() => setMaintenant(new Date()), 60_000);
    return () => window.clearInterval(t);
  }, []);

  const blocs = blocsDuJour(rappels, maintenant);
  if (blocs.length === 0) {
    return (
      <Link to="/reminders" className="y-lien-carte y-journee-vide">
        <span className="y-caption y-muted">Ta journée</span>
        <span className="y-body">Pose le cadre de tes journées : à quelle heure tu fais quoi →</span>
      </Link>
    );
  }
  const { courant, suivant } = situer(blocs, maintenant);
  const nom = (id: number | null) => (id == null ? null : constructions.find((c) => c.id_construction === id)?.nom ?? null);
  const hhmm = `${String(maintenant.getHours()).padStart(2, '0')}:${String(maintenant.getMinutes()).padStart(2, '0')}`;

  return (
    <section className="y-journee" aria-labelledby="titre-journee">
      <div className="y-section-head">
        <h2 id="titre-journee" className="y-overline">Ta journée</h2>
        <Link to="/reminders" className="y-lien">Modifier →</Link>
      </div>
      <button type="button" className="y-journee-carte" aria-expanded={ouverte} onClick={() => setOuverte((v) => !v)}>
        <span className="y-journee-ligne">
          <span className="y-caption y-muted">Maintenant</span>
          <span className="y-journee-titre">{courant ? courant.libelle : 'Pas encore commencé'}</span>
          {courant && <span className="y-caption y-muted">{courant.heure}{suivant ? ` → ${suivant.heure}` : ''}{nom(courant.idConstruction) ? ` · ${nom(courant.idConstruction)}` : ''}</span>}
        </span>
        {suivant && (
          <span className="y-journee-ligne y-journee-ensuite">
            <span className="y-caption y-muted">Ensuite · {suivant.heure}</span>
            <span className="y-body">{suivant.libelle}</span>
          </span>
        )}
        <span className="y-lien y-journee-toggle">{ouverte ? 'Masquer la journée ▴' : 'Voir toute ma journée ▾'}</span>
      </button>
      {ouverte && (
        <ol className="y-journee-liste" role="list">
          {blocs.map((b, i) => {
            const fin = finDe(blocs, i);
            const etat = courant && b.id === courant.id ? 'courant' : b.heure <= hhmm ? 'passe' : 'avenir';
            return (
              <li key={b.id} className={`y-journee-bloc y-journee-${etat}`} aria-current={etat === 'courant' ? 'time' : undefined}>
                <span className="y-journee-heure">{b.heure}{fin && <span className="y-journee-fin"> → {fin}</span>}</span>
                <span className="y-journee-libelle">
                  {b.libelle}
                  {nom(b.idConstruction) && <span className="y-caption y-muted"> · {nom(b.idConstruction)}</span>}
                </span>
                {b.notifier ? <span className="y-journee-cloche" title="Te fait signe" aria-label="Te fait signe"><Icone nom="rappels" /></span> : <span />}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
