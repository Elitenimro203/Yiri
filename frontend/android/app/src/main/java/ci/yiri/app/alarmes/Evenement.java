package ci.yiri.app.alarmes;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;

/** Un bloc de « Ta journée » à une date précise : début, fin (facultative), et ce qu'il faut dire. */
final class Evenement {
    final String cle;
    final String titre;
    final long debut;
    final long fin; // 0 = pas de fin connue
    final boolean sonne;
    final String heureDebut;
    final String heureFin;
    final String ensuite; // « 15:45 · Bloc création », ou vide
    final boolean reveil; // premier bloc du matin : sonne comme un réveil
    final String musique; // lien à ouvrir d'un geste, ou vide

    Evenement(String cle, String titre, long debut, long fin, boolean sonne, String heureDebut, String heureFin, String ensuite) {
        this(cle, titre, debut, fin, sonne, heureDebut, heureFin, ensuite, false, "");
    }

    Evenement(String cle, String titre, long debut, long fin, boolean sonne, String heureDebut, String heureFin, String ensuite,
              boolean reveil, String musique) {
        this.cle = cle;
        this.titre = titre;
        this.debut = debut;
        this.fin = fin;
        this.sonne = sonne;
        this.heureDebut = heureDebut;
        this.heureFin = heureFin;
        this.ensuite = ensuite;
        this.reveil = reveil;
        this.musique = musique == null ? "" : musique;
    }

    /** « Encore 5 min » : seulement pour un bloc d'au moins 20 minutes. */
    long bientotFini() {
        return aUneFin() && fin - debut >= 20 * 60 * 1000L ? fin - 5 * 60 * 1000L : 0;
    }

    boolean aUneFin() {
        return fin > debut;
    }

    boolean enCoursA(long t) {
        return aUneFin() && debut <= t && t < fin;
    }

    JSONObject versJson() throws JSONException {
        JSONObject o = new JSONObject();
        o.put("cle", cle);
        o.put("titre", titre);
        o.put("debut", debut);
        o.put("fin", fin);
        o.put("sonne", sonne);
        o.put("heureDebut", heureDebut);
        o.put("heureFin", heureFin);
        o.put("ensuite", ensuite);
        o.put("reveil", reveil);
        o.put("musique", musique);
        return o;
    }

    static Evenement depuisJson(JSONObject o) {
        return new Evenement(
            o.optString("cle", ""),
            o.optString("titre", "Bloc"),
            o.optLong("debut", 0),
            o.optLong("fin", 0),
            o.optBoolean("sonne", true),
            o.optString("heureDebut", ""),
            o.optString("heureFin", ""),
            o.optString("ensuite", ""),
            o.optBoolean("reveil", false),
            o.optString("musique", "")
        );
    }

    static List<Evenement> liste(JSONArray a) {
        List<Evenement> out = new ArrayList<>();
        if (a == null) return out;
        for (int i = 0; i < a.length(); i++) {
            JSONObject o = a.optJSONObject(i);
            if (o == null) continue;
            Evenement e = depuisJson(o);
            if (e.debut > 0 && !e.cle.isEmpty()) out.add(e);
        }
        return out;
    }
}
