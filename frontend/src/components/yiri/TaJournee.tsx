import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Rappel } from '../../api/notifications';
import type { Construction } from '../../api/constructions';
import { blocsDuJour, libelleDuree, progression, situer } from '../../lib/taJournee';
import FeuilleAmbiances from './FeuilleAmbiances';

// « Ta journée » sur Aujourd'hui : ce qui se passe maintenant, le temps qui
// reste, et ce qui vient ensuite. L'anneau mesure le temps, jamais une
// réussite : rien à cocher, rien de « raté ».

function Anneau({ ecoule, total, reste, petit = false }: { ecoule: number; total: number; reste: number; petit?: boolean }) {
  const r = 58;
  const c = 2 * Math.PI * r;
  const part = total > 0 ? ecoule / total : 0;
  return (
    <svg className={`y-anneau${petit ? ' y-anneau-petit' : ''}`} width={petit ? 52 : 132} height={petit ? 52 : 132} viewBox="0 0 140 140" aria-hidden="true">
      {Array.from({ length: 24 }, (_, k) => (
        <line key={k} x1="70" y1="1" x2="70" y2="5" className="y-anneau-graduation" transform={`rotate(${k * 15} 70 70)`} />
      ))}
      <circle cx="70" cy="70" r={r} className="y-anneau-fond" />
      <circle cx="70" cy="70" r={r} className="y-anneau-temps" strokeDasharray={`${c * part} ${c}`} transform="rotate(-90 70 70)" />
      {!petit && reste < 60 && <text x="70" y="78" textAnchor="middle" className="y-anneau-chiffre">{reste}</text>}
      {!petit && reste < 60 && <text x="70" y="100" textAnchor="middle" className="y-anneau-legende">{reste > 1 ? 'min restantes' : 'min restante'}</text>}
      {!petit && reste >= 60 && <text x="70" y="72" textAnchor="middle" className="y-anneau-valeur">{libelleDuree(reste)}</text>}
      {!petit && reste >= 60 && <text x="70" y="94" textAnchor="middle" className="y-anneau-legende">restantes</text>}
    </svg>
  );
}

// `carte` : la grande carte de la journée ; `bandeau` : la version discrète du
// matin et du soir. Les deux s'ancrent au même endroit, au-dessus de la barre.
export default function TaJournee({ rappels, constructions, variante = 'carte' }: { rappels: Rappel[]; constructions: Construction[]; variante?: 'carte' | 'bandeau' }) {
  const [maintenant, setMaintenant] = useState(() => new Date());
  useEffect(() => {
    const t = window.setInterval(() => setMaintenant(new Date()), 30_000);
    return () => window.clearInterval(t);
  }, []);
  // Un lien partagé vers Yiri (Boomplay → Partager → Yiri) arrive en ?ranger=… :
  // la feuille s'ouvre directement sur « Ranger un son ».
  const [partage] = useState(() => new URLSearchParams(window.location.search).get('ranger'));
  const [musique, setMusique] = useState(() => partage != null);
  const fermerMusique = useCallback(() => setMusique(false), []);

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
  const prog = courant ? progression(blocs, courant, maintenant) : null;
  const avantLePremier = !courant && suivant && suivant.id === blocs[0].id;

  const titre = courant ? courant.libelle : avantLePremier ? 'Ta journée n’a pas commencé' : suivant ? 'Temps libre' : 'Ta journée est finie';
  const sousTitre = courant
    ? [prog ? `${courant.heure} → ${prog.fin}` : `Depuis ${courant.heure}`, nom(courant.idConstruction)].filter(Boolean).join(' · ')
    : suivant
      ? `Jusqu’à ${suivant.heure}`
      : 'Repose-toi. Demain, ça reprend.';

  const etiquette = `Ta journée. Maintenant : ${titre}. ${sousTitre}.${suivant ? ` Ensuite à ${suivant.heure} : ${suivant.libelle}.` : ''} Voir toute ma journée.`;
  if (variante === 'bandeau') {
    return (
      <Link to="/reminders" className="y-maintenant-bandeau" aria-label={etiquette}>
        {prog ? <Anneau ecoule={prog.ecoule} total={prog.total} reste={prog.reste} petit /> : <span className="y-maintenant-bandeau-point" aria-hidden="true" />}
        <span className="y-maintenant-bandeau-texte">
          <span className="y-maintenant-discret">{prog ? `Maintenant · encore ${libelleDuree(prog.reste)}` : 'Maintenant'}</span>
          <span className="y-maintenant-bandeau-titre">{titre}</span>
          <span className="y-maintenant-discret">{suivant ? `Ensuite ${suivant.heure} · ${suivant.libelle}` : 'Plus rien de prévu aujourd’hui'}</span>
        </span>
        <span aria-hidden="true">→</span>
      </Link>
    );
  }

  return (
    <div className="y-maintenant">
      <Link to="/reminders" className="y-maintenant-lien-zone" aria-label={etiquette}>
      <span className="y-maintenant-tete">
        <span className="y-maintenant-etiquette"><span className="y-maintenant-point" aria-hidden="true" />Maintenant</span>
        {prog && <span className="y-maintenant-heures">{courant!.heure} → {prog.fin}</span>}
      </span>
      <span className="y-maintenant-corps">
        {prog && <Anneau ecoule={prog.ecoule} total={prog.total} reste={prog.reste} />}
        <span className="y-maintenant-texte">
          <span className="y-maintenant-titre">{titre}</span>
          <span className="y-maintenant-sous">{prog ? nom(courant!.idConstruction) ?? '' : sousTitre}</span>
        </span>
      </span>
      <span className="y-maintenant-pied">
        <span>{suivant ? <><span className="y-maintenant-discret">Ensuite · </span>{suivant.heure} {suivant.libelle}</> : <span className="y-maintenant-discret">Plus rien de prévu aujourd’hui</span>}</span>
        <span className="y-maintenant-lien">Ta journée →</span>
      </span>
      </Link>
      {courant && (
        <div className="y-maintenant-actions">
          {prog ? (
            <Link to="/concentration" className="y-maintenant-entrer">
              <span className="y-maintenant-entrer-onde" aria-hidden="true"><i /><i /><i /><i /><i /></span>Entrer dans le bloc
            </Link>
          ) : null}
          <button type="button" className={prog ? 'y-maintenant-son' : 'y-maintenant-concentrer y-maintenant-musique'} aria-label="Musique d’ambiance" onClick={() => setMusique(true)}>
            {prog ? '♪' : '▶ Musique'}
          </button>
        </div>
      )}
      {musique && <FeuilleAmbiances onFermer={fermerMusique} proposee={courant?.musique} ranger={partage} bloc={courant ? { libelle: courant.libelle, heure: courant.heure, fin: courant.heureFin } : null} />}
    </div>
  );
}
