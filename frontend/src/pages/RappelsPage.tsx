import { useCallback, useEffect, useRef, useState } from 'react';
import { ouvrirMusique } from '../natif/alarmes';
import { Ambiance, listerAmbiances, sonsDe, teinteDe } from '../api/ambiances';
import { Link } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import { activerNotifications, ActivationResultat } from '../api/push';
import { Rappel, listRappels, creerRappel, modifierRappel, supprimerRappel } from '../api/notifications';
import { garderLeLien, lienDans } from '../lib/lien';
import { idReveilDuMatin } from '../natif/evenements';
import { Construction, listerConstructions } from '../api/constructions';
import { grouperConstructions } from '../lib/constructions';
import { JOURS, libelleJours, libellePeriode } from '../lib/rappels';
import { formatJourLocal } from '../lib/dates';
import { ElementFrise, blocsDuJour, friseDuJour, heureDe, horsPeriode, jourIsoDe, libelleDuree, minutes, semaineDe, valableLe } from '../lib/taJournee';
import Icone from '../components/yiri/Icone';
import Pochette from '../components/yiri/Pochette';
import SignesTelephone from '../components/yiri/SignesTelephone';
import { estAppliAndroid } from '../natif/alarmes';
import { useApparence } from '../design/apparence';
import '../design/yiri-tokens.css';
import '../design/yiri-ui.css';

// « Ta journée » : le cadre que tu t'es donné, heure par heure. Une frise
// pour voir où tu en es, une fiche pour chaque bloc, et les signes (les
// notifications) proposés une fois, clairement, sans insister.

const MESSAGES_ACTIVATION: Record<ActivationResultat, string> = {
  active: 'Notifications activées sur cet appareil.',
  refuse: "Permission refusée — active-la dans les réglages du navigateur si tu changes d'avis.",
  non_supporte: "Ton navigateur ne supporte pas les notifications push. Sur iPhone, ajoute d'abord l'app à l'écran d'accueil (Safari → Partager → Sur l'écran d'accueil), puis réessaie depuis l'app installée.",
  erreur: "Erreur lors de l'activation — réessaie, ou vérifie que le serveur est bien configuré.",
};
const CLE_PLUS_TARD = 'yiri.signes.plusTard';
const SEPT_JOURS = 7 * 24 * 3600 * 1000;
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const majuscule = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function permissionActuelle(): NotificationPermission | 'absente' {
  return typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'absente';
}
function plusTardRecent(): boolean {
  try { return Date.now() - Number(window.localStorage.getItem(CLE_PLUS_TARD) ?? 0) < SEPT_JOURS; } catch { return false; }
}

type Formulaire = { mode: 'nouveau' | 'modifier'; id?: number };

/** Une feuille qui monte du bas : se ferme au voile, à la croix et avec Échap. */
function Feuille({ titre, onFermer, children }: { titre: string; onFermer: () => void; children: React.ReactNode }) {
  const fermer = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const avant = document.activeElement as HTMLElement | null;
    fermer.current?.focus();
    const echap = (e: KeyboardEvent) => e.key === 'Escape' && onFermer();
    window.addEventListener('keydown', echap);
    const ancien = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', echap); document.body.style.overflow = ancien; avant?.focus?.(); };
  }, [onFermer]);
  return (
    <div className="y-voile" onClick={onFermer}>
      <section className="y-feuille y-fiche" role="dialog" aria-modal="true" aria-label={titre} onClick={(e) => e.stopPropagation()}>
        <div className="y-feuille-poignee" aria-hidden="true" />
        <button ref={fermer} type="button" className="y-fiche-fermer" aria-label="Fermer" onClick={onFermer}><Icone nom="fermer" taille={18} /></button>
        {children}
      </section>
    </div>
  );
}

function Interrupteur({ actif, onChange, titre, detail }: { actif: boolean; onChange: () => void; titre: string; detail: string }) {
  return (
    <button type="button" role="switch" aria-checked={actif} className="y-interrupteur" onClick={onChange}>
      <span className={`y-interrupteur-icone${actif ? ' y-on' : ''}`}><Icone nom={actif ? 'rappels' : 'silencieux'} taille={20} /></span>
      <span className="y-interrupteur-texte"><span>{titre}</span><span className="y-caption y-muted">{detail}</span></span>
      <span className="y-interrupteur-piste" aria-hidden="true"><span className="y-interrupteur-bouton" /></span>
    </button>
  );
}

export default function RappelsPage() {
  const [apparence] = useApparence();
  const [rappels, setRappels] = useState<Rappel[]>([]);
  const [constructions, setConstructions] = useState<Construction[]>([]);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState<string | null>(null);
  const [maintenant, setMaintenant] = useState(() => new Date());
  const aujourdhui = jourIsoDe(maintenant);
  const [jourVu, setJourVu] = useState<number>(aujourdhui);
  const [passesOuverts, setPassesOuverts] = useState(false);
  const [fiche, setFiche] = useState<number | null>(null);
  const [formulaire, setFormulaire] = useState<Formulaire | null>(null);

  const [permission, setPermission] = useState(permissionActuelle);
  const [masqueSignes, setMasqueSignes] = useState(plusTardRecent);
  const [statutActivation, setStatutActivation] = useState<ActivationResultat | null>(null);
  const [activationEnCours, setActivationEnCours] = useState(false);

  // Champs du formulaire
  const [libelle, setLibelle] = useState('');
  const [heure, setHeure] = useState('19:30');
  const [heureFin, setHeureFin] = useState('');
  const [joursChoisis, setJoursChoisis] = useState<Set<number>>(new Set());
  const [constructionId, setConstructionId] = useState('');
  const [notifier, setNotifier] = useState(true);
  const [reveil, setReveil] = useState(false);
  const [valableDu, setValableDu] = useState('');
  const [valableAu, setValableAu] = useState('');
  const [musique, setMusique] = useState('');
  const [autreLien, setAutreLien] = useState(false);
  const [ambiances, setAmbiances] = useState<Ambiance[]>([]);
  useEffect(() => { listerAmbiances().then(setAmbiances).catch(() => {}); }, []);
  const [envoi, setEnvoi] = useState(false);

  async function charger() {
    const [r, liste] = await Promise.all([listRappels(), listerConstructions().catch(() => [] as Construction[])]);
    setRappels(r);
    setConstructions(liste);
    setChargement(false);
  }
  useEffect(() => {
    charger().catch(() => { setErreur('Impossible de charger ta journée.'); setChargement(false); });
    const t = window.setInterval(() => setMaintenant(new Date()), 30_000);
    return () => window.clearInterval(t);
  }, []);

  const nomConstruction = (id: number | null) => (id == null ? null : constructions.find((c) => c.id_construction === id)?.nom ?? null);
  const { saison, horsSaison } = grouperConstructions(constructions, null);
  const choix = [...saison, ...horsSaison];
  const semaine = semaineDe(maintenant);
  const dateVue = semaine[jourVu - 1];
  const jourCivilVu = formatJourLocal(dateVue);
  const jourCivil = formatJourLocal(maintenant);
  const frise = friseDuJour(rappels, jourVu, jourCivilVu);
  // Les blocs d'une autre phase : ils ne valent pas ce jour-là, mais restent à portée.
  const autresPhases = horsPeriode(rappels, jourVu, jourCivilVu);
  const blocsVus = frise.filter((e): e is Extract<ElementFrise, { type: 'bloc' }> => e.type === 'bloc');
  const nbSignes = blocsVus.filter((e) => e.rappel.actif && e.rappel.notifier).length;
  const toutesLesCloches = rappels.filter((r) => r.actif && r.notifier).length;
  const signesDuJour = rappels.filter((r) => r.actif && r.notifier && r.jours_actifs.split(',').map(Number).includes(aujourdhui) && valableLe(r, jourCivil)).length;

  // Où en est-on aujourd'hui : ce qui est passé se replie, le bloc en cours ressort.
  const hhmm = heureDe(maintenant);
  const estAujourdhui = jourVu === aujourdhui;
  const estPasse = (e: ElementFrise) => {
    if (!estAujourdhui) return false;
    if (e.type === 'bloc' && !e.rappel.actif) return e.rappel.heure.slice(0, 5) < hhmm;
    const fin = e.fin;
    return fin != null && fin <= hhmm;
  };
  let nbPasses = 0;
  while (nbPasses < frise.length && estPasse(frise[nbPasses])) nbPasses++;
  if (nbPasses < 2) nbPasses = 0; // replier un seul élément n'aide pas
  const visibles = passesOuverts ? frise : frise.slice(nbPasses);
  const enCours = (e: ElementFrise) => estAujourdhui && e.type === 'bloc' && e.rappel.actif && e.rappel.heure.slice(0, 5) <= hhmm && (e.fin == null || e.fin > hhmm);

  const rappelFiche = rappels.find((r) => r.id_notification === fiche) ?? null;
  const reveilDuMatin = idReveilDuMatin(blocsDuJour(rappels, dateVue));
  const finFiche = blocsVus.find((e) => e.rappel.id_notification === fiche)?.fin ?? null;

  const fermerFiche = useCallback(() => setFiche(null), []);
  const fermerFormulaire = useCallback(() => setFormulaire(null), []);

  function remplir(r: Rappel | null, jours: Set<number>) {
    setLibelle(r?.libelle ?? '');
    setHeure(r ? r.heure.slice(0, 5) : '19:30');
    setHeureFin(r?.heure_fin ? r.heure_fin.slice(0, 5) : '');
    setConstructionId(r?.id_axe != null ? String(r.id_axe) : '');
    setNotifier(r ? r.notifier : true);
    setReveil(r?.reveil === true);
    setValableDu(r?.valable_du?.slice(0, 10) ?? '');
    setValableAu(r?.valable_au?.slice(0, 10) ?? '');
    setMusique(r?.musique ?? '');
    setAutreLien(!!r?.musique && !ambiances.some((a) => sonsDe(a).some((x) => x.lien === r.musique)));
    setJoursChoisis(jours);
  }
  function ouvrirNouveau() { remplir(null, new Set([jourVu])); setFiche(null); setFormulaire({ mode: 'nouveau' }); }
  function ouvrirModifier(r: Rappel) { remplir(r, new Set(r.jours_actifs.split(',').map(Number))); setFiche(null); setFormulaire({ mode: 'modifier', id: r.id_notification }); }
  // Dupliquer : même heure et même réglage, pour en faire la version d'un autre jour.
  function ouvrirDupliquer(r: Rappel) { remplir(r, new Set()); setFiche(null); setFormulaire({ mode: 'nouveau' }); }

  function toggleJour(iso: number) {
    setJoursChoisis((prev) => { const n = new Set(prev); if (n.has(iso)) n.delete(iso); else n.add(iso); return n; });
  }

  const finInvalide = heureFin !== '' && heureFin <= heure;
  const periodeInvalide = valableDu !== '' && valableAu !== '' && valableAu < valableDu;
  const musiqueInvalide = musique.trim() !== '' && !lienDans(musique);
  const formulaireValide = libelle.trim().length > 0 && joursChoisis.size > 0 && !finInvalide && !periodeInvalide && !musiqueInvalide;

  async function enregistrer() {
    if (!formulaire || !formulaireValide) return;
    setEnvoi(true);
    setErreur(null);
    const corps = {
      libelle: libelle.trim(),
      heure: `${heure}:00`,
      heure_fin: heureFin ? `${heureFin}:00` : null,
      jours_actifs: [...joursChoisis].sort((a, b) => a - b).join(','),
      notifier,
      reveil: notifier && reveil,
      id_axe: constructionId ? parseInt(constructionId, 10) : null,
      valable_du: valableDu || null,
      valable_au: valableAu || null,
      musique: lienDans(musique),
    };
    try {
      if (formulaire.mode === 'modifier' && formulaire.id != null) await modifierRappel(formulaire.id, corps);
      else await creerRappel(corps);
      setFormulaire(null);
      await charger();
    } catch {
      setErreur("Impossible d'enregistrer le bloc.");
    } finally {
      setEnvoi(false);
    }
  }

  async function basculer(r: Rappel, champ: 'actif' | 'notifier' | 'reveil') {
    const valeur = !r[champ];
    setRappels((liste) => liste.map((x) => (x.id_notification === r.id_notification ? { ...x, [champ]: valeur } : x)));
    await modifierRappel(r.id_notification, { [champ]: valeur }).catch(() => setErreur('Impossible de modifier le bloc.'));
    charger();
  }

  async function retirer(r: Rappel) {
    if (!window.confirm(`Retirer «\u00a0${r.libelle}\u00a0» de tes journées ?`)) return;
    setFiche(null);
    await supprimerRappel(r.id_notification).catch(() => setErreur('Impossible de retirer le bloc.'));
    await charger();
  }

  async function activer() {
    setActivationEnCours(true);
    const resultat = await activerNotifications();
    setStatutActivation(resultat);
    setPermission(permissionActuelle());
    setActivationEnCours(false);
  }
  function plusTard() {
    try { window.localStorage.setItem(CLE_PLUS_TARD, String(Date.now())); } catch { /* rien */ }
    setMasqueSignes(true);
  }

  // Le prochain bloc à cloche, pour montrer à quoi ressemblera un signe.
  const prochainSigne = rappels
    .filter((r) => r.actif && r.notifier && r.jours_actifs.split(',').map(Number).includes(aujourdhui) && valableLe(r, jourCivil) && r.heure.slice(0, 5) > hhmm)
    .sort((a, b) => a.heure.localeCompare(b.heure))[0]
    ?? rappels.filter((r) => r.actif && r.notifier).sort((a, b) => a.heure.localeCompare(b.heure))[0];
  const proposerSignes = !estAppliAndroid() && !chargement && permission === 'default' && toutesLesCloches > 0 && !masqueSignes && statutActivation !== 'active';

  return (
    <div style={{ display: 'flex', minHeight: '100vh' }}>
      <Sidebar />
      <main className="page-main yiri" data-zone="programme" data-yiri-theme={apparence.theme} data-yiri-pret={chargement ? '0' : '1'} style={{ flex: 1, width: '100%', padding: 0 }}>
        <div className="y-page y-journee-page">
          <header className="y-journee-entete">
            <div className="y-journee-barre">
              <Link to="/" className="y-journee-retour">‹ Aujourd'hui</Link>
              <button type="button" className="y-journee-ajouter" aria-label="Ajouter un bloc" onClick={ouvrirNouveau}><Icone nom="plus" taille={20} /></button>
            </div>
            <h1 className="y-journee-h1">Ta journée</h1>
            <p className="y-body y-muted">
              {majuscule(JOURS[jourVu - 1].nom)} {dateVue.getDate()} {MOIS[dateVue.getMonth()]}
              {blocsVus.length > 0 && <> · {nbSignes === 0 ? 'aucun bloc ne te fait signe' : `${nbSignes} bloc${nbSignes > 1 ? 's' : ''} te ${nbSignes > 1 ? 'font' : 'fait'} signe`}</>}
            </p>
          </header>

          {erreur && <p className="y-erreur" role="alert">{erreur}</p>}

          {estAppliAndroid() && !chargement && (
            <SignesTelephone prochain={prochainSigne ? { heure: prochainSigne.heure.slice(0, 5), libelle: prochainSigne.libelle } : null} />
          )}

          {proposerSignes && (
            <section className="y-signes" aria-labelledby="titre-signes">
              <div className="y-signes-apercu" aria-hidden="true">
                <span className="y-signes-heure">{prochainSigne ? prochainSigne.heure.slice(0, 5) : '04:30'}</span>
                <span className="y-signes-notif">
                  <span className="y-signes-logo">Y</span>
                  <span className="y-signes-notif-texte"><span className="y-signes-app">Yiri</span><strong>{prochainSigne?.libelle ?? 'Ton premier bloc'}</strong><span>C'est l'heure. Rien d'autre.</span></span>
                </span>
              </div>
              <div className="y-signes-corps">
                <h2 id="titre-signes" className="y-signes-titre">Laisse Yiri te faire signe</h2>
                <p className="y-body y-muted">Seulement aux blocs à cloche, à l'heure où ils commencent{signesDuJour > 0 ? ` (${signesDuJour} aujourd’hui)` : ''}. Jamais de pub, jamais de relance.</p>
                <button type="button" className="y-btn y-btn-principal" onClick={activer} disabled={activationEnCours}>{activationEnCours ? 'Activation…' : 'Activer les notifications'}</button>
                <button type="button" className="y-btn y-btn-texte" onClick={plusTard}>Plus tard</button>
              </div>
            </section>
          )}

          <div className="y-journee-semaine" role="tablist" aria-label="Jour de la semaine">
            {semaine.map((d, k) => {
              const iso = k + 1;
              return (
                <button key={iso} type="button" role="tab" aria-selected={jourVu === iso} aria-label={`${JOURS[k].nom} ${d.getDate()}${iso === aujourdhui ? ", aujourd'hui" : ''}`}
                  className={`y-journee-pastille${iso === aujourdhui ? ' y-aujourdhui' : ''}`} onClick={() => { setJourVu(iso); setPassesOuverts(false); }}>
                  <span className="y-journee-pastille-jour">{majuscule(JOURS[k].nom.slice(0, 3))}</span>
                  <span className="y-journee-pastille-date">{d.getDate()}</span>
                </button>
              );
            })}
          </div>

          <section aria-label={`Blocs du ${JOURS[jourVu - 1].nom}`} className="y-frise">
            {chargement && <p className="y-muted">Chargement…</p>}
            {!chargement && frise.length === 0 && (
              <div className="y-frise-vide">
                <p className="y-body y-muted">Rien de prévu ce jour-là.</p>
                <button type="button" className="y-btn y-btn-secondaire" onClick={ouvrirNouveau}>Ajouter un bloc</button>
              </div>
            )}
            {nbPasses > 0 && (
              <button type="button" className="y-frise-repli" aria-expanded={passesOuverts} onClick={() => setPassesOuverts((v) => !v)}>
                <span>{passesOuverts ? 'Masquer ce qui est passé' : (() => { const n = frise.slice(0, nbPasses).filter((e) => e.type === 'bloc').length; return `Plus tôt · ${n} bloc${n > 1 ? 's' : ''} passé${n > 1 ? 's' : ''}`; })()}</span>
                <span className={`y-frise-chevron${passesOuverts ? ' y-ouvert' : ''}`}><Icone nom="chevron" taille={16} /></span>
              </button>
            )}
            <ol className="y-frise-liste" role="list">
              {visibles.map((e) => {
                const passe = estPasse(e);
                if (e.type === 'libre') {
                  return (
                    <li key={`libre-${e.debut}`} className={`y-frise-ligne${passe ? ' y-passe' : ''}`}>
                      <span className="y-frise-heure">{e.debut}</span>
                      <span className="y-frise-libre">Temps libre · {libelleDuree(e.minutes)}</span>
                    </li>
                  );
                }
                const r = e.rappel;
                const nom = nomConstruction(r.id_axe);
                if (enCours(e)) {
                  const total = e.fin ? minutes(e.fin) - minutes(r.heure) : 0;
                  const reste = e.fin ? minutes(e.fin) - minutes(hhmm) : 0;
                  return (
                    <li key={r.id_notification} className="y-frise-ligne" aria-current="time">
                      <span className="y-frise-heure y-frise-heure-courante">{r.heure.slice(0, 5)}</span>
                      <button type="button" className="y-frise-courant" onClick={() => setFiche(r.id_notification)}>
                        <span className="y-frise-courant-tete"><span><span className="y-maintenant-point" aria-hidden="true" />Maintenant</span>{r.notifier && <Icone nom="rappels" taille={16} />}</span>
                        <span className="y-frise-courant-titre">{r.libelle}</span>
                        <span className="y-frise-courant-sous">{[e.fin ? `${r.heure.slice(0, 5)} → ${e.fin}` : `Depuis ${r.heure.slice(0, 5)}`, nom].filter(Boolean).join(' · ')}</span>
                        {e.fin && (
                          <span className="y-frise-progres">
                            <span className="y-frise-barre" aria-hidden="true"><span style={{ width: `${Math.round(100 * (1 - reste / total))}%` }} /></span>
                            <span>Encore {libelleDuree(reste)}</span>
                          </span>
                        )}
                      </button>
                    </li>
                  );
                }
                return (
                  <li key={r.id_notification} className={`y-frise-ligne${passe ? ' y-passe' : ''}${r.actif ? '' : ' y-en-pause'}`}>
                    <span className="y-frise-heure">{r.heure.slice(0, 5)}</span>
                    <button type="button" className="y-frise-bloc" onClick={() => setFiche(r.id_notification)}>
                      <span className="y-frise-bloc-texte">
                        <span className="y-frise-bloc-titre">{r.libelle}</span>
                        <span className="y-caption y-muted">{[!r.actif ? 'en pause' : e.fin ? `jusqu'à ${e.fin}` : 'jusqu’à la fin de la journée', nom].filter(Boolean).join(' · ')}</span>
                      </span>
                      {r.actif && r.notifier && <span className="y-frise-cloche" aria-label="Te fait signe"><Icone nom="rappels" taille={16} /></span>}
                    </button>
                  </li>
                );
              })}
            </ol>
            {!chargement && autresPhases.length > 0 && (
              <div className="y-frise-autres">
                <p className="y-caption y-muted">Pas ce jour-là · une autre période</p>
                <ul role="list">
                  {autresPhases.map((r) => (
                    <li key={r.id_notification}>
                      <button type="button" className="y-frise-autre" onClick={() => setFiche(r.id_notification)}>
                        <span className="y-frise-heure">{r.heure.slice(0, 5)}</span>
                        <span>{r.libelle}</span>
                        <span className="y-caption y-muted">{libellePeriode(r.valable_du, r.valable_au)}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          {!estAppliAndroid() && <section className="y-section y-journee-appareil" aria-labelledby="rap-appareil">
            <h2 id="rap-appareil" className="y-overline y-muted">Sur cet appareil</h2>
            <p className="y-body y-muted">
              {permission === 'granted' ? 'Les notifications sont activées ici.' : "Pour que les blocs à cloche te fassent signe, active les notifications une fois par appareil. Sur iPhone, ajoute d'abord Yiri à l'écran d'accueil."}
            </p>
            {permission !== 'granted' && (
              <button type="button" className="y-btn y-btn-secondaire" onClick={activer} disabled={activationEnCours}>
                {activationEnCours ? 'Activation…' : 'Activer les notifications'}
              </button>
            )}
            {statutActivation && <p className={`y-caption${statutActivation === 'active' ? '' : ' y-muted'}`} role="status">{MESSAGES_ACTIVATION[statutActivation]}</p>}
          </section>}
        </div>

        {rappelFiche && (
          <Feuille titre={rappelFiche.libelle} onFermer={fermerFiche}>
            <div className="y-fiche-tete">
              <span className="y-fiche-heures">{rappelFiche.heure.slice(0, 5)}{finFiche ? ` → ${finFiche}` : ''}</span>
              <h2 className="y-fiche-titre">{rappelFiche.libelle}</h2>
              <span className="y-caption y-muted">
                {[nomConstruction(rappelFiche.id_axe), finFiche ? libelleDuree(minutes(finFiche) - minutes(rappelFiche.heure)) : null, rappelFiche.actif ? null : 'en pause'].filter(Boolean).join(' · ') || 'Sans Construction'}
              </span>
            </div>
            <div className="y-fiche-bloc">
              <p className="y-overline y-muted">Revient chaque</p>
              <ul className="y-fiche-jours" role="list" aria-label={libelleJours(rappelFiche.jours_actifs)}>
                {JOURS.map((j) => (
                  <li key={j.iso} className={rappelFiche.jours_actifs.split(',').map(Number).includes(j.iso) ? 'y-on' : ''} aria-hidden="true">{j.label}</li>
                ))}
              </ul>
              {libellePeriode(rappelFiche.valable_du, rappelFiche.valable_au) && (
                <p className="y-caption y-muted">Seulement {libellePeriode(rappelFiche.valable_du, rappelFiche.valable_au)}</p>
              )}
            </div>
            <Interrupteur
              actif={rappelFiche.notifier}
              onChange={() => basculer(rappelFiche, 'notifier')}
              titre={rappelFiche.notifier ? `Yiri te fait signe à ${rappelFiche.heure.slice(0, 5)}` : 'Bloc silencieux'}
              detail={rappelFiche.notifier ? 'Une notification, rien de plus' : 'Il reste visible dans ta journée'}
            />
            {rappelFiche.notifier && reveilDuMatin === rappelFiche.id_notification && !rappelFiche.reveil && (
              <p className="y-caption y-muted">Premier bloc du matin : il sonne déjà comme un réveil.</p>
            )}
            {rappelFiche.notifier && !(reveilDuMatin === rappelFiche.id_notification && !rappelFiche.reveil) && (
              <Interrupteur
                actif={rappelFiche.reveil === true}
                onChange={() => basculer(rappelFiche, 'reveil')}
                titre="Sonner comme un réveil"
                detail={rappelFiche.reveil ? 'Volume du réveil, même en silencieux, jusqu’à ce que tu l’arrêtes' : 'Pour te lever, ou à la fin d’une sieste'}
              />
            )}
            {rappelFiche.musique && (
              (() => {
                const i = ambiances.findIndex((a) => sonsDe(a).some((x) => x.lien === rappelFiche.musique));
                const a = i >= 0 ? ambiances[i] : null;
                return (
                  <button type="button" className="y-fiche-son" onClick={() => void ouvrirMusique(rappelFiche.musique!)}>
                    <Pochette forme="onde" nom={a?.nom ?? ''} teinte={a ? teinteDe(a, i) : undefined} taille={44} hauteur={44} />
                    <span className="y-fiche-son-texte"><span className="y-caption y-muted">L’ambiance du bloc</span><span className="y-fiche-son-nom">{a?.nom ?? 'Lancer la musique'}</span></span>
                    <Icone nom="reprendre" taille={18} />
                  </button>
                );
              })()
            )}
            {estAujourdhui && blocsVus.some((e) => e.rappel.id_notification === rappelFiche.id_notification && enCours(e)) && (
              <Link to="/concentration" className="y-btn y-btn-principal y-fiche-concentrer">Me concentrer sur ce bloc</Link>
            )}
            <div className="y-fiche-actions">
              <button type="button" onClick={() => ouvrirModifier(rappelFiche)}><Icone nom="modifier" taille={20} />Modifier</button>
              <button type="button" onClick={() => ouvrirDupliquer(rappelFiche)}><Icone nom="dupliquer" taille={20} />Dupliquer</button>
              <button type="button" onClick={() => basculer(rappelFiche, 'actif')}><Icone nom={rappelFiche.actif ? 'pause' : 'reprendre'} taille={20} />{rappelFiche.actif ? 'Pause' : 'Reprendre'}</button>
              <button type="button" className="y-danger" onClick={() => retirer(rappelFiche)}><Icone nom="retirer" taille={20} />Retirer</button>
            </div>
          </Feuille>
        )}

        {formulaire && (
          <Feuille titre={formulaire.mode === 'modifier' ? 'Modifier le bloc' : 'Nouveau bloc'} onFermer={fermerFormulaire}>
            <h2 className="y-fiche-titre y-fiche-titre-gauche">{formulaire.mode === 'modifier' ? 'Modifier le bloc' : 'Nouveau bloc'}</h2>
            <label className="y-label y-refl-champ">
              Ce que tu fais
              <input className="y-champ" placeholder="ex. Bloc profond — Parcours Data" value={libelle} onChange={(e) => setLibelle(e.target.value)} maxLength={100} />
            </label>
            <div className="y-fiche-heures-champs">
              <label className="y-label y-refl-champ">
                Début
                <input type="time" className="y-champ" value={heure} onChange={(e) => setHeure(e.target.value)} />
              </label>
              <label className="y-label y-refl-champ">
                Fin (facultative)
                <input type="time" className="y-champ" value={heureFin} onChange={(e) => setHeureFin(e.target.value)} aria-describedby="aide-fin" />
              </label>
            </div>
            <p id="aide-fin" className={`y-caption ${finInvalide ? 'y-erreur' : 'y-muted'}`}>
              {finInvalide ? 'La fin doit venir après le début.' : 'Sans fin, le bloc dure jusqu’au suivant. Avec une fin, l’écart devient du temps libre.'}
            </p>
            <label className="y-label y-refl-champ">
              Construction (facultatif)
              <select className="y-champ" value={constructionId} onChange={(e) => setConstructionId(e.target.value)}>
                <option value="">Aucune</option>
                {choix.map((c) => <option key={c.id_construction} value={c.id_construction}>{c.nom}</option>)}
                {constructionId && !choix.some((c) => String(c.id_construction) === constructionId) && <option value={constructionId}>{nomConstruction(Number(constructionId)) ?? 'Construction close'}</option>}
              </select>
            </label>
            <div className="y-refl-champ">
              <p className="y-label" id="form-jours">Jours</p>
              <div className="y-rappel-jours" role="group" aria-labelledby="form-jours">
                {JOURS.map((j) => (
                  <button key={j.iso} type="button" className="y-puce" aria-pressed={joursChoisis.has(j.iso)} aria-label={j.nom} onClick={() => toggleJour(j.iso)}>{j.label}</button>
                ))}
              </div>
              <p className="y-caption y-muted">{joursChoisis.size === 0 ? 'Choisis au moins un jour.' : libelleJours([...joursChoisis].join(','))}</p>
            </div>
            <div className="y-refl-champ">
              <p className="y-label" id="form-periode">Pour une période seulement (facultatif)</p>
              <div className="y-fiche-heures-champs" role="group" aria-labelledby="form-periode">
                <label className="y-label y-refl-champ">
                  À partir du
                  <input type="date" className="y-champ" value={valableDu} onChange={(e) => setValableDu(e.target.value)} />
                </label>
                <label className="y-label y-refl-champ">
                  Jusqu’au
                  <input type="date" className="y-champ" value={valableAu} min={valableDu || undefined} onChange={(e) => setValableAu(e.target.value)} />
                </label>
              </div>
              <p className={`y-caption ${periodeInvalide ? 'y-erreur' : 'y-muted'}`}>
                {periodeInvalide ? 'La fin de la période doit venir après son début.' : 'Pour un bloc qui ne vaut que pendant une phase de ta Saison. Sans dates, il vaut toujours.'}
              </p>
            </div>
            <fieldset className="y-amb-choix">
              <legend className="y-label">Ambiance pour ce bloc (facultatif)</legend>
              <div className="y-puces y-puces-defilantes" role="radiogroup">
                <button type="button" role="radio" aria-checked={!autreLien && musique.trim() === ''} className="y-puce" onClick={() => { setAutreLien(false); setMusique(''); }}>Aucune</button>
                {ambiances.map((a, i) => {
                  const sons = sonsDe(a);
                  if (sons.length === 0) return null;
                  const choisie = !autreLien && sons.some((x) => x.lien === musique.trim());
                  return (
                    <button key={a.nom} type="button" role="radio" aria-checked={choisie} className="y-puce y-amb-puce" onClick={() => { setAutreLien(false); setMusique(sons[0].lien); }}>
                      <span className="y-amb-point" data-teinte={teinteDe(a, i)} aria-hidden="true" />{a.nom}
                    </button>
                  );
                })}
                <button type="button" role="radio" aria-checked={autreLien} className="y-puce" onClick={() => setAutreLien(true)}>Un autre lien</button>
              </div>
              {autreLien && (
                <input className="y-champ" type="url" inputMode="url" placeholder="Lien d’une playlist Boomplay, YouTube…" value={musique} onChange={(e) => setMusique(garderLeLien(e.target.value))} maxLength={1000} aria-describedby="aide-musique" />
              )}
            </fieldset>
            <p id="aide-musique" className={`y-caption ${musiqueInvalide ? 'y-erreur' : 'y-muted'}`}>
              {musiqueInvalide ? 'Colle un lien qui commence par https://' : 'Au début du bloc, la notification la propose en premier. Tu gardes le choix avec « ▶ Musique ».'}
            </p>
            <Interrupteur actif={notifier} onChange={() => setNotifier((v) => !v)} titre={notifier ? 'Me faire signe au début' : 'Bloc silencieux'} detail={notifier ? 'Une notification à l’heure du début' : 'Visible dans ta journée, sans notification'} />
            {notifier && (
              <Interrupteur actif={reveil} onChange={() => setReveil((v) => !v)} titre="Sonner comme un réveil" detail={reveil ? 'Volume du réveil, même en silencieux, jusqu’à ce que tu l’arrêtes' : 'Pour te lever, ou à la fin d’une sieste'} />
            )}
            <button type="button" className="y-btn y-btn-principal" onClick={enregistrer} disabled={envoi || !formulaireValide}>
              {envoi ? 'Enregistrement…' : formulaire.mode === 'modifier' ? 'Enregistrer' : 'Ajouter le bloc'}
            </button>
          </Feuille>
        )}
      </main>
    </div>
  );
}
