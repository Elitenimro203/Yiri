"""Réveil sur n'importe quel bloc : la sieste de 14 h sonne comme le lever."""
from conftest import enregistrer_et_connecter


def test_un_bloc_n_est_pas_un_reveil_par_defaut(client):
    h = enregistrer_et_connecter(client, "rev1")
    r = client.post("/notifications", json={"libelle": "Bloc SQL", "heure": "09:00", "jours_actifs": "1"}, headers=h)
    assert r.status_code == 201 and r.json()["reveil"] is False


def test_reveil_pose_puis_retire(client):
    h = enregistrer_et_connecter(client, "rev2")
    r = client.post("/notifications", json={"libelle": "Fin de sieste", "heure": "14:00", "jours_actifs": "1,2,3",
                                             "reveil": True}, headers=h)
    assert r.status_code == 201 and r.json()["reveil"] is True
    nid = r.json()["id_notification"]
    r = client.patch(f"/notifications/{nid}", json={"reveil": False}, headers=h)
    assert r.status_code == 200 and r.json()["reveil"] is False
    r = client.get("/notifications", headers=h)
    assert [n["reveil"] for n in r.json()] == [False]
