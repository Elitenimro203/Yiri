package ci.yiri.app;

import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

import ci.yiri.app.alarmes.YiriAlarmesPlugin;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        // Plugin propre à Yiri : les alarmes de « Ta journée » sur le téléphone.
        registerPlugin(YiriAlarmesPlugin.class);
        super.onCreate(savedInstanceState);
        ouvrirPartage(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        ouvrirPartage(intent);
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
