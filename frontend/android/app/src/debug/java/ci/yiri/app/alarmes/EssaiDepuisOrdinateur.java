package ci.yiri.app.alarmes;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Version de test seulement : lance le bloc d'essai de 2 minutes. */
public class EssaiDepuisOrdinateur extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        String titre = intent.getStringExtra("titre");
        if (titre == null) {
            Planificateur.essai(context);
            return;
        }
        if (intent.getBooleanExtra("reveil", false)) {
            // Essai du réveil du matin : sonnerie qui insiste, avec la musique du bloc.
            long t = System.currentTimeMillis();
            long fin = t + intent.getIntExtra("minutes", 15) * 60 * 1000L;
            String musique = intent.getStringExtra("musique");
            Evenement e = new Evenement("essai-reveil-" + t, titre, t, fin, true,
                Notifs.heure(t), Notifs.heure(fin), intent.getStringExtra("ensuite") == null ? "" : intent.getStringExtra("ensuite"),
                true, musique == null ? "" : musique);
            Notifs.afficherReveil(context, e);
            return;
        }
        Planificateur.essai(context, titre,
            intent.getIntExtra("minutes", 2),
            intent.getIntExtra("deja", 0),
            intent.getStringExtra("ensuite"));
    }
}
