"""« Ça t'a aidé ? » après un rituel : facultatif, un geste, propre à chacun."""
from conftest import enregistrer_et_connecter


def test_retour_enregistre_et_prive(client):
    h1 = enregistrer_et_connecter(client, "ret1")
    h2 = enregistrer_et_connecter(client, "ret2")
    r = client.post("/retours", json={"rituel": "veillee", "reponse": "un_peu"}, headers=h1)
    assert r.status_code == 201, r.text
    assert [x["reponse"] for x in client.get("/retours", headers=h1).json()] == ["un_peu"]
    assert client.get("/retours", headers=h2).json() == []


def test_valeurs_inconnues_refusees(client):
    h = enregistrer_et_connecter(client, "ret3")
    assert client.post("/retours", json={"rituel": "autre", "reponse": "oui"}, headers=h).status_code == 422
    assert client.post("/retours", json={"rituel": "revient", "reponse": "bof"}, headers=h).status_code == 422
