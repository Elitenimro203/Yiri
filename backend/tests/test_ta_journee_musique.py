"""Musique par bloc : un lien facultatif, proposé d'un geste au début du bloc."""
from conftest import enregistrer_et_connecter


def test_musique_posee_modifiee_et_retiree(client):
    h = enregistrer_et_connecter(client, "mus1")
    r = client.post("/notifications", json={"libelle": "Bloc SQL", "heure": "05:00", "jours_actifs": "1,2,3,4,5",
                                             "musique": "https://www.boomplay.com/playlists/123"}, headers=h)
    assert r.status_code == 201, r.text
    assert r.json()["musique"] == "https://www.boomplay.com/playlists/123"
    nid = r.json()["id_notification"]

    r = client.patch(f"/notifications/{nid}", json={"musique": "  "}, headers=h)
    assert r.status_code == 200 and r.json()["musique"] is None

    r = client.patch(f"/notifications/{nid}", json={"musique": "boomplay"}, headers=h)
    assert r.status_code == 422


def test_un_bloc_sans_musique_reste_sans_musique(client):
    h = enregistrer_et_connecter(client, "mus2")
    r = client.post("/notifications", json={"libelle": "Méditation", "heure": "04:45", "jours_actifs": "1"}, headers=h)
    assert r.status_code == 201 and r.json()["musique"] is None


def test_partage_boomplay_colle_avec_du_texte(client):
    # Le bouton « Partager » de Boomplay colle du texte avant le lien.
    h = enregistrer_et_connecter(client, "mus3")
    partage = "Écoute Ma nature sur Boomplay ! https://www.boomplay.com/songs/98765?from=share"
    r = client.post("/notifications", json={"libelle": "Bloc gospel", "heure": "06:00", "jours_actifs": "1",
                                             "musique": partage}, headers=h)
    assert r.status_code == 201
    assert r.json()["musique"] == "https://www.boomplay.com/songs/98765?from=share"
