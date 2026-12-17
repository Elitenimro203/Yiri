"""Ambiances musicales : proposées par défaut, puis celles de la personne."""
from conftest import enregistrer_et_connecter


def test_ambiances_par_defaut_puis_les_siennes(client):
    h = enregistrer_et_connecter(client, "amb1")
    r = client.get("/ambiances", headers=h)
    assert r.status_code == 200
    assert [a["nom"] for a in r.json()["ambiances"]] == ["Gospel et paroles", "Rap", "Mélodies calmes", "Openings et endings d'anime"]

    mes = {"ambiances": [{"nom": "Manga", "lien": "https://www.boomplay.com/playlists/42"}]}
    r = client.put("/ambiances", json=mes, headers=h)
    assert r.status_code == 200, r.text
    assert client.get("/ambiances", headers=h).json()["ambiances"] == [
        {"nom": "Manga", "lien": "https://www.boomplay.com/playlists/42", "detail": "", "sons": [], "teinte": ""}
    ]


def test_un_lien_doit_etre_web(client):
    h = enregistrer_et_connecter(client, "amb2")
    r = client.put("/ambiances", json={"ambiances": [{"nom": "X", "lien": "boomplay"}]}, headers=h)
    assert r.status_code == 422


def test_plusieurs_sons_dans_une_ambiance(client):
    h = enregistrer_et_connecter(client, "amb3")
    sons = [
        {"lien": "https://www.boomplay.com/playlists/1", "titre": "Gospel du matin"},
        {"lien": "https://www.boomplay.com/songs/2", "titre": "Ma nature"},
    ]
    r = client.put("/ambiances", json={"ambiances": [{"nom": "Gospel", "sons": sons, "teinte": "ambre"}]}, headers=h)
    assert r.status_code == 200, r.text
    a = client.get("/ambiances", headers=h).json()["ambiances"][0]
    assert [s["titre"] for s in a["sons"]] == ["Gospel du matin", "Ma nature"]
    # Le premier son reste lisible par les versions qui ne connaissent qu'un lien.
    assert a["lien"] == "https://www.boomplay.com/playlists/1"
    assert a["teinte"] == "ambre"


def test_teinte_inconnue_ignoree_et_son_sans_lien_refuse(client):
    h = enregistrer_et_connecter(client, "amb4")
    r = client.put("/ambiances", json={"ambiances": [{"nom": "X", "teinte": "fluo"}]}, headers=h)
    assert r.status_code == 200
    assert client.get("/ambiances", headers=h).json()["ambiances"][0]["teinte"] == ""
    r = client.put("/ambiances", json={"ambiances": [{"nom": "X", "sons": [{"lien": "boomplay"}]}]}, headers=h)
    assert r.status_code == 422
