package ci.yiri.app.alarmes;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.media.AudioAttributes;
import android.net.Uri;
import android.os.Build;
import android.os.SystemClock;
import android.widget.RemoteViews;

import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

import ci.yiri.app.MainActivity;
import ci.yiri.app.R;

/**
 * Les signes de Yiri sur le téléphone. Cinq canaux, que la personne peut
 * régler dans Android : réveil (son d'alarme qui insiste, passe le mode
 * Ne pas déranger comme un réveil), début d'un bloc (son doux), « encore
 * 5 min » (petit signe), fin d'un bloc (carillon) et bloc en cours
 * (silencieux, c'est la bulle qui compte à rebours).
 */
final class Notifs {
    enum Son { AUCUN, DEBUT, FIN }

    static final String CANAL_REVEIL = "bloc_reveil_v1";
    static final String CANAL_DEBUT = "bloc_debut_v2";
    static final String CANAL_BIENTOT = "bloc_bientot_v1";
    static final String CANAL_FIN = "bloc_fin_v2";
    static final String CANAL_CALME = "bloc_calme_v1";

    static final String ACTION_ARRET_REVEIL = "ci.yiri.app.ARRET_REVEIL";

    private static final int ID_EN_COURS = 4201;
    private static final int ID_SIGNE = 4202;
    private static final int ID_REVEIL = 4203;
    private static final int ID_BIENTOT = 4204;
    /** Le réveil sonne au plus 10 minutes s'il n'est pas arrêté. */
    private static final long REVEIL_MAX_MS = 10 * 60 * 1000L;

    private Notifs() {}

    static String heure(long t) {
        return new SimpleDateFormat("HH:mm", Locale.FRANCE).format(new Date(t));
    }

    static void creerCanaux(Context c) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        AudioAttributes attributs = new AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_NOTIFICATION)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
            .build();

        NotificationChannel debut = new NotificationChannel(CANAL_DEBUT, "Début d'un bloc", NotificationManager.IMPORTANCE_HIGH);
        debut.setDescription("Deux notes qui montent quand un bloc commence. Tu peux choisir un autre son ici.");
        debut.setSound(son(c, R.raw.yiri_debut), attributs);
        debut.enableVibration(true);
        debut.setVibrationPattern(new long[] {0, 120, 80, 120});
        debut.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);

        NotificationChannel fin = new NotificationChannel(CANAL_FIN, "Fin d'un bloc", NotificationManager.IMPORTANCE_HIGH);
        fin.setDescription("Trois notes qui descendent quand le temps d'un bloc est écoulé. Tu peux choisir un autre son ici.");
        fin.setSound(son(c, R.raw.yiri_fin), attributs);
        fin.enableVibration(true);
        fin.setVibrationPattern(new long[] {0, 200, 120, 200, 120, 200});
        fin.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);

        NotificationChannel calme = new NotificationChannel(CANAL_CALME, "Bloc en cours", NotificationManager.IMPORTANCE_DEFAULT);
        calme.setDescription("Le temps qui reste, sur l'écran verrouillé. Sans bruit.");
        calme.setSound(null, null);
        calme.enableVibration(false);
        calme.setShowBadge(false);
        calme.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);

        // Le réveil passe par le volume « Alarme » : il sonne comme le réveil
        // du téléphone, y compris en mode Ne pas déranger (si les alarmes y
        // sont autorisées, ce qui est le réglage d'Android par défaut).
        AudioAttributes alarme = new AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_ALARM)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
            .build();
        NotificationChannel reveil = new NotificationChannel(CANAL_REVEIL, "Réveil", NotificationManager.IMPORTANCE_HIGH);
        reveil.setDescription("Le premier bloc du matin et les blocs marqués « réveil » sonnent comme un réveil, jusqu'à ce que tu l'arrêtes.");
        reveil.setSound(son(c, R.raw.yiri_reveil), alarme);
        reveil.enableVibration(true);
        reveil.setVibrationPattern(new long[] {0, 400, 300, 400, 300, 400});
        reveil.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);

        NotificationChannel bientot = new NotificationChannel(CANAL_BIENTOT, "Encore 5 minutes", NotificationManager.IMPORTANCE_DEFAULT);
        bientot.setDescription("Un petit signe 5 minutes avant la fin d'un bloc d'au moins 20 minutes.");
        bientot.setSound(son(c, R.raw.yiri_bientot), attributs);
        bientot.enableVibration(true);
        bientot.setVibrationPattern(new long[] {0, 30});
        bientot.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);

        // Anciennes catégories (son plus discret) : remplacées par les v2.
        nm.deleteNotificationChannel("bloc_debut_v1");
        nm.deleteNotificationChannel("bloc_fin_v1");
        nm.createNotificationChannel(reveil);
        nm.createNotificationChannel(bientot);
        nm.createNotificationChannel(debut);
        nm.createNotificationChannel(fin);
        nm.createNotificationChannel(calme);
    }

    private static Uri son(Context c, int res) {
        return Uri.parse("android.resource://" + c.getPackageName() + "/" + res);
    }

    private static Notification.Builder builder(Context c, String canal) {
        creerCanaux(c);
        Notification.Builder b = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
            ? new Notification.Builder(c, canal)
            : new Notification.Builder(c);
        b.setSmallIcon(R.drawable.ic_stat_yiri)
            .setColor(0xFF2346B8)
            .setVisibility(Notification.VISIBILITY_PUBLIC)
            .setContentIntent(ouvrirYiri(c))
            .setShowWhen(false);
        return b;
    }

    static boolean lienValide(String url) {
        return url != null && (url.startsWith("https://") || url.startsWith("http://"));
    }

    /** Ouvre la musique du bloc dans l'appli qui prend le lien (Boomplay, YouTube…). */
    private static PendingIntent ouvrirMusique(Context c, String url) {
        Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse(url)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        return PendingIntent.getActivity(c, 7, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private static void ajouterMusique(Context c, Notification.Builder b, Evenement e) {
        if (!lienValide(e.musique)) return;
        b.addAction(new Notification.Action.Builder(null, "▶ Ambiance du bloc", ouvrirMusique(c, e.musique)).build());
    }

    /** « Entrer dans le bloc » : ouvre Yiri directement sur le seuil du bloc. */
    private static PendingIntent entrerDansLeBloc(Context c) {
        Intent i = new Intent(c, MainActivity.class)
            .putExtra(MainActivity.EXTRA_OUVRIR, MainActivity.ECRAN_BLOC)
            .setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        return PendingIntent.getActivity(c, 11, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private static PendingIntent ouvrirYiri(Context c) {
        Intent i = new Intent(c, MainActivity.class)
            .setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        return PendingIntent.getActivity(c, 0, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    /** La bulle du bloc en cours : compte à rebours vivant, même écran verrouillé. */
    static void afficherEnCours(Context c, Evenement e, Son son, String blocPrecedent) {
        long t = System.currentTimeMillis();
        long reste = Math.max(0, e.fin - t);
        long total = Math.max(1, e.fin - e.debut);
        int ecoule = (int) Math.min(1000, Math.max(0, (t - e.debut) * 1000 / total));
        long base = SystemClock.elapsedRealtime() + reste;

        String plage = e.heureDebut + " → " + e.heureFin;
        String bas = !blocPrecedent.isEmpty() ? "Fin de « " + blocPrecedent + " »"
            : !e.ensuite.isEmpty() ? "Ensuite " + e.ensuite : "Rien de prévu juste après";

        RemoteViews petit = new RemoteViews(c.getPackageName(), R.layout.notif_bloc);
        petit.setTextViewText(R.id.titre, e.titre);
        petit.setTextViewText(R.id.plage, "jusqu'à " + e.heureFin);
        petit.setChronometer(R.id.chrono, base, null, true);
        petit.setChronometerCountDown(R.id.chrono, true);
        petit.setProgressBar(R.id.anneau, 1000, 1000 - ecoule, false);

        RemoteViews grand = new RemoteViews(c.getPackageName(), R.layout.notif_bloc_grand);
        grand.setTextViewText(R.id.titre, e.titre);
        grand.setTextViewText(R.id.plage, plage);
        grand.setTextViewText(R.id.ensuite, bas);
        grand.setChronometer(R.id.chrono, base, null, true);
        grand.setChronometerCountDown(R.id.chrono, true);
        grand.setProgressBar(R.id.anneau, 1000, 1000 - ecoule, false);

        String canal = son == Son.FIN ? CANAL_FIN : son == Son.DEBUT ? CANAL_DEBUT : CANAL_CALME;
        Notification.Builder b = builder(c, canal)
            .setContentTitle(e.titre)
            .setContentText(plage)
            .setSubText("jusqu'à " + e.heureFin)
            .setOngoing(true)
            .setOnlyAlertOnce(son == Son.AUCUN)
            .setCategory(Notification.CATEGORY_PROGRESS)
            .setStyle(new Notification.DecoratedCustomViewStyle())
            .setCustomContentView(petit)
            .setCustomBigContentView(grand);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) b.setTimeoutAfter(reste + 60_000L);
        if (son == Son.AUCUN && Build.VERSION.SDK_INT < Build.VERSION_CODES.O) b.setSound(null);
        b.addAction(new Notification.Action.Builder(null, "Entrer dans le bloc", entrerDansLeBloc(c)).build());
        ajouterMusique(c, b, e);

        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (son != Son.AUCUN) nm.cancel(ID_SIGNE);
        nm.notify(ID_EN_COURS, b.build());
    }

    /**
     * Premier bloc du matin : un son d'alarme qui insiste (comme un réveil)
     * jusqu'à ce que tu touches « Je suis debout » ou balaies la notification,
     * 10 minutes au plus.
     */
    static void afficherReveil(Context c, Evenement e) {
        Intent arret = new Intent(c, ReveilBloc.class).setAction(ACTION_ARRET_REVEIL);
        PendingIntent piArret = PendingIntent.getBroadcast(c, 9, arret, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        String texte = e.aUneFin() ? e.heureDebut + " → " + e.heureFin : "C'est l'heure.";
        Notification.Builder b = builder(c, CANAL_REVEIL)
            .setContentTitle(e.heureDebut + " · " + e.titre)
            .setContentText(texte)
            .setCategory(Notification.CATEGORY_ALARM)
            .setAutoCancel(true)
            .setDeleteIntent(piArret)
            .addAction(new Notification.Action.Builder(null, "Je suis debout", piArret).build());
        ajouterMusique(c, b, e);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) b.setTimeoutAfter(REVEIL_MAX_MS);
        Notification n = b.build();
        n.flags |= Notification.FLAG_INSISTENT;
        c.getSystemService(NotificationManager.class).notify(ID_REVEIL, n);
    }

    static void arreterReveil(Context c) {
        c.getSystemService(NotificationManager.class).cancel(ID_REVEIL);
    }

    /** Cinq minutes avant la fin d'un bloc : un petit signe pour conclure sans couper net. */
    static void afficherBientot(Context c, Evenement e) {
        String texte = !e.ensuite.isEmpty() ? "Ensuite " + e.ensuite : "Prends le temps de conclure.";
        Notification.Builder b = builder(c, CANAL_BIENTOT)
            .setContentTitle("Encore 5 min · " + e.titre)
            .setContentText(texte)
            .setAutoCancel(true)
            .setCategory(Notification.CATEGORY_REMINDER);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) b.setTimeoutAfter(5 * 60 * 1000L);
        c.getSystemService(NotificationManager.class).notify(ID_BIENTOT, b.build());
    }

    static void retirerEnCours(Context c) {
        c.getSystemService(NotificationManager.class).cancel(ID_EN_COURS);
    }

    /** Un bloc sans heure de fin (le dernier de la journée) : un simple signe. */
    static void afficherDebutSimple(Context c, Evenement e) {
        Notification.Builder b = builder(c, CANAL_DEBUT)
            .setContentTitle(e.titre)
            .setContentText("C'est l'heure. Rien d'autre.")
            .setAutoCancel(true)
            .setCategory(Notification.CATEGORY_REMINDER);
        b.addAction(new Notification.Action.Builder(null, "Entrer dans le bloc", entrerDansLeBloc(c)).build());
        ajouterMusique(c, b, e);
        c.getSystemService(NotificationManager.class).notify(ID_SIGNE, b.build());
    }

    /** Le temps du bloc est écoulé : un carillon doux, et ce qui vient ensuite. */
    static void afficherFin(Context c, Evenement e) {
        String texte = !e.ensuite.isEmpty() ? "Ensuite " + e.ensuite : "Plus rien de prévu juste après.";
        Notification.Builder b = builder(c, CANAL_FIN)
            .setContentTitle(e.titre + " : le temps est écoulé")
            .setContentText(texte)
            .setStyle(new Notification.BigTextStyle().bigText(texte))
            .setAutoCancel(true)
            .setCategory(Notification.CATEGORY_REMINDER);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) b.setTimeoutAfter(30 * 60 * 1000L);
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        nm.cancel(ID_BIENTOT);
        nm.notify(ID_SIGNE, b.build());
    }
}
