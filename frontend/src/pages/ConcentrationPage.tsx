import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import '../design/yiri-tokens.css';
import '../design/yiri-ui.css';
import { Rappel, listRappels } from '../api/notifications';
import { Construction, listerConstructions } from '../api/constructions';
import { Ambiance, Teinte, listerAmbiances, sonsDe, teinteDe } from '../api/ambiances';
import { creerAction } from '../api/actions';
import { creerObservation } from '../api/observations';
import { compteCourant } from '../api/client';
import { ouvrirMusique } from '../natif/alarmes';
import { blocsDuJour, libelleDuree, progression, situer } from '../lib/taJournee';
import { aujourdhuiLocal } from '../lib/dates';
import { favorite, lireChoix, momentDe, ordonner, retenirChoix, scores } from '../lib/memoireAmbiances';
import { prochainSon } from '../lib/tourDesSons';
import { NOM_GENRE, reconnaitre } from '../lib/sons';
import { signalerTraceAjoutee } from '../lib/evenements';
import { hauteursOnde, lireForme } from '../lib/formeAmbiance';
import Pochette from '../components/yiri/Pochette';
import {
  DUREE_SOUFFLE_S, Idee, RESPIRATIONS, decouperLibelle, enregistrerIdee, enregistrerIntention, intentionDuJour, intentionPrecedente,
  lireIdees, lireIntentions, oublierIdees, souffleA,
} from '../lib/flow';

// Entrer dans un bloc. Quatre temps, comme un rituel :
//   1. le seuil : une seule chose pour ce bloc, et l'ambiance qui va avec ;
//   2. trois respirations, puis la musique démarre ;
//   3. le bloc lui-même, en plein écran, qui s'efface quand tu travailles ;
//   4. la sortie : ce qui s'est passé, les idées posées en chemin.
// Rien n'est chronométré ni enregistré comme une mesure (vision §20) : pas de
// série, pas de score, rien de « raté ». Ce que Yiri retient reste sur le
// téléphone, pour te reproposer ton intention et ton ambiance.

type Etape = 'seuil' | 'souffle' | 'flow' | 'sortie';
const CALME_APRES_MS = 15_000;

function nomDuSon(a: Ambiance, i: number): string {
  const s = sonsDe(a)[i];
  if (!s) return '';
  const r = reconnaitre(s.lien);
  const titre = s.titre?.trim() || (r ? NOM_GENRE[r.genre] : 'Son');
  return r ? `${titre} · ${r.service}` : titre;
}

export default function ConcentrationPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const forme = useMemo(() => lireForme(location.search), [location.search]);
  const large = forme === 'disque' ? 76 : 92; // une onde se tient en carte, un disque en rond
  const compte = compteCourant();
  const jour = aujourdhuiLocal();
  const [rappels, setRappels] = useState<Rappel[]>([]);
  const [constructions, setConstructions] = useState<Construction[]>([]);
  const [ambiances, setAmbiances] = useState<Ambiance[]>([]);
  const [charge, setCharge] = useState(false);
  const [maintenant, setMaintenant] = useState(() => new Date());
  const verrou = useRef<{ release: () => Promise<void> } | null>(null);

  useEffect(() => {
    Promise.all([
      listRappels().catch(() => [] as Rappel[]),
      listerConstructions().catch(() => [] as Construction[]),
      listerAmbiances().catch(() => [] as Ambiance[]),
    ])
      .then(([r, c, a]) => { setRappels(r); setConstructions(c); setAmbiances(a); })
      .finally(() => setCharge(true));
    const t = window.setInterval(() => setMaintenant(new Date()), 15_000);
    // Garder l'écran allumé pendant le bloc (si le téléphone le permet).
    const nav = navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> } };
    nav.wakeLock?.request('screen').then((v) => { verrou.current = v; }).catch(() => {});
    return () => { window.clearInterval(t); verrou.current?.release().catch(() => {}); };
  }, []);

  const blocs = blocsDuJour(rappels, maintenant);
  const { courant, suivant } = situer(blocs, maintenant);
  // On garde le bloc avec lequel on est entré : s'il se termine, on le dit.
  const [idBloc, setIdBloc] = useState<number | null>(null);
  useEffect(() => { if (idBloc == null && courant) setIdBloc(courant.id); }, [courant, idBloc]);
  const actif = (idBloc != null ? blocs.find((b) => b.id === idBloc) : null) ?? courant;
  const prog = actif ? progression(blocs, actif, maintenant) : null;
  const finiParLeTemps = !!(actif && prog && prog.reste <= 0);
  const construction = actif?.idConstruction != null ? constructions.find((c) => c.id_construction === actif.idConstruction) ?? null : null;
  const libelle = actif?.libelle ?? '';
  const apres = suivant && actif && suivant.id !== actif.id ? suivant : null;

  // --- L'ambiance : celle prévue pour le bloc, sinon ton choix d'habitude ---
  const moment = momentDe(actif?.heure ?? maintenant.getHours());
  const poids = useMemo(() => (libelle ? scores(lireChoix(compte), libelle, moment, Date.now()) : new Map<string, number>()), [libelle, moment, compte]);
  const jouables = ambiances.filter((a) => sonsDe(a).length > 0);
  const prevue = actif?.musique ? jouables.find((a) => sonsDe(a).some((s) => s.lien === actif.musique!.trim())) ?? null : null;
  const habituelle = favorite(poids);
  const proposee = prevue ?? jouables.find((a) => a.nom === habituelle) ?? null;
  const ordre = [...(proposee ? [proposee] : []), ...ordonner(jouables, poids).filter((a) => a !== proposee)];
  const [choisie, setChoisie] = useState<string | null | undefined>(undefined); // undefined = pas encore choisi, null = silence
  const nomChoisi = choisie === undefined ? proposee?.nom ?? ordre[0]?.nom ?? null : choisie;
  const ambiance = ordre.find((a) => a.nom === nomChoisi) ?? null;
  const teinte: Teinte = ambiance ? teinteDe(ambiance, Math.max(0, ambiances.indexOf(ambiance))) : 'nuit';
  const [sonEnCours, setSonEnCours] = useState<number | null>(null);

  // --- L'intention ---
  const intentions = useMemo(() => lireIntentions(compte), [compte]);
  const [intention, setIntention] = useState('');
  const [intentionLue, setIntentionLue] = useState(false);
  useEffect(() => {
    if (!intentionLue && libelle) { setIntention(intentionDuJour(intentions, libelle, jour) ?? ''); setIntentionLue(true); }
  }, [libelle, intentions, jour, intentionLue]);
  const precedente = libelle ? intentionPrecedente(intentions, libelle, jour) : null;

  // --- Les étapes ---
  const [etape, setEtape] = useState<Etape>('seuil');
  const [debutSouffle, setDebutSouffle] = useState(0);
  const [tic, setTic] = useState(0);
  const [sortieAnticipee, setSortieAnticipee] = useState(false);

  const lancer = useCallback((a: Ambiance | null) => {
    if (!a || !libelle) return;
    const sons = sonsDe(a);
    if (sons.length === 0) return;
    retenirChoix(compte, { bloc: libelle, moment, ambiance: a.nom, quand: Date.now() });
    const i = prochainSon(compte, a.nom, sons.length);
    setSonEnCours(i);
    void ouvrirMusique(sons[i].lien);
  }, [compte, libelle, moment]);

  function franchir(avecSouffle: boolean) {
    if (libelle) enregistrerIntention(compte, libelle, intention, jour);
    if (avecSouffle) {
      setDebutSouffle(Date.now());
      setEtape('souffle');
    } else {
      lancer(ambiance);
      setEtape('flow');
    }
  }
  const finirSouffle = useCallback(() => { lancer(ambiance); setEtape('flow'); }, [lancer, ambiance]);

  // Le souffle avance seul, puis on entre.
  useEffect(() => {
    if (etape !== 'souffle') return;
    const t = window.setInterval(() => setTic((k) => k + 1), 100);
    return () => window.clearInterval(t);
  }, [etape]);
  const souffle = souffleA(etape === 'souffle' ? (Date.now() - debutSouffle) / 1000 : 0);
  useEffect(() => { if (etape === 'souffle' && souffle.phase === 'fini') finirSouffle(); }, [etape, souffle.phase, finirSouffle, tic]);

  // Le bloc se termine pendant que tu es dedans : on passe à la sortie.
  useEffect(() => { if (etape === 'flow' && finiParLeTemps) setEtape('sortie'); }, [etape, finiParLeTemps]);

  // L'écran s'efface quand tu ne le touches plus : il ne reste que le temps.
  const [calme, setCalme] = useState(false);
  const minuteur = useRef<number | null>(null);
  const reveiller = useCallback(() => {
    setCalme(false);
    if (minuteur.current) window.clearTimeout(minuteur.current);
    minuteur.current = window.setTimeout(() => setCalme(true), CALME_APRES_MS);
  }, []);
  useEffect(() => {
    if (etape !== 'flow') { setCalme(false); return; }
    reveiller();
    return () => { if (minuteur.current) window.clearTimeout(minuteur.current); };
  }, [etape, reveiller]);

  // --- Pendant le bloc ---
  const [changer, setChanger] = useState(false);
  const [ideeOuverte, setIdeeOuverte] = useState(false);
  const [idee, setIdee] = useState('');
  const [idees, setIdees] = useState<Idee[]>([]);
  useEffect(() => { if (libelle) setIdees(lireIdees(compte, jour, libelle)); }, [compte, jour, libelle]);
  function poserIdee() {
    if (!idee.trim() || !libelle) { setIdeeOuverte(false); return; }
    enregistrerIdee(compte, jour, libelle, idee);
    setIdees(lireIdees(compte, jour, libelle));
    setIdee('');
    setIdeeOuverte(false);
  }

  // --- La sortie ---
  const [trace, setTrace] = useState('');
  const [traceEnvoyee, setTraceEnvoyee] = useState<'non' | 'envoi' | 'oui' | 'erreur'>('non');
  const [ideesGardees, setIdeesGardees] = useState<number[]>([]);
  const [avis, setAvis] = useState<'oui' | 'non' | null>(null);
  useEffect(() => { if (etape === 'sortie') setTrace((t) => t || intention); }, [etape, intention]);

  async function poserTrace() {
    if (!trace.trim()) return;
    setTraceEnvoyee('envoi');
    try {
      await creerAction({ id_axe: actif?.idConstruction ?? null, date_action: jour, contenu: trace.trim() });
      signalerTraceAjoutee();
      setTraceEnvoyee('oui');
    } catch {
      setTraceEnvoyee('erreur');
    }
  }
  async function garderIdee(k: number) {
    try {
      await creerObservation({ contenu: idees[k].texte, id_axe: actif?.idConstruction ?? null });
      signalerTraceAjoutee();
      setIdeesGardees((g) => [...g, k]);
    } catch {
      /* hors ligne : l'idée reste sur le téléphone */
    }
  }
  function repondreAmbiance(r: 'oui' | 'non') {
    setAvis(r);
    // « Oui » : cette ambiance compte double la prochaine fois pour ce bloc.
    if (r === 'oui' && ambiance && libelle) retenirChoix(compte, { bloc: libelle, moment, ambiance: ambiance.nom, quand: Date.now() });
  }
  function terminer() {
    if (libelle) oublierIdees(compte, jour, libelle);
    navigate('/today');
  }

  // Le nom du bloc en très grand, et l'onde de l'ambiance sur toute la largeur.
  const nomBloc = decouperLibelle(libelle);
  const vague = useMemo(() => (ambiance ? hauteursOnde(ambiance.nom, 30) : Array.from({ length: 30 }, () => 14)), [ambiance]);
  const titreGeant = (classe: string) => (
    <h1 className={classe}>
      {nomBloc.tete}
      {nomBloc.suite && <span className={`${classe}-suite`}>{nomBloc.suite}</span>}
    </h1>
  );

  return (
    <main
      className={`yiri y-flow y-flow-${etape}${calme ? ' y-flow-calme' : ''}`}
      data-yiri-theme="noir"
      data-teinte={teinte}
      onPointerDown={etape === 'flow' ? reveiller : undefined}
    >
      <div className="y-flow-aura" aria-hidden="true" />
      <div className="y-flow-arcs" aria-hidden="true" />

      {charge && !actif && (
        <section className="y-flow-page">
          <header className="y-flow-haut">
            <button type="button" className="y-flow-retour" onClick={() => navigate(-1)}>‹ Aujourd’hui</button>
          </header>
          <h1 className="y-flow-titre">Pas de bloc en cours.</h1>
          <p className="y-flow-doux">{suivant ? `Ton prochain bloc commence à ${suivant.heure} : ${suivant.libelle}.` : 'Plus rien de prévu aujourd’hui.'}</p>
        </section>
      )}

      {actif && prog && etape === 'seuil' && (
        <section className="y-flow-page">
          <header className="y-flow-haut">
            <button type="button" className="y-flow-retour" onClick={() => navigate(-1)}>‹ Aujourd’hui</button>
            <span className="y-flow-heures">{actif.heure} → {prog.fin}</span>
          </header>
          <p className="y-flow-sur">Entrer dans le bloc · encore {libelleDuree(prog.reste)}</p>
          {titreGeant('y-flow-titre')}
          {construction && <p className="y-flow-construction"><span className="y-flow-point" aria-hidden="true" />{construction.nom}</p>}
          <span className="y-flow-tissage" aria-hidden="true" />

          <label className="y-flow-question" htmlFor="y-flow-intention">Une seule chose pour ce bloc</label>
          <textarea
            id="y-flow-intention"
            className="y-flow-intention"
            rows={2}
            maxLength={200}
            placeholder="Ex. : écrire la requête des ventes par mois"
            value={intention}
            onChange={(e) => setIntention(e.target.value)}
          />
          {precedente && !intention.trim() && (
            <button type="button" className="y-flow-reprendre" onClick={() => setIntention(precedente.texte)}>
              ↺ La dernière fois : {precedente.texte}
            </button>
          )}

          <p className="y-flow-question y-flow-espace">L’ambiance</p>
          <div className={`y-flow-disques y-flow-formes-${forme}`} role="radiogroup" aria-label="Ambiance pour ce bloc">
            {ordre.map((a) => (
              <button key={a.nom} type="button" role="radio" aria-checked={a.nom === nomChoisi} className="y-flow-choix" onClick={() => setChoisie(a.nom)}>
                <Pochette forme={forme} nom={a.nom} teinte={teinteDe(a, ambiances.indexOf(a))} taille={large} hauteur={116} />
                <span className="y-flow-choix-nom">{a.nom}</span>
                {a === proposee && <span className="y-flow-choix-tag">{prevue ? 'prévue ici' : 'ton choix ici'}</span>}
              </button>
            ))}
            <button type="button" role="radio" aria-checked={nomChoisi === null} className="y-flow-choix" onClick={() => setChoisie(null)}>
              <Pochette forme={forme} silence taille={large} hauteur={116} />
              <span className="y-flow-choix-nom">Silence</span>
            </button>
          </div>

          <div className="y-flow-pied">
            <button type="button" className="y-flow-entrer" onClick={() => franchir(true)}>
              Entrer
              <span className="y-flow-entrer-sous">trois respirations, puis {ambiance ? ambiance.nom : 'le silence'}</span>
            </button>
            <button type="button" className="y-flow-direct" onClick={() => franchir(false)}>Entrer tout de suite</button>
          </div>
        </section>
      )}

      {actif && etape === 'souffle' && (
        <section className="y-flow-page y-flow-centre" aria-live="polite">
          <div className="y-flow-souffle-scene">
            <span className="y-flow-souffle-halo" style={{ transform: `scale(${0.5 + 0.7 * souffle.ampleur})`, opacity: 0.35 + 0.5 * souffle.ampleur }} aria-hidden="true" />
            <span className="y-flow-souffle-cercle" style={{ transform: `scale(${0.42 + 0.58 * souffle.ampleur})` }} aria-hidden="true" />
            <span className="y-flow-souffle-anneau" aria-hidden="true" />
            <span className="y-flow-souffle-mot">
              {souffle.phase === 'inspire' ? 'Inspire' : 'Expire'}
              <span className="y-flow-souffle-compte">{souffle.compte}</span>
            </span>
          </div>
          {intention.trim() && <p className="y-flow-citation">« {intention.trim()} »</p>}
          <p className="y-flow-souffle-rang">
            {Array.from({ length: RESPIRATIONS }, (_, k) => <span key={k} className={`y-flow-perle${k < souffle.respiration ? ' y-flow-perle-pleine' : ''}`} aria-hidden="true" />)}
            <span>Respiration {souffle.respiration} sur {RESPIRATIONS}</span>
          </p>
          <button type="button" className="y-flow-direct" onClick={finirSouffle}>Passer</button>
          <span className="y-sr">Trois respirations de {DUREE_SOUFFLE_S / RESPIRATIONS} secondes.</span>
        </section>
      )}

      {actif && prog && etape === 'flow' && (
        <section className="y-flow-page y-flow-dedans">
          <header className="y-flow-haut y-flow-efface">
            <span className="y-flow-heures">{actif.libelle}</span>
            <button type="button" className="y-flow-retour" onClick={() => { setSortieAnticipee(true); setEtape('sortie'); }}>Sortir</button>
          </header>

          <p className="y-flow-sur y-flow-efface">En ce moment</p>
          {titreGeant('y-flow-geant')}

          <div className={`y-flow-vague${ambiance ? '' : ' y-flow-vague-silence'}`} aria-hidden="true">
            {vague.map((h, k) => <i key={k} style={{ height: `${Math.min(100, h * 1.15)}%`, animationDelay: `${-((k * 0.37) % 1.6).toFixed(2)}s` }} />)}
          </div>

          <div className="y-flow-tuiles" aria-live="polite">
            <div className="y-flow-tuile y-flow-tuile-accent">
              <span className="y-flow-tuile-val">{libelleDuree(prog.reste)}</span>
              <span className="y-flow-tuile-leg">encore</span>
            </div>
            <div className="y-flow-tuile y-flow-efface">
              <span className="y-flow-tuile-val">{prog.fin}</span>
              <span className="y-flow-tuile-leg">fin du bloc</span>
            </div>
          </div>
          {intention.trim()
            ? (
              <div className="y-flow-carte-verre y-flow-efface">
                <span className="y-flow-tuile-leg">Une seule chose</span>
                <p className="y-flow-carte-texte">{intention.trim()}</p>
              </div>
            )
            : <p className="y-flow-doux y-flow-efface y-flow-seul">Juste toi et ce bloc.</p>}

          <div className="y-flow-bas y-flow-efface">
            {changer && (
              <div className="y-flow-envies" role="group" aria-label="Changer d’envie">
                {ordre.map((a) => (
                  <button key={a.nom} type="button" className={`y-flow-envie${a.nom === nomChoisi ? ' y-flow-envie-active' : ''}`} data-teinte={teinteDe(a, ambiances.indexOf(a))}
                    onClick={() => { setChoisie(a.nom); setChanger(false); lancer(a); }}>
                    {a.nom}
                  </button>
                ))}
              </div>
            )}
            {ambiance ? (
              <div className="y-flow-lecteur">
                <Pochette forme={forme} nom={ambiance.nom} teinte={teinte} taille={52} vivant />
                <span className="y-flow-lecteur-texte">
                  <span className="y-flow-lecteur-nom">{ambiance.nom}</span>
                  <span className="y-flow-lecteur-son">{sonEnCours != null ? nomDuSon(ambiance, sonEnCours) : `${sonsDe(ambiance).length} sons, en alternance`}</span>
                </span>
                {sonsDe(ambiance).length > 1 && (
                  <button type="button" className="y-flow-rond" aria-label="Son suivant" onClick={() => lancer(ambiance)}>
                    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M5 6.5v11l7.5-5.5L5 6.5Zm7.5 0v11l7-5.5-7-5.5Z" fill="currentColor" /><rect x="19" y="6" width="2" height="12" rx="1" fill="currentColor" /></svg>
                  </button>
                )}
                <button type="button" className="y-flow-rond" aria-label="Changer d’envie" aria-expanded={changer} onClick={() => setChanger((c) => !c)}>
                  <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M9 17.5a2.5 2.5 0 1 1-2.5-2.5H9V5l10-2v11.5a2.5 2.5 0 1 1-2.5-2.5H19V6.6L11 8.2v9.3Z" fill="currentColor" /></svg>
                </button>
              </div>
            ) : (
              <button type="button" className="y-flow-lecteur y-flow-lecteur-vide" onClick={() => setChanger((c) => !c)}>
                <Pochette forme={forme} silence taille={52} />
                <span className="y-flow-lecteur-texte"><span className="y-flow-lecteur-nom">Silence</span><span className="y-flow-lecteur-son">Une envie de musique ? Choisis-la ici.</span></span>
              </button>
            )}

            {ideeOuverte ? (
              <form className="y-flow-idee" onSubmit={(e) => { e.preventDefault(); poserIdee(); }}>
                <input
                  autoFocus
                  className="y-flow-idee-champ"
                  value={idee}
                  maxLength={300}
                  placeholder="Note-la, elle t’attendra à la sortie"
                  onChange={(e) => setIdee(e.target.value)}
                />
                <button type="submit" className="y-flow-idee-poser">Poser</button>
              </form>
            ) : (
              <button type="button" className="y-flow-idee-ouvrir" onClick={() => setIdeeOuverte(true)}>
                + Une idée qui passe{idees.length > 0 ? ` · ${idees.length} posée${idees.length > 1 ? 's' : ''}` : ''}
              </button>
            )}
          </div>
        </section>
      )}

      {actif && etape === 'sortie' && (
        <section className="y-flow-page">
          <header className="y-flow-haut">
            <span className="y-flow-heures">{actif.libelle}</span>
            <span className="y-flow-heures">{actif.heure} → {prog?.fin ?? ''}</span>
          </header>
          <h1 className="y-flow-titre">{sortieAnticipee && !finiParLeTemps ? 'Tu sors du bloc.' : 'Le bloc est fini.'}</h1>
          <span className="y-flow-tissage" aria-hidden="true" />

          <label className="y-flow-question" htmlFor="y-flow-trace">Ce qui s’est passé</label>
          <textarea id="y-flow-trace" className="y-flow-intention y-flow-trace" rows={2} maxLength={500} value={trace} onChange={(e) => setTrace(e.target.value)} placeholder="En une phrase, ce que tu as fait" disabled={traceEnvoyee === 'oui'} />
          {traceEnvoyee === 'oui' ? (
            <p className="y-flow-pose">✓ Posé sur ton fil{construction ? ` · ${construction.nom}` : ''}</p>
          ) : (
            <button type="button" className="y-flow-secondaire" disabled={!trace.trim() || traceEnvoyee === 'envoi'} onClick={poserTrace}>
              {traceEnvoyee === 'envoi' ? 'Un instant…' : `Poser sur le fil${construction ? ` · ${construction.nom}` : ''}`}
            </button>
          )}
          {traceEnvoyee === 'erreur' && <p className="y-flow-doux">Pas de connexion pour l’instant. Ton texte reste ici, réessaie dans un moment.</p>}

          {idees.length > 0 && (
            <>
              <p className="y-flow-question y-flow-espace">{idees.length > 1 ? `${idees.length} idées posées en chemin` : 'Une idée posée en chemin'}</p>
              <ul className="y-flow-idees">
                {idees.map((i, k) => (
                  <li key={i.quand + i.texte} className="y-flow-idee-ligne">
                    <span>{i.texte}</span>
                    {ideesGardees.includes(k)
                      ? <span className="y-flow-pose">Gardée</span>
                      : <button type="button" className="y-flow-garder" onClick={() => garderIdee(k)}>Garder</button>}
                  </li>
                ))}
              </ul>
            </>
          )}

          {ambiance && (
            <div className="y-flow-avis">
              <Pochette forme={forme} nom={ambiance.nom} teinte={teinte} taille={40} />
              <span className="y-flow-avis-texte">{avis == null ? `${ambiance.nom} t’a aidé à entrer ?` : avis === 'oui' ? `Noté : ${ambiance.nom} passera en premier pour ce bloc.` : 'D’accord, rien ne change.'}</span>
              {avis == null && (
                <span className="y-flow-avis-choix">
                  <button type="button" className="y-flow-puce" onClick={() => repondreAmbiance('oui')}>Oui</button>
                  <button type="button" className="y-flow-puce" onClick={() => repondreAmbiance('non')}>Pas cette fois</button>
                </span>
              )}
            </div>
          )}

          {apres && (
            <div className="y-flow-ensuite">
              <span className="y-flow-ensuite-heure">{apres.heure}</span>
              <span className="y-flow-lecteur-texte">
                <span className="y-flow-lecteur-nom">Ensuite · {apres.libelle}</span>
                <span className="y-flow-lecteur-son">D’ici là, lève-toi, bois de l’eau, loin de l’écran.</span>
              </span>
            </div>
          )}

          <div className="y-flow-pied">
            <button type="button" className="y-flow-entrer" onClick={terminer}>Retour à ma journée</button>
          </div>
        </section>
      )}
    </main>
  );
}
