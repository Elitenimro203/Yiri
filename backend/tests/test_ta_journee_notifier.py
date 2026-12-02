"""« Ta journée » : un rappel peut s'afficher sans sonner (notifier = False)."""
from datetime import datetime, time
from types import SimpleNamespace

import sqlalchemy as sa

from conftest import enregistrer_et_connecter
from app.core.notifications_timing import notification_doit_partir
from app.core.migrations import ajouter_notifier_sur_notifications


def test_par_defaut_un_rappel_sonne(client):
    h = enregistrer_et_connecter(client, "tj1")
    r = client.post("/notifications", json={"libelle": "Réveil", "heure": "04:30", "jours_actifs": "1,2,3,4,5,6,7"}, headers=h)
    assert r.status_code == 201, r.text
    assert r.json()["notifier"] is True


def test_bloc_silencieux_puis_rendu_sonore(client):
    h = enregistrer_et_connecter(client, "tj2")
    r = client.post("/notifications", json={"libelle": "Lecture", "heure": "16:45", "jours_actifs": "1,2,3,4,5,6", "notifier": False}, headers=h)
    nid = r.json()["id_notification"]
    assert r.json()["notifier"] is False
    r = client.patch(f"/notifications/{nid}", json={"notifier": True}, headers=h)
    assert r.json()["notifier"] is True


def test_un_bloc_silencieux_ne_part_jamais():
    lundi_1645 = datetime(2026, 11, 30, 16, 45)
    base = dict(actif=True, jours_actifs="1,2,3,4,5,6", heure=time(16, 45))
    assert notification_doit_partir(SimpleNamespace(**base, notifier=True), lundi_1645) is True
    assert notification_doit_partir(SimpleNamespace(**base, notifier=False), lundi_1645) is False


def test_migration_idempotente_et_garde_les_rappels_existants(tmp_path):
    e = sa.create_engine(f"sqlite:///{tmp_path}/v.db")
    with e.begin() as c:
        c.execute(sa.text("CREATE TABLE notifications (id_notification INTEGER PRIMARY KEY, libelle VARCHAR(100))"))
        c.execute(sa.text("INSERT INTO notifications (libelle) VALUES ('ancien')"))
    ajouter_notifier_sur_notifications(e)
    ajouter_notifier_sur_notifications(e)  # deuxième passage : rien ne casse
    with e.begin() as c:
        assert c.execute(sa.text("SELECT notifier FROM notifications")).scalar() in (1, True)
