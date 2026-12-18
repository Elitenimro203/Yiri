package ci.yiri.app;

import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

import ci.yiri.app.alarmes.YiriAlarmesPlugin;

public class MainActivity extends BridgeActivity {
    /** Écran à ouvrir depuis une notification (seulement ceux de la liste ci-dessous). */
    public static final String EXTRA_OUVRIR = "ci.yiri.app.OUVRIR";
    public static final String ECRAN_BLOC = "/concentration";
    @Override
    public void onCreate(Bundle savedInstanceState) {
        // Plugin propre à Yiri : les alarmes de « Ta journée » sur le téléphone.
        registerPlugin(YiriAlarmesPlugin.class);
        super.onCreate(savedInstanceState);
        ouvrirPartage(getIntent());
        ouvrirEcran(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        ouvrirPartage(intent);
        ouvrirEcran(intent);
    }

    /** « Entrer dans le bloc » depuis la notification : le seuil du bloc en cours. */
    private void ouvrirEcran(Intent intent) {
        if (intent == null || getBridge() == null) return;
        String ecran = intent.getStringExtra(EXTRA_OUVRIR);
        if (!ECRAN_BLOC.equals(ecran)) return;
        intent.removeExtra(EXTRA_OUVRIR); // ne pas y revenir au prochain retour
        String cible = getBridge().getLocalUrl() + ECRAN_BLOC;
        getBridge().getWebView().post(() -> getBridge().getWebView().loadUrl(cible));
    }

    /**
     * Boomplay (ou YouTube…) → Partager → Yiri : on ouvre « Ranger un son »
     * avec le texte partagé. L'appli n'en garde que le lien et le titre.
     */
    private void ouvrirPartage(Intent intent) {
        if (intent == null || !Intent.ACTION_SEND.equals(intent.getAction())) return;
        String texte = intent.getStringExtra(Intent.EXTRA_TEXT);
        if (texte == null || !texte.contains("http") || getBridge() == null) return;
        intent.setAction(Intent.ACTION_MAIN); // ne pas rouvrir la feuille au prochain retour
        String cible = getBridge().getLocalUrl() + "/today?ranger=" + Uri.encode(texte.length() > 1000 ? texte.substring(0, 1000) : texte);
        getBridge().getWebView().post(() -> getBridge().getWebView().loadUrl(cible));
    }
}
