"""« Ta journée » v3 : un bloc peut avoir une fin, et se modifie entièrement."""
import sqlalchemy as sa

from conftest import enregistrer_et_connecter
from app.core.migrations import ajouter_heure_fin_sur_notifications


def test_un_bloc_sans_fin_par_defaut_puis_avec_fin(client):
    h = enregistrer_et_connecter(client, "tf1")
    r = client.post("/notifications", json={"libelle": "Bloc job", "heure": "14:00", "jours_actifs": "1,2,3,4,5,6"}, headers=h)
    assert r.status_code == 201, r.text
    assert r.json()["heure_fin"] is None
    nid = r.json()["id_notification"]
    r = client.patch(f"/notifications/{nid}", json={"heure_fin": "16:30"}, headers=h)
    assert r.json()["heure_fin"] == "16:30:00"
    r = client.patch(f"/notifications/{nid}", json={"heure_fin": None}, headers=h)
    assert r.json()["heure_fin"] is None


def test_modifier_tout_le_bloc(client):
    h = enregistrer_et_connecter(client, "tf2")
    nid = client.post("/notifications", json={"libelle": "Sport", "heure": "17:30", "jours_actifs": "1,3,5"}, headers=h).json()["id_notification"]
    r = client.patch(f"/notifications/{nid}", json={"libelle": "Sport · course", "heure": "18:00", "jours_actifs": "2,4"}, headers=h)
    assert r.status_code == 200, r.text
    assert (r.json()["libelle"], r.json()["heure"], r.json()["jours_actifs"]) == ("Sport · course", "18:00:00", "2,4")


def test_modification_refuse_un_jour_invalide_et_la_construction_d_un_autre(client):
    h = enregistrer_et_connecter(client, "tf3")
    nid = client.post("/notifications", json={"libelle": "Lecture", "heure": "16:30", "jours_actifs": "1"}, headers=h).json()["id_notification"]
    assert client.patch(f"/notifications/{nid}", json={"jours_actifs": "8"}, headers=h).status_code == 422
    assert client.patch(f"/notifications/{nid}", json={"id_axe": 999999}, headers=h).status_code == 404


def test_migration_heure_fin_idempotente(tmp_path):
    e = sa.create_engine(f"sqlite:///{tmp_path}/f.db")
    with e.begin() as c:
        c.execute(sa.text("CREATE TABLE notifications (id_notification INTEGER PRIMARY KEY, libelle VARCHAR(100))"))
        c.execute(sa.text("INSERT INTO notifications (libelle) VALUES ('ancien')"))
    ajouter_heure_fin_sur_notifications(e)
    ajouter_heure_fin_sur_notifications(e)
    with e.begin() as c:
        assert c.execute(sa.text("SELECT heure_fin FROM notifications")).scalar() is None
