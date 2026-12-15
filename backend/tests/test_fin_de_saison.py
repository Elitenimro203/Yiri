"""Fin de Saison : terminer une Saison fixe sa date de fin réelle (si absente)."""
from datetime import date

from conftest import enregistrer_et_connecter


def test_terminer_pose_la_date_de_fin(client):
    h = enregistrer_et_connecter(client, "fin1")
    s = client.post("/seasons", json={"nom": "Poser les bases", "date_debut": "2026-09-14"}, headers=h).json()
    r = client.post(f"/seasons/{s['id_saison']}/terminer", headers=h)
    assert r.status_code == 200, r.text
    assert r.json()["statut"] == "termine"
    assert r.json()["date_fin"] == date.today().isoformat()
    # La Trajectoire montre la fin, datée.
    items = client.get("/trajectory", headers=h).json()["items"]
    assert any(e["type"] == "season_ended" for e in items)


def test_terminer_ne_remplace_pas_une_date_de_fin_explicite(client):
    h = enregistrer_et_connecter(client, "fin2")
    s = client.post("/seasons", json={"nom": "Été", "date_debut": "2026-06-01", "date_fin": "2026-08-31"}, headers=h).json()
    r = client.post(f"/seasons/{s['id_saison']}/terminer", headers=h)
    assert r.json()["date_fin"] == "2026-08-31"


def test_ce_que_tu_retiens_est_une_reflexion_de_saison(client):
    h = enregistrer_et_connecter(client, "fin3")
    s = client.post("/seasons", json={"nom": "Poser les bases", "date_debut": "2026-09-14"}, headers=h).json()
    client.post(f"/seasons/{s['id_saison']}/terminer", headers=h)
    r = client.post("/bilans", json={"id_programme": s["id_saison"], "remarque": "J'ai appris à faire moins, mais vraiment.", "type_decision": "continuer"}, headers=h)
    assert r.status_code == 201, r.text
    assert r.json()["id_programme"] == s["id_saison"] and r.json()["semaine"] is None


def test_date_de_fin_prevue_posee_et_modifiable(client):
    h = enregistrer_et_connecter(client, "fin_prevue1")
    s = client.post("/seasons", json={"nom": "Data d'abord", "date_debut": "2026-12-16", "date_fin": "2099-03-14"}, headers=h).json()
    assert s["date_fin"] == "2099-03-14"
    r = client.patch(f"/seasons/{s['id_saison']}", json={"date_fin": "2099-03-21"}, headers=h)
    assert r.status_code == 200, r.text
    assert r.json()["date_fin"] == "2099-03-21"
    # Une fin avant le début est refusée, comme à la création.
    r = client.patch(f"/seasons/{s['id_saison']}", json={"date_fin": "2026-12-01"}, headers=h)
    assert r.status_code == 422
    # Une fin prévue n'apparaît pas comme « Saison terminée » dans la Trajectoire.
    items = client.get("/trajectory", headers=h).json()["items"]
    assert not any(e["type"] == "season_ended" for e in items)


def test_terminer_avant_la_fin_prevue_pose_aujourdhui(client):
    h = enregistrer_et_connecter(client, "fin_prevue2")
    s = client.post("/seasons", json={"nom": "Data d'abord", "date_debut": "2026-12-16", "date_fin": "2099-03-14"}, headers=h).json()
    r = client.post(f"/seasons/{s['id_saison']}/terminer", headers=h)
    assert r.json()["date_fin"] == date.today().isoformat()
    items = client.get("/trajectory", headers=h).json()["items"]
    assert any(e["type"] == "season_ended" for e in items)
