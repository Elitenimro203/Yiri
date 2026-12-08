import { useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { humeurDuJour } from '../lib/moment';
import { useHorloge } from '../lib/horloge';
import { useAuth } from '../context/AuthContext';
import { useApparence } from '../design/apparence';
import Icone, { type NomIcone } from './yiri/Icone';
import FeuilleNoter from './yiri/FeuilleNoter';
import { useOuvrirNoter } from '../lib/evenements';
import '../design/yiri-tokens.css';
import '../design/yiri-ui.css';

// Design 2b — navigation Yiri. Le nom du fichier reste « Sidebar » pour ne
// pas toucher aux pages qui l'importent.
// - Ordinateur : barre latérale claire (4 sections, « Noter », Rappels,
//   déconnexion).
// - Mobile (≤ 720px) : barre flottante en verre à 4 onglets + bouton + rond.
//   Rappels et déconnexion passent dans les Réglages d'Aujourd'hui.
// La Saison n'est pas un onglet : c'est un contexte (pastille sur Aujourd'hui).
// Le thème choisi s'applique à la navigation sur toutes les pages, même
// celles qui n'ont pas encore migré.

// `court` : libellé de la barre mobile, où « Constructions » ne tient pas
// (il s'affichait « Constructio… »). Les verbes reprennent les maquettes
// validées ; la barre latérale garde les noms complets.
// Charte de l'expérience : les quatre mots du départ. Réfléchir quitte la
// barre ; on y arrive depuis Ton chemin, la veillée, ou quand Yiri le propose.
const SECTIONS: { to: string; label: string; court: string; icone: NomIcone }[] = [
  { to: '/today', label: "Aujourd'hui", court: "Aujourd'hui", icone: 'aujourdhui' },
  { to: '/reminders', label: 'Ta journée', court: 'Ta journée', icone: 'journee' },
  { to: '/constructions', label: 'Constructions', court: 'Construire', icone: 'constructions' },
  { to: '/trajectory', label: 'Ton chemin', court: 'Ton chemin', icone: 'trajectoire' },
];

export default function Sidebar() {
  const { utilisateur, deconnecter } = useAuth();
  const [apparence] = useApparence();
  const { pathname } = useLocation();
  const maintenant = useHorloge();
  // Le soir, Aujourd'hui passe dans le noir : la navigation suit.
  const soirSurAujourdhui = (pathname === '/' || pathname === '/today') && humeurDuJour(maintenant) === 'soir';
  const [noterOuvert, setNoterOuvert] = useState(false);
  const [noterPour, setNoterPour] = useState<number | null>(null);
  useOuvrirNoter((id) => { setNoterPour(id); setNoterOuvert(true); });

  return (
    <div className="yiri y-nav-racine" data-yiri-theme={soirSurAujourdhui ? 'noir' : apparence.theme} data-humeur={pathname === '/' || pathname === '/today' ? humeurDuJour(maintenant) : undefined}>
      <aside className="y-rail" aria-label="Navigation">
        <p className="y-rail-marque">Yiri</p>
        <button type="button" className="y-btn y-btn-principal y-rail-noter" onClick={() => { setNoterPour(null); setNoterOuvert(true); }}>
          <Icone nom="plus" /> Noter
        </button>
        <nav className="y-rail-nav" aria-label="Navigation principale">
          {SECTIONS.map((s) => (
            <NavLink key={s.to} to={s.to} className="y-rail-lien" end={s.to === '/today'}>
              <Icone nom={s.icone} />
              {s.label}
            </NavLink>
          ))}
        </nav>
        <div className="y-rail-bas">
          <NavLink to="/reflections" className="y-rail-lien">
            <Icone nom="reflexions" />
            Réfléchir
          </NavLink>
          <p className="y-caption y-muted y-rail-nom">{utilisateur?.nom}</p>
          <button type="button" className="y-rail-lien y-rail-sortir" onClick={deconnecter}>
            <Icone nom="sortir" />
            Se déconnecter
          </button>
        </div>
      </aside>

      <div className="y-barre" aria-label="Navigation">
        <nav className="y-barre-verre" aria-label="Navigation principale">
          {SECTIONS.map((s) => (
            <NavLink key={s.to} to={s.to} className="y-barre-onglet" end={s.to === '/today'} aria-label={s.label}>
              <Icone nom={s.icone} />
              <span className="y-tab" aria-hidden="true">{s.court}</span>
            </NavLink>
          ))}
        </nav>
        <button type="button" className="y-fab" aria-label="Noter ce qui s'est passé" onClick={() => { setNoterPour(null); setNoterOuvert(true); }}>
          <Icone nom="plus" />
        </button>
      </div>

      {noterOuvert && <FeuilleNoter idConstructionInitiale={noterPour} onFermer={() => setNoterOuvert(false)} />}
    </div>
  );
}
