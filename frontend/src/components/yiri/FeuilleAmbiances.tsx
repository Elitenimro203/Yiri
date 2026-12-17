import { useEffect, useRef, useState } from 'react';
import { Ambiance, enregistrerAmbiances, listerAmbiances } from '../../api/ambiances';
import { ouvrirMusique } from '../../natif/alarmes';
import { compteCourant } from '../../api/client';
import { garderLeLien } from '../../lib/lien';
import { favorite, lireChoix, momentDe, ordonner, retenirChoix, scores } from '../../lib/memoireAmbiances';

// « ▶ Musique » : l'envie du moment, en un geste. Yiri ouvre la playlist
// choisie dans Boomplay (ou YouTube…), qui s'enchaîne toute seule. Yiri ne
// pilote pas le lecteur : il ouvre la bonne playlist, c'est tout.

const lienValide = (l: string) => /^https?:\/\//.test(l.trim());

export interface ContexteBloc {
  libelle: string;
  heure: string; // "HH:MM"
}

export default function FeuilleAmbiances({ onFermer, proposee, bloc }: { onFermer: () => void; proposee?: string | null; bloc?: ContexteBloc | null }) {
  const [ambiances, setAmbiances] = useState<Ambiance[] | null>(null);
  const [edition, setEdition] = useState(false);
  const [brouillon, setBrouillon] = useState<Ambiance[]>([]);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const fermer = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    listerAmbiances().then(setAmbiances).catch(() => setAmbiances([]));
    fermer.current?.focus();
    const echap = (e: KeyboardEvent) => e.key === 'Escape' && onFermer();
    window.addEventListener('keydown', echap);
    const ancien = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', echap); document.body.style.overflow = ancien; };
  }, [onFermer]);

  function modifier() {
    setBrouillon((ambiances ?? []).map((a) => ({ ...a })));
    setErreur(null);
    setEdition(true);
  }
  const changer = (i: number, champ: keyof Ambiance, v: string) =>
    setBrouillon((b) => b.map((a, j) => (j === i ? { ...a, [champ]: v } : a)));

  const invalide = brouillon.some((a) => !a.nom.trim() || (a.lien.trim() !== '' && !lienValide(a.lien)));

  async function enregistrer() {
    if (invalide) return;
    setEnvoi(true);
    setErreur(null);
    const propres = brouillon.map((a) => ({ nom: a.nom.trim(), lien: a.lien.trim(), detail: (a.detail ?? '').trim() }));
    try {
      await enregistrerAmbiances(propres);
      setAmbiances(propres);
      setEdition(false);
    } catch {
      setErreur('Impossible d’enregistrer tes ambiances.');
    } finally {
      setEnvoi(false);
    }
  }

  // Ce que tu choisis d'habitude pour ce bloc, à ce moment de la journée.
  const moment = momentDe(bloc?.heure ?? new Date().getHours());
  const poids = bloc ? scores(lireChoix(compteCourant()), bloc.libelle, moment, Date.now()) : new Map<string, number>();
  const liste = ordonner(ambiances ?? [], poids);
  const habituelle = bloc ? favorite(poids) : null;

  function lancer(a: Ambiance) {
    if (bloc) retenirChoix(compteCourant(), { bloc: bloc.libelle, moment, ambiance: a.nom, quand: Date.now() });
    void ouvrirMusique(a.lien);
  }
  function lancerPrevue(lien: string) {
    const a = (ambiances ?? []).find((x) => x.lien.trim() === lien.trim());
    if (a) lancer(a);
    else void ouvrirMusique(lien);
  }
  return (
    <div className="y-voile" onClick={onFermer}>
      <section className="y-feuille y-fiche" role="dialog" aria-modal="true" aria-label="Musique" onClick={(e) => e.stopPropagation()}>
        <div className="y-feuille-poignee" aria-hidden="true" />
        <button ref={fermer} type="button" className="y-fiche-fermer" aria-label="Fermer" onClick={onFermer}>×</button>
        <h2 className="y-fiche-titre y-fiche-titre-gauche">{edition ? 'Tes ambiances' : 'Quelle ambiance maintenant ?'}</h2>

        {!edition && (
          <>
            {proposee && lienValide(proposee) && (
              <button type="button" className="y-btn y-btn-principal" onClick={() => lancerPrevue(proposee)}>▶ L’ambiance prévue pour ce bloc</button>
            )}
            {ambiances == null && <p className="y-caption y-muted">Chargement…</p>}
            <ul className="y-ambiances" role="list">
              {liste.map((a, i) => (
                <li key={i}>
                  {lienValide(a.lien) ? (
                    <button type="button" className="y-ambiance" onClick={() => lancer(a)}>
                      <span className="y-ambiance-nom">▶ {a.nom}{a.nom === habituelle && <span className="y-ambiance-habituelle"> · ton choix habituel ici</span>}</span>
                      {a.detail && <span className="y-caption y-muted">{a.detail}</span>}
                    </button>
                  ) : (
                    <button type="button" className="y-ambiance y-ambiance-vide" onClick={modifier}>
                      <span className="y-ambiance-nom">{a.nom}</span>
                      <span className="y-caption y-muted">Ajoute le lien de ta playlist</span>
                    </button>
                  )}
                </li>
              ))}
            </ul>
            <button type="button" className="y-btn y-btn-secondaire" onClick={modifier}>Modifier mes ambiances</button>
          </>
        )}

        {edition && (
          <>
            <p className="y-caption y-muted">Dans Boomplay : ta playlist → Partager → Copier le lien, puis colle-le ici. Une playlist s’enchaîne seule, plus besoin de changer de morceau.</p>
            {brouillon.map((a, i) => (
              <div key={i} className="y-refl-champ y-ambiance-edition">
                <input className="y-champ" aria-label="Nom de l’ambiance" placeholder="Nom (ex. Rap)" value={a.nom} maxLength={60} onChange={(e) => changer(i, 'nom', e.target.value)} />
                <input className="y-champ" type="url" inputMode="url" aria-label="Lien de la playlist" placeholder="https://www.boomplay.com/playlists/…" value={a.lien} maxLength={1000} onChange={(e) => changer(i, 'lien', garderLeLien(e.target.value))} />
                <input className="y-champ" aria-label="Ce qu’on y trouve" placeholder="Ce qu’on y trouve (facultatif)" value={a.detail ?? ''} maxLength={200} onChange={(e) => changer(i, 'detail', e.target.value)} />
                {a.lien.trim() !== '' && !lienValide(a.lien) && <p className="y-caption y-erreur">Le lien doit commencer par https://</p>}
                <button type="button" className="y-lien-discret" onClick={() => setBrouillon((b) => b.filter((_, j) => j !== i))}>Retirer</button>
              </div>
            ))}
            {brouillon.length < 12 && (
              <button type="button" className="y-btn y-btn-secondaire" onClick={() => setBrouillon((b) => [...b, { nom: '', lien: '', detail: '' }])}>+ Ajouter une ambiance</button>
            )}
            {erreur && <p className="y-erreur" role="alert">{erreur}</p>}
            <button type="button" className="y-btn y-btn-principal" onClick={enregistrer} disabled={envoi || invalide}>{envoi ? 'Enregistrement…' : 'Enregistrer'}</button>
          </>
        )}
      </section>
    </div>
  );
}
