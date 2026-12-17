import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Ambiance, Son, TEINTES, Teinte, enregistrerAmbiances, listerAmbiances, sonsDe, teinteDe } from '../../api/ambiances';
import { ouvrirMusique } from '../../natif/alarmes';
import { compteCourant } from '../../api/client';
import { lienDans } from '../../lib/lien';
import { favorite, lireChoix, momentDe, ordonner, retenirChoix, scores } from '../../lib/memoireAmbiances';
import { NOM_GENRE, effet, reconnaitre, titreDans } from '../../lib/sons';
import { prochainSon } from '../../lib/tourDesSons';

// « ▶ Musique » : l'envie du moment, en un geste. Chaque ambiance est une
// tuile de couleur qui range un ou plusieurs sons (playlists Boomplay,
// YouTube…). Un geste ouvre le son suivant de l'ambiance, qui s'enchaîne
// seul. Ranger un nouveau son : coller (ou partager) le lien, choisir
// l'ambiance, c'est rangé.

export interface ContexteBloc {
  libelle: string;
  heure: string; // "HH:MM"
  fin?: string | null;
}

type Vue = { nom: 'envie' } | { nom: 'ranger'; cible: number | null } | { nom: 'fiche'; index: number };

const NOM_TEINTE: Record<Teinte, string> = { ambre: 'Ambre', braise: 'Braise', nuit: 'Nuit', violet: 'Violet', lagune: 'Lagune', sable: 'Sable' };

function metaDe(a: Ambiance): string {
  const sons = sonsDe(a);
  if (sons.length === 0) return 'Range un premier son';
  if (sons.length === 1) {
    const r = reconnaitre(sons[0].lien);
    return r ? `${NOM_GENRE[r.genre]} · ${r.service}` : '1 son';
  }
  return `${sons.length} sons, en alternance`;
}

function nomDuSon(s: Son): string {
  if (s.titre?.trim()) return s.titre.trim();
  const r = reconnaitre(s.lien);
  return r ? `${NOM_GENRE[r.genre]} ${r.service}` : 'Son';
}

export default function FeuilleAmbiances({ onFermer, proposee, bloc, ranger }: { onFermer: () => void; proposee?: string | null; bloc?: ContexteBloc | null; ranger?: string | null }) {
  const [ambiances, setAmbiances] = useState<Ambiance[] | null>(null);
  const [vue, setVue] = useState<Vue>(ranger ? { nom: 'ranger', cible: null } : { nom: 'envie' });
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  // Ranger un son
  const [texte, setTexte] = useState(ranger ? lienDans(ranger) ?? ranger : '');
  const [titre, setTitre] = useState(ranger ? titreDans(ranger) : '');
  const [cible, setCible] = useState<number | 'nouvelle' | null>(null);
  const [nouveauNom, setNouveauNom] = useState('');
  // Fiche d'une ambiance
  const [brouillon, setBrouillon] = useState<Ambiance | null>(null);
  const fermer = useRef<HTMLButtonElement>(null);
  // La feuille s'affiche au-dessus de tout (barre du bas comprise) : elle est
  // posée à la racine du document, avec le thème de l'écran qui l'ouvre.
  const ancre = useRef<HTMLSpanElement>(null);
  const [theme, setTheme] = useState<string | null>(null);
  useLayoutEffect(() => {
    setTheme(ancre.current?.closest('[data-yiri-theme]')?.getAttribute('data-yiri-theme') ?? 'blanc');
  }, []);

  useEffect(() => {
    listerAmbiances().then(setAmbiances).catch(() => setAmbiances([]));
    const echap = (e: KeyboardEvent) => e.key === 'Escape' && onFermer();
    window.addEventListener('keydown', echap);
    const ancien = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', echap); document.body.style.overflow = ancien; };
  }, [onFermer]);
  useEffect(() => { if (theme) fermer.current?.focus(); }, [theme]);

  const liste0 = ambiances ?? [];
  // Ce que tu choisis d'habitude pour ce bloc, à ce moment de la journée.
  const moment = momentDe(bloc?.heure ?? new Date().getHours());
  const poids = bloc ? scores(lireChoix(compteCourant()), bloc.libelle, moment, Date.now()) : new Map<string, number>();
  const habituelle = bloc ? favorite(poids) : null;
  const prevue = proposee ? liste0.find((a) => sonsDe(a).some((s) => s.lien === proposee.trim())) ?? null : null;
  const vedette = prevue ?? liste0.find((a) => a.nom === habituelle && sonsDe(a).length > 0) ?? null;
  const grille = ordonner(liste0, poids).filter((a) => a !== vedette);

  async function sauver(suite: Ambiance[]): Promise<boolean> {
    setEnvoi(true);
    setErreur(null);
    try {
      const r = await enregistrerAmbiances(suite);
      setAmbiances(r);
      return true;
    } catch {
      setErreur('Impossible d’enregistrer pour l’instant. Réessaie dans un instant.');
      return false;
    } finally {
      setEnvoi(false);
    }
  }

  function lancer(a: Ambiance) {
    const sons = sonsDe(a);
    if (sons.length === 0) { ouvrirRanger(liste0.indexOf(a)); return; }
    if (bloc) retenirChoix(compteCourant(), { bloc: bloc.libelle, moment, ambiance: a.nom, quand: Date.now() });
    const i = prochainSon(compteCourant(), a.nom, sons.length);
    void ouvrirMusique(sons[i].lien);
  }
  function lancerPrevue() {
    if (prevue) lancer(prevue);
    else if (proposee) void ouvrirMusique(proposee);
  }

  function ouvrirRanger(index: number | null) {
    setTexte('');
    setTitre('');
    setCible(index != null && index >= 0 ? index : null);
    setNouveauNom('');
    setErreur(null);
    setVue({ nom: 'ranger', cible: index });
  }
  function ouvrirFiche(index: number) {
    const a = index >= 0 ? liste0[index] : { nom: '', lien: '', sons: [], teinte: TEINTES[liste0.length % TEINTES.length] };
    setBrouillon({ ...a, sons: sonsDe(a).map((s) => ({ ...s })), teinte: a.teinte || teinteDe(a, Math.max(0, index)) });
    setErreur(null);
    setVue({ nom: 'fiche', index });
  }

  async function collerDepuisLePressePapiers() {
    try {
      const t = await navigator.clipboard.readText();
      changerTexte(t);
    } catch {
      setErreur('Colle le lien dans le champ (appui long → Coller).');
    }
  }
  function changerTexte(t: string) {
    // On garde le lien seul dans le champ, et le titre que le partage donne.
    const l = lienDans(t);
    setTexte(l ?? t);
    if (l && !titre.trim()) setTitre(titreDans(t));
  }
  const lien = lienDans(texte) ?? '';
  const reconnu = lien ? reconnaitre(lien) : null;
  const nomCible = cible === 'nouvelle' ? nouveauNom.trim() : cible != null ? liste0[cible]?.nom : '';
  const pretARanger = !!reconnu && !!nomCible && !envoi;

  async function rangerLeSon() {
    if (!pretARanger) return;
    const son: Son = { lien, titre: titre.trim() };
    let suite: Ambiance[];
    if (cible === 'nouvelle') {
      suite = [...liste0, { nom: nouveauNom.trim(), lien, sons: [son], teinte: teinteDe({ nom: nouveauNom, lien: '' }, liste0.length) }];
    } else {
      suite = liste0.map((a, j) => (j === cible ? { ...a, sons: [...sonsDe(a), son] } : a));
    }
    if (await sauver(suite)) setVue({ nom: 'envie' });
  }

  async function enregistrerFiche() {
    if (!brouillon || vue.nom !== 'fiche' || !brouillon.nom.trim()) return;
    const suite = vue.index >= 0 ? liste0.map((a, j) => (j === vue.index ? brouillon : a)) : [...liste0, brouillon];
    if (await sauver(suite)) setVue({ nom: 'envie' });
  }
  async function supprimerFiche() {
    if (vue.nom !== 'fiche' || vue.index < 0) return;
    if (await sauver(liste0.filter((_, j) => j !== vue.index))) setVue({ nom: 'envie' });
  }

  const retour = vue.nom !== 'envie' && (
    <button type="button" className="y-amb-retour" onClick={() => setVue({ nom: 'envie' })}>← Ambiances</button>
  );

  if (!theme) return <span ref={ancre} hidden />;
  return createPortal(
    <div className="yiri y-amb-racine" data-yiri-theme={theme}>
    <div className="y-voile" onClick={onFermer}>
      <section className="y-feuille y-fiche y-amb" role="dialog" aria-modal="true" aria-label="Musique" onClick={(e) => e.stopPropagation()}>
        <div className="y-feuille-poignee" aria-hidden="true" />
        <button ref={fermer} type="button" className="y-fiche-fermer" aria-label="Fermer" onClick={onFermer}>×</button>

        {vue.nom === 'envie' && (
          <>
            <header className="y-amb-tete">
              <h2 className="y-fiche-titre y-fiche-titre-gauche">Quelle envie maintenant ?</h2>
              {bloc && <p className="y-amb-contexte">Pendant <strong>{bloc.libelle}</strong>{bloc.fin ? ` · jusqu’à ${bloc.fin}` : ''}</p>}
            </header>
            {ambiances == null && <p className="y-caption y-muted">Chargement…</p>}
            {vedette ? (
              <button type="button" className="y-amb-vedette" data-teinte={teinteDe(vedette, liste0.indexOf(vedette))} onClick={() => (vedette === prevue ? lancerPrevue() : lancer(vedette))}>
                <span className="y-amb-vedette-raison">{vedette === prevue ? 'Prévue pour ce bloc' : 'Ton choix ici, d’habitude'}</span>
                <span className="y-amb-vedette-nom">{vedette.nom}</span>
                <span className="y-amb-vedette-meta">{metaDe(vedette)}</span>
                <span className="y-amb-lecture" aria-hidden="true">▶</span>
              </button>
            ) : proposee && !prevue ? (
              <button type="button" className="y-btn y-btn-principal" onClick={lancerPrevue}>▶ Le son prévu pour ce bloc</button>
            ) : null}
            <ul className="y-amb-grille" role="list">
              {grille.map((a) => {
                const i = liste0.indexOf(a);
                const vide = sonsDe(a).length === 0;
                return (
                  <li key={i} className="y-amb-case">
                    <button type="button" className={`y-amb-tuile${vide ? ' y-amb-tuile-vide' : ''}`} data-teinte={teinteDe(a, i)} onClick={() => lancer(a)} aria-label={vide ? `${a.nom} : ranger un premier son` : `Lancer ${a.nom}`}>
                      <span className="y-amb-tuile-nom">{a.nom}</span>
                      <span className="y-amb-tuile-meta">{vide ? '+ Range un premier son' : metaDe(a)}</span>
                      {a.nom === habituelle && <span className="y-amb-pastille">ton choix ici</span>}
                    </button>
                    <button type="button" className="y-amb-plus" aria-label={`Ouvrir ${a.nom}`} onClick={() => ouvrirFiche(i)}>⋯</button>
                  </li>
                );
              })}
              {liste0.length < 12 && ambiances != null && (
                <li className="y-amb-case">
                  <button type="button" className="y-amb-tuile y-amb-tuile-nouvelle" onClick={() => ouvrirFiche(-1)}>
                    <span className="y-amb-tuile-nom">+ Nouvelle ambiance</span>
                    <span className="y-amb-tuile-meta">Une envie de plus</span>
                  </button>
                </li>
              )}
            </ul>
            <button type="button" className="y-btn y-btn-secondaire y-amb-ranger" onClick={() => ouvrirRanger(null)}>
              ♪ Ranger un son
            </button>
            <p className="y-caption y-muted y-amb-astuce">Depuis Boomplay, tu peux aussi faire Partager → Yiri.</p>
          </>
        )}

        {vue.nom === 'ranger' && (
          <>
            <header className="y-amb-tete">
              <h2 className="y-fiche-titre y-fiche-titre-gauche">Ranger un son</h2>
              {retour}
            </header>
            <div className="y-amb-coller">
              <input className="y-champ" type="url" inputMode="url" aria-label="Lien du son" placeholder="Colle le lien (Boomplay, YouTube…)" value={texte} maxLength={1000} onChange={(e) => changerTexte(e.target.value)} />
              <button type="button" className="y-puce" onClick={collerDepuisLePressePapiers}>Coller</button>
            </div>
            {texte.trim() !== '' && !reconnu && <p className="y-caption y-erreur">Je ne trouve pas de lien qui commence par https:// dans ce texte.</p>}
            {reconnu && (
              <div className="y-amb-carte-son">
                <span className="y-amb-note" aria-hidden="true">♪</span>
                <div className="y-amb-carte-texte">
                  <input className="y-amb-titre" aria-label="Nom du son" placeholder={`${NOM_GENRE[reconnu.genre]} ${reconnu.service}`} value={titre} maxLength={80} onChange={(e) => setTitre(e.target.value)} />
                  <span className="y-amb-carte-meta">
                    <span className={`y-amb-genre${reconnu.enchaine ? '' : ' y-amb-genre-seul'}`}>{NOM_GENRE[reconnu.genre]}</span>
                    {reconnu.service} · {effet(reconnu)}
                  </span>
                </div>
              </div>
            )}
            {reconnu?.genre === 'morceau' && (
              <p className="y-amb-conseil">Un morceau seul s’arrête après lui, et tu devras relancer. Pour que la musique continue sans toi, partage plutôt la playlist qui le contient.</p>
            )}
            <fieldset className="y-amb-choix">
              <legend className="y-label">Dans quelle ambiance ?</legend>
              <div className="y-puces" role="radiogroup">
                {liste0.map((a, i) => (
                  <button key={i} type="button" role="radio" aria-checked={cible === i} className="y-puce y-amb-puce" onClick={() => setCible(i)}>
                    <span className="y-amb-point" data-teinte={teinteDe(a, i)} aria-hidden="true" />{a.nom}
                  </button>
                ))}
                {liste0.length < 12 && (
                  <button type="button" role="radio" aria-checked={cible === 'nouvelle'} className="y-puce" onClick={() => setCible('nouvelle')}>+ Nouvelle</button>
                )}
              </div>
              {cible === 'nouvelle' && (
                <input className="y-champ" aria-label="Nom de la nouvelle ambiance" placeholder="Nom (ex. Afro chill)" value={nouveauNom} maxLength={60} onChange={(e) => setNouveauNom(e.target.value)} />
              )}
            </fieldset>
            {erreur && <p className="y-erreur" role="alert">{erreur}</p>}
            <button type="button" className="y-btn y-btn-principal" disabled={!pretARanger} onClick={rangerLeSon}>
              {envoi ? 'Rangement…' : nomCible ? `Ranger dans ${nomCible}` : 'Ranger'}
            </button>
          </>
        )}

        {vue.nom === 'fiche' && brouillon && (
          <>
            <header className="y-amb-entete" data-teinte={brouillon.teinte || 'nuit'}>
              {retour}
              <input className="y-amb-entete-nom" aria-label="Nom de l’ambiance" placeholder="Nom de l’ambiance" value={brouillon.nom} maxLength={60} onChange={(e) => setBrouillon({ ...brouillon, nom: e.target.value })} />
              <span className="y-amb-entete-meta">{metaDe(brouillon)}</span>
            </header>
            <div className="y-amb-teintes" role="radiogroup" aria-label="Couleur">
              {TEINTES.map((t) => (
                <button key={t} type="button" role="radio" aria-checked={brouillon.teinte === t} aria-label={NOM_TEINTE[t]} className="y-amb-teinte" data-teinte={t} onClick={() => setBrouillon({ ...brouillon, teinte: t })} />
              ))}
            </div>
            <input className="y-champ" aria-label="Ce qu’on y trouve" placeholder="Ce qu’on y trouve (facultatif)" value={brouillon.detail ?? ''} maxLength={200} onChange={(e) => setBrouillon({ ...brouillon, detail: e.target.value })} />
            <ul className="y-amb-sons" role="list">
              {(brouillon.sons ?? []).map((s, j) => {
                const r = reconnaitre(s.lien);
                return (
                  <li key={j} className="y-amb-son">
                    <span className="y-amb-note" aria-hidden="true">♪</span>
                    <span className="y-amb-son-texte">
                      <span className="y-amb-son-nom">{nomDuSon(s)}</span>
                      {r && <span className="y-amb-carte-meta"><span className={`y-amb-genre${r.enchaine ? '' : ' y-amb-genre-seul'}`}>{NOM_GENRE[r.genre]}</span>{r.service}</span>}
                    </span>
                    <button type="button" className="y-amb-son-jouer" aria-label={`Écouter ${nomDuSon(s)}`} onClick={() => void ouvrirMusique(s.lien)}>▶</button>
                    <button type="button" className="y-amb-son-retirer" aria-label={`Retirer ${nomDuSon(s)}`} onClick={() => setBrouillon({ ...brouillon, sons: (brouillon.sons ?? []).filter((_, k) => k !== j) })}>×</button>
                  </li>
                );
              })}
              {(brouillon.sons ?? []).length === 0 && <li className="y-caption y-muted">Aucun son pour l’instant.</li>}
            </ul>
            {vue.index >= 0 && <button type="button" className="y-btn y-btn-secondaire" onClick={() => ouvrirRanger(vue.index)}>♪ Ranger un son ici</button>}
            {(brouillon.sons ?? []).length > 1 && <p className="y-caption y-muted">Yiri ouvre un son différent à chaque fois, dans cet ordre.</p>}
            {erreur && <p className="y-erreur" role="alert">{erreur}</p>}
            <button type="button" className="y-btn y-btn-principal" onClick={enregistrerFiche} disabled={envoi || !brouillon.nom.trim()}>{envoi ? 'Enregistrement…' : 'Enregistrer'}</button>
            {vue.index >= 0 && <button type="button" className="y-lien-discret y-amb-supprimer" onClick={supprimerFiche}>Supprimer cette ambiance</button>}
          </>
        )}
      </section>
    </div>
    </div>,
    document.body,
  );
}
