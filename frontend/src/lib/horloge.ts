import { useEffect, useState } from 'react';

// L'heure qui avance toute seule : l'humeur d'Aujourd'hui (matin, journée,
// soir) bascule même si l'app reste ouverte sans qu'on la touche.
export function useHorloge(pasMs = 60_000): Date {
  const [maintenant, setMaintenant] = useState(() => new Date());
  useEffect(() => {
    const t = window.setInterval(() => setMaintenant(new Date()), pasMs);
    const auRetour = () => { if (document.visibilityState === 'visible') setMaintenant(new Date()); };
    document.addEventListener('visibilitychange', auRetour);
    return () => { window.clearInterval(t); document.removeEventListener('visibilitychange', auRetour); };
  }, [pasMs]);
  return maintenant;
}
