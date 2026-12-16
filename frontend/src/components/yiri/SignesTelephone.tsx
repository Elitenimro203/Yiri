import { useCallback, useEffect, useState } from 'react';
import { App as AppliNative } from '@capacitor/app';
import { YiriAlarmes, type EtatAlarmes } from '../../natif/alarmes';

// Appli Android : les signes viennent du téléphone lui-même. Une carte
// claire : ce qui est en place, un essai de deux minutes, et le seul réglage
// qui compte sur certains téléphones (ne pas endormir Yiri).

export default function SignesTelephone({ prochain }: { prochain: { heure: string; libelle: string } | null }) {
  const [etat, setEtat] = useState<EtatAlarmes | null>(null);
  const [essaiLance, setEssaiLance] = useState(false);

  const relire = useCallback(() => { YiriAlarmes.etat().then(setEtat).catch(() => {}); }, []);
  useEffect(() => {
    relire();
    const reprise = AppliNative.addListener('resume', relire);
    return () => { void reprise.then((h) => h.remove()); };
  }, [relire]);

  if (!etat) return null;

  if (!etat.notifications) {
    return (
      <section className="y-signes" aria-labelledby="titre-signes-tel">
        <div className="y-signes-apercu" aria-hidden="true">
          <span className="y-signes-heure">{prochain?.heure ?? '17:30'}</span>
          <span className="y-signes-notif y-signes-notif-bulle">
            <span className="y-bulle-mini"><span>59:58</span></span>
            <span className="y-signes-notif-texte"><span className="y-signes-app">Maintenant</span><strong>{prochain?.libelle ?? 'Ton bloc'}</strong><span>Le temps qui reste, sur l'écran verrouillé.</span></span>
          </span>
        </div>
        <div className="y-signes-corps">
          <h2 id="titre-signes-tel" className="y-signes-titre">Laisse Yiri te faire signe</h2>
          <p className="y-body y-muted">Un son doux quand un bloc commence, le temps qui reste sur l'écran verrouillé, un carillon quand il finit. Même appli fermée, même sans internet.</p>
          <button type="button" className="y-btn y-btn-principal" onClick={() => YiriAlarmes.demanderNotifications().then(setEtat).catch(() => {})}>Autoriser les notifications</button>
        </div>
      </section>
    );
  }

  return (
    <section className="y-telephone" aria-labelledby="titre-signes-tel">
      <div className="y-telephone-tete">
        <span className="y-telephone-point" aria-hidden="true" />
        <h2 id="titre-signes-tel" className="y-telephone-titre">Sur ce téléphone</h2>
      </div>
      <p className="y-body y-muted">
        {etat.programmes > 0
          ? `${etat.programmes} bloc${etat.programmes > 1 ? 's' : ''} à venir te ${etat.programmes > 1 ? 'feront' : 'fera'} signe, appli fermée.`
          : 'Aucun bloc à venir pour l’instant.'}
      </p>
      {!etat.libreDeVeille && (
        <p className="y-telephone-conseil">
          Certains téléphones endorment les applis et coupent leurs alarmes. Pour que Yiri sonne toujours à l'heure, laisse-la hors de l'économie de batterie.
        </p>
      )}
      {!etat.alarmesExactes && <p className="y-telephone-conseil">Android ne permet pas encore à Yiri de sonner à la minute près : les signes peuvent arriver avec quelques minutes de retard.</p>}
      <div className="y-telephone-actions">
        <button type="button" className="y-btn y-btn-secondaire" onClick={() => { void YiriAlarmes.essai(); setEssaiLance(true); }}>
          {essaiLance ? 'Essai lancé : verrouille l’écran' : 'Essayer (bloc de 2 min)'}
        </button>
        {!etat.libreDeVeille && <button type="button" className="y-btn y-btn-secondaire" onClick={() => void YiriAlarmes.ouvrirReglageBatterie()}>Ne pas endormir Yiri</button>}
        <button type="button" className="y-btn y-btn-texte" onClick={() => void YiriAlarmes.ouvrirReglagesNotifications()}>Sons et écran verrouillé</button>
      </div>
    </section>
  );
}
