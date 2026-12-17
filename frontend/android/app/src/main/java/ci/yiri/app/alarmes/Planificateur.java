package ci.yiri.app.alarmes;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;

import org.json.JSONArray;
import org.json.JSONException;

import java.util.ArrayList;
import java.util.List;

/**
 * Le cœur hors ligne : la liste des blocs à venir est gardée sur le téléphone,
 * et Android réveille Yiri à chaque début et chaque fin, appli fermée ou
 * écran éteint. Aucun serveur n'intervient ici.
 */
public final class Planificateur {
    private static final String PREFS = "yiri_alarmes";
    private static final String CLE_EVENEMENTS = "evenements";
    private static final String CLE_ESSAI = "essai";
    private static final String CLE_DERNIER_PASSAGE = "dernier_passage";
    private static final String CLE_AFFICHE = "affiche";

    static final String ACTION_REVEIL = "ci.yiri.app.REVEIL_BLOC";
    private static final int REQ_EVENEMENT = 1;
    private static final int REQ_MISE_A_JOUR = 2;
    private static final int REQ_REVEIL = 3;

    /** Au-delà, on ne fait plus sonner un signe manqué (téléphone éteint, etc.). */
    private static final long RATTRAPAGE_MAX_MS = 10 * 60 * 1000L;
    /** La bulle de l'écran verrouillé se redessine à peu près toutes les 5 minutes. */
    private static final long MISE_A_JOUR_MS = 5 * 60 * 1000L;

    private Planificateur() {}

    private static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    /** Remplace la liste des blocs à venir, sans faire sonner ce qui est déjà passé. */
    public static void enregistrer(Context c, JSONArray evenements) {
        prefs(c).edit()
            .putString(CLE_EVENEMENTS, evenements.toString())
            .putLong(CLE_DERNIER_PASSAGE, System.currentTimeMillis())
            .apply();
        planifier(c);
    }

    /** Un bloc d'essai de deux minutes, qui commence maintenant. */
    public static void essai(Context c) {
        essai(c, "Essai · bloc de 2 minutes", 2, 0, "");
    }

    /**
     * Bloc d'essai : commencé il y a {@code dejaFaites} minutes, il dure
     * {@code minutes} minutes en tout.
     */
    public static void essai(Context c, String titre, int minutes, int dejaFaites, String ensuite) {
        long t = System.currentTimeMillis() - dejaFaites * 60 * 1000L;
        long fin = t + minutes * 60 * 1000L;
        Evenement e = new Evenement("essai-" + t, titre, t, fin, true,
            Notifs.heure(t), Notifs.heure(fin), ensuite == null ? "" : ensuite);
        JSONArray a = new JSONArray();
        try {
            a.put(e.versJson());
        } catch (JSONException ignore) {
            return;
        }
        // Le début est montré tout de suite : le prochain réveil ne le rejoue pas.
        prefs(c).edit()
            .putString(CLE_ESSAI, a.toString())
            .putLong(CLE_DERNIER_PASSAGE, System.currentTimeMillis())
            .apply();
        Notifs.afficherEnCours(c, e, Notifs.Son.DEBUT, "");
        prefs(c).edit().putString(CLE_AFFICHE, e.cle).apply();
        planifier(c);
    }

    public static void toutAnnuler(Context c) {
        prefs(c).edit().clear().apply();
        AlarmManager am = c.getSystemService(AlarmManager.class);
        am.cancel(intention(c, REQ_EVENEMENT));
        am.cancel(intention(c, REQ_MISE_A_JOUR));
        am.cancel(intention(c, REQ_REVEIL));
        Notifs.arreterReveil(c);
        Notifs.retirerEnCours(c);
    }

    static List<Evenement> lire(Context c) {
        List<Evenement> out = new ArrayList<>();
        SharedPreferences p = prefs(c);
        for (String cle : new String[] {CLE_EVENEMENTS, CLE_ESSAI}) {
            try {
                out.addAll(Evenement.liste(new JSONArray(p.getString(cle, "[]"))));
            } catch (JSONException ignore) {
                // liste illisible : on l'ignore, la prochaine ouverture de Yiri la réécrit
            }
        }
        return out;
    }

    static int nombre(Context c) {
        long t = System.currentTimeMillis();
        int n = 0;
        for (Evenement e : lire(c)) if (e.debut > t || e.enCoursA(t)) n++;
        return n;
    }

    /** Appelé à chaque réveil : fait les signes dus, puis programme le prochain réveil. */
    static void reveil(Context c) {
        long t = System.currentTimeMillis();
        SharedPreferences p = prefs(c);
        // Sans passage enregistré, on rattrape les dix dernières minutes : un
        // réveil arrive toujours un peu après l'heure du signe.
        long depuis = Math.max(p.getLong(CLE_DERNIER_PASSAGE, t - RATTRAPAGE_MAX_MS), t - RATTRAPAGE_MAX_MS);
        long jusqua = t + 30_000L; // un réveil un peu en avance compte

        Evenement debut = null;
        Evenement fin = null;
        Evenement bientot = null;
        for (Evenement e : lire(c)) {
            if (e.debut > depuis && e.debut <= jusqua && (debut == null || e.debut > debut.debut)) debut = e;
            if (e.aUneFin() && e.fin > depuis && e.fin <= jusqua && (fin == null || e.fin > fin.fin)) fin = e;
            long b = e.bientotFini();
            if (e.sonne && b > depuis && b <= jusqua) bientot = e;
        }
        p.edit().putLong(CLE_DERNIER_PASSAGE, jusqua).apply();

        if (bientot != null && debut == null && fin == null) Notifs.afficherBientot(c, bientot);
        // Le réveil sonne en plus de la bulle : un son d'alarme qui insiste.
        if (debut != null && debut.sonne && debut.reveil) Notifs.afficherReveil(c, debut);

        if (debut != null) {
            if (debut.aUneFin()) {
                // Un bloc qui commence quand un autre finit : un seul son, celui de la fin.
                Notifs.Son son = !debut.sonne || debut.reveil ? Notifs.Son.AUCUN : (fin != null && fin.sonne ? Notifs.Son.FIN : Notifs.Son.DEBUT);
                Notifs.afficherEnCours(c, debut, son, fin != null ? fin.titre : "");
                p.edit().putString(CLE_AFFICHE, debut.cle).apply();
            } else {
                Notifs.retirerEnCours(c);
                p.edit().remove(CLE_AFFICHE).apply();
                if (debut.sonne && !debut.reveil) Notifs.afficherDebutSimple(c, debut);
            }
        } else if (fin != null) {
            Notifs.retirerEnCours(c);
            p.edit().remove(CLE_AFFICHE).apply();
            if (fin.sonne) Notifs.afficherFin(c, fin);
        }
        planifier(c);
    }

    /** Montre le bloc en cours s'il y en a un, et programme le prochain réveil. */
    static void planifier(Context c) {
        long t = System.currentTimeMillis();
        SharedPreferences p = prefs(c);
        List<Evenement> liste = lire(c);

        Evenement courant = null;
        long prochain = Long.MAX_VALUE;
        for (Evenement e : liste) {
            if (e.enCoursA(t) && (courant == null || e.debut > courant.debut)) courant = e;
            if (e.debut > t) prochain = Math.min(prochain, e.debut);
            if (e.aUneFin() && e.fin > t) prochain = Math.min(prochain, e.fin);
            if (e.sonne && e.bientotFini() > t) prochain = Math.min(prochain, e.bientotFini());
        }

        String affiche = p.getString(CLE_AFFICHE, null);
        if (courant != null) {
            // Redessine la bulle en silence (le temps a avancé).
            Notifs.afficherEnCours(c, courant, Notifs.Son.AUCUN, "");
            p.edit().putString(CLE_AFFICHE, courant.cle).apply();
        } else if (affiche != null) {
            Notifs.retirerEnCours(c);
            p.edit().remove(CLE_AFFICHE).apply();
        }

        AlarmManager am = c.getSystemService(AlarmManager.class);
        PendingIntent pi = intention(c, REQ_EVENEMENT);
        if (prochain == Long.MAX_VALUE) {
            am.cancel(pi);
        } else if (peutEtreExact(am)) {
            // setAlarmClock plutôt que setExactAndAllowWhileIdle : certains
            // téléphones retardaient les débuts et fins de plusieurs minutes
            // (essai du 17 déc.). Un réveil, Android ne le retarde jamais.
            am.setAlarmClock(new AlarmManager.AlarmClockInfo(prochain, ouvrirYiri(c)), pi);
        } else {
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, prochain, pi);
        }

        // Le prochain réveil du matin passe par setAlarmClock : Android le traite
        // comme le réveil du téléphone (jamais retardé, icône de réveil visible).
        Evenement prochainReveil = null;
        for (Evenement e : liste) {
            if (e.reveil && e.sonne && e.debut > t && (prochainReveil == null || e.debut < prochainReveil.debut)) prochainReveil = e;
        }
        PendingIntent piReveil = intention(c, REQ_REVEIL);
        if (prochainReveil != null) {
            am.setAlarmClock(new AlarmManager.AlarmClockInfo(prochainReveil.debut, ouvrirYiri(c)), piReveil);
        } else {
            am.cancel(piReveil);
        }

        PendingIntent maj = intention(c, REQ_MISE_A_JOUR);
        if (courant != null && t + MISE_A_JOUR_MS < courant.fin) {
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, t + MISE_A_JOUR_MS, maj);
        } else {
            am.cancel(maj);
        }
    }

    static boolean peutEtreExact(AlarmManager am) {
        return Build.VERSION.SDK_INT < Build.VERSION_CODES.S || am.canScheduleExactAlarms();
    }

    private static PendingIntent ouvrirYiri(Context c) {
        Intent i = new Intent(c, ci.yiri.app.MainActivity.class).setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        return PendingIntent.getActivity(c, 11, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private static PendingIntent intention(Context c, int code) {
        Intent i = new Intent(c, ReveilBloc.class).setAction(ACTION_REVEIL);
        return PendingIntent.getBroadcast(c, code, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }
}
