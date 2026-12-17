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
        {"nom": "Manga", "lien": "https://www.boomplay.com/playlists/42", "detail": ""}
    ]


def test_un_lien_doit_etre_web(client):
    h = enregistrer_et_connecter(client, "amb2")
    r = client.put("/ambiances", json={"ambiances": [{"nom": "X", "lien": "boomplay"}]}, headers=h)
    assert r.status_code == 422
