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
        Planificateur.essai(context, titre,
            intent.getIntExtra("minutes", 2),
            intent.getIntExtra("deja", 0),
            intent.getStringExtra("ensuite"));
    }
}
