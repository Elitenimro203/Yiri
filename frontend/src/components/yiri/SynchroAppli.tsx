import { useEffect, useRef, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { App as AppliNative } from '@capacitor/app';
import { useAuth } from '../../context/AuthContext';
import { listRappels } from '../../api/notifications';
import { viderCacheLectures, envoyerLaFile, nombreEnAttente, prechargerPourHorsLigne, derniereCopie, type RaisonHorsLigne } from '../../api/client';
import { renouvelerSiBesoin } from '../../api/auth';
import { estAppliAndroid } from '../../natif/alarmes';

// Yiri sans connexion, dans l'appli comme sur le site : garde l'essentiel à
// jour sur l'appareil (à l'ouverture, au retour dans Yiri, au retour du
// réseau), fait marcher le bouton retour d'Android, et dit en une ligne
// calme où en sont les choses : hors connexion, envois en attente, tout est
// parti. Jamais d'alerte, jamais de rouge.

/** « de 14:18 », « d’hier », « du 16 déc. » : l'âge de la copie, en mots courts. */
function deQuand(t: number): string {
  const d = new Date(t);
  const auj = new Date();
  const jour = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const ecart = Math.round((jour(auj) - jour(d)) / 86_400_000);
  if (ecart <= 0) return `de ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  if (ecart === 1) return 'd’hier';
  return `du ${d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}`;
}

type Etat = 'hors' | 'attente' | 'envoye';

export default function SynchroAppli() {
  const { utilisateur } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [horsLigne, setHorsLigne] = useState<{ depuis: number | null; raison: RaisonHorsLigne | null } | null>(
    () => (typeof navigator !== 'undefined' && navigator.onLine === false ? { depuis: derniereCopie(), raison: 'reseau' } : null),
  );
  const [enAttente, setEnAttente] = useState(() => nombreEnAttente());
  const [toutEnvoye, setToutEnvoye] = useState(false);
  const precedent = useRef(enAttente);
  const natif = estAppliAndroid();
  const appareil = natif ? 'ton téléphone' : 'cet appareil';

  // Retour dans Yiri (appli) ou dans l'onglet (site) : on remet tout à jour.
  useEffect(() => {
    if (!utilisateur) return;
    const reprendre = () => {
      viderCacheLectures();
      void renouvelerSiBesoin();
      void envoyerLaFile();
      prechargerPourHorsLigne();
    };
    if (natif) {
      void listRappels().catch(() => {});
      const reprise = AppliNative.addListener('resume', () => { reprendre(); void listRappels().catch(() => {}); });
      return () => { void reprise.then((h) => h.remove()); };
    }
    const visible = () => { if (document.visibilityState === 'visible') reprendre(); };
    document.addEventListener('visibilitychange', visible);
    return () => document.removeEventListener('visibilitychange', visible);
  }, [natif, utilisateur]);

  useEffect(() => {
    if (!natif) return;
    const retour = AppliNative.addListener('backButton', ({ canGoBack }) => {
      if (canGoBack && pathname !== '/today' && pathname !== '/login') navigate(-1);
      else void AppliNative.minimizeApp();
    });
    return () => { void retour.then((h) => h.remove()); };
  }, [natif, navigate, pathname]);

  useEffect(() => {
    const ecoute = (e: Event) => {
      const { depuis, raison } = (e as CustomEvent<{ depuis: number | null; raison: RaisonHorsLigne | null }>).detail;
      setHorsLigne(depuis == null ? null : { depuis, raison });
    };
    const file = (e: Event) => setEnAttente((e as CustomEvent<{ enAttente: number }>).detail.enAttente);
    const coupe = () => setHorsLigne({ depuis: derniereCopie(), raison: 'reseau' });
    const revenu = () => {
      setHorsLigne(null);
      viderCacheLectures();
      void envoyerLaFile();
      prechargerPourHorsLigne();
    };
    window.addEventListener('yiri:hors-ligne', ecoute);
    window.addEventListener('yiri:file', file);
    window.addEventListener('offline', coupe);
    window.addEventListener('online', revenu);
    return () => {
      window.removeEventListener('yiri:hors-ligne', ecoute);
      window.removeEventListener('yiri:file', file);
      window.removeEventListener('offline', coupe);
      window.removeEventListener('online', revenu);
    };
  }, []);

  // Les envois en attente viennent de partir : on le dit, trois secondes.
  useEffect(() => {
    const avant = precedent.current;
    precedent.current = enAttente;
    if (avant > 0 && enAttente === 0 && horsLigne == null) {
      setToutEnvoye(true);
      const t = window.setTimeout(() => setToutEnvoye(false), 3_000);
      return () => window.clearTimeout(t);
    }
  }, [enAttente, horsLigne]);

  if (horsLigne == null && enAttente === 0 && !toutEnvoye) return null;
  if (pathname === '/login' && horsLigne?.raison !== 'reseau') return null;

  const envois = enAttente > 0 ? `${enAttente} ${enAttente > 1 ? 'envois' : 'envoi'} en attente` : null;
  let etat: Etat;
  let titre: string;
  let suite: string;
  if (horsLigne == null && enAttente === 0) {
    etat = 'envoye';
    titre = 'Tout est envoyé';
    suite = 'ta journée est à jour';
  } else if (horsLigne == null) {
    etat = 'attente';
    titre = `${enAttente} ${enAttente > 1 ? 'envois' : 'envoi'} en attente`;
    suite = 'ils partent dès que le serveur répond';
  } else if (horsLigne.raison === 'reseau') {
    etat = 'hors';
    titre = 'Hors connexion';
    suite = envois ?? `tout est sur ${appareil}`;
  } else if (horsLigne.raison === 'session') {
    etat = 'hors';
    titre = 'Session à renouveler';
    suite = 'rien de ce que tu notes n’est perdu';
  } else {
    etat = 'attente';
    titre = 'Le serveur se réveille';
    suite = envois ?? (horsLigne.depuis != null ? `ta journée ${deQuand(horsLigne.depuis)}` : `tout est sur ${appareil}`);
  }
  return (
    <div className="y-hors-ligne" role="status" data-etat={etat}>
      <span className="y-hors-ligne-point" aria-hidden="true" />
      <strong>{titre}</strong>
      <span className="y-hors-ligne-suite">{suite}</span>
    </div>
  );
}
