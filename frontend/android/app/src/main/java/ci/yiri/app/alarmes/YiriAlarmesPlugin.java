package ci.yiri.app.alarmes;

import android.Manifest;
import android.app.AlarmManager;
import android.app.NotificationManager;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.PowerManager;
import android.provider.Settings;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

/** Le pont entre Yiri (l'interface) et les alarmes du téléphone. */
@CapacitorPlugin(
    name = "YiriAlarmes",
    permissions = { @Permission(strings = { Manifest.permission.POST_NOTIFICATIONS }, alias = "notifications") }
)
public class YiriAlarmesPlugin extends Plugin {

    @Override
    public void load() {
        Notifs.creerCanaux(getContext());
    }

    @PluginMethod
    public void programmer(PluginCall call) {
        JSArray evenements = call.getArray("evenements", new JSArray());
        Planificateur.enregistrer(getContext(), evenements);
        JSObject ret = new JSObject();
        ret.put("programmes", Planificateur.nombre(getContext()));
        call.resolve(ret);
    }

    @PluginMethod
    public void essai(PluginCall call) {
        Planificateur.essai(getContext());
        call.resolve();
    }

    @PluginMethod
    public void annuler(PluginCall call) {
        Planificateur.toutAnnuler(getContext());
        call.resolve();
    }

    @PluginMethod
    public void etat(PluginCall call) {
        call.resolve(lireEtat());
    }

    @PluginMethod
    public void demanderNotifications(PluginCall call) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU || getPermissionState("notifications") == PermissionState.GRANTED) {
            call.resolve(lireEtat());
            return;
        }
        requestPermissionForAlias("notifications", call, "apresPermission");
    }

    @PermissionCallback
    private void apresPermission(PluginCall call) {
        call.resolve(lireEtat());
    }

    /** Ouvre le réglage d'Android qui empêche de mettre Yiri en veille (téléphones qui coupent les alarmes). */
    @PluginMethod
    public void ouvrirReglageBatterie(PluginCall call) {
        Context c = getContext();
        Intent i = new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:" + c.getPackageName()));
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try {
            c.startActivity(i);
        } catch (Exception e) {
            Intent repli = new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            try { c.startActivity(repli); } catch (Exception ignore) { /* rien à ouvrir */ }
        }
        call.resolve();
    }

    /** Ouvre les réglages de notification de Yiri dans Android (sons, écran verrouillé). */
    @PluginMethod
    public void ouvrirReglagesNotifications(PluginCall call) {
        Context c = getContext();
        Intent i;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            i = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, c.getPackageName());
        } else {
            i = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + c.getPackageName()));
        }
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try { c.startActivity(i); } catch (Exception ignore) { /* rien à ouvrir */ }
        call.resolve();
    }

    /** Ouvre un lien web dans l'appli qui le prend en charge (Boomplay, YouTube, Spotify…). */
    @PluginMethod
    public void ouvrirLien(PluginCall call) {
        String url = call.getString("url", "");
        if (!Notifs.lienValide(url)) {
            call.reject("Lien invalide");
            return;
        }
        Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse(url)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try {
            getContext().startActivity(i);
            call.resolve();
        } catch (Exception e) {
            call.reject("Aucune appli pour ouvrir ce lien");
        }
    }

    private JSObject lireEtat() {
        Context c = getContext();
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        AlarmManager am = c.getSystemService(AlarmManager.class);
        PowerManager pm = c.getSystemService(PowerManager.class);
        JSObject o = new JSObject();
        o.put("notifications", nm.areNotificationsEnabled());
        o.put("alarmesExactes", Planificateur.peutEtreExact(am));
        o.put("libreDeVeille", pm.isIgnoringBatteryOptimizations(c.getPackageName()));
        o.put("programmes", Planificateur.nombre(c));
        return o;
    }
}
