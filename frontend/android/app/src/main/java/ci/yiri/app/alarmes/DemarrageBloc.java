package ci.yiri.app.alarmes;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Démarrage du téléphone, mise à jour de Yiri, changement d'heure : on reprogramme, sans faire sonner le passé. */
public class DemarrageBloc extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        Planificateur.planifier(context);
    }
}
