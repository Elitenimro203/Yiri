import { useEffect, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { App as AppliNative } from '@capacitor/app';
import { useAuth } from '../../context/AuthContext';
import { listRappels } from '../../api/notifications';
import { viderCacheLectures } from '../../api/client';
import { estAppliAndroid } from '../../natif/alarmes';

// Appli Android seulement : garde les signes du téléphone à jour (à
// l'ouverture et à chaque retour dans Yiri), fait marcher le bouton retour
// d'Android, et dit discrètement quand on lit la copie du téléphone.

function depuisQuand(t: number): string {
  const min = Math.round((Date.now() - t) / 60_000);
  if (min < 1) return 'à l’instant';
  if (min < 60) return `il y a ${min} min`;
  const h = Math.round(min / 60);
  return h < 24 ? `il y a ${h} h` : `il y a ${Math.round(h / 24)} j`;
}

export default function SynchroAppli() {
  const { utilisateur } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [horsLigneDepuis, setHorsLigneDepuis] = useState<number | null>(null);
  const natif = estAppliAndroid();

  useEffect(() => {
    if (!natif || !utilisateur) return;
    void listRappels().catch(() => {});
    const reprise = AppliNative.addListener('resume', () => {
      viderCacheLectures();
      void listRappels().catch(() => {});
    });
    return () => { void reprise.then((h) => h.remove()); };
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
    if (!natif) return;
    const ecoute = (e: Event) => setHorsLigneDepuis((e as CustomEvent<{ depuis: number | null }>).detail.depuis);
    window.addEventListener('yiri:hors-ligne', ecoute);
    return () => window.removeEventListener('yiri:hors-ligne', ecoute);
  }, [natif]);

  if (!natif || horsLigneDepuis == null) return null;
  return (
    <div className="y-hors-ligne" role="status">
      <span className="y-hors-ligne-point" aria-hidden="true" />
      Hors ligne · ta journée telle qu’enregistrée {depuisQuand(horsLigneDepuis)}
    </div>
  );
}
