package ci.yiri.app.alarmes;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Android réveille Yiri ici, au début ou à la fin d'un bloc (et pour redessiner la bulle). */
public class ReveilBloc extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        if (Notifs.ACTION_ARRET_REVEIL.equals(intent.getAction())) {
            Notifs.arreterReveil(context);
            return;
        }
        Planificateur.reveil(context);
    }
}
