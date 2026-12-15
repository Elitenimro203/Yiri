"""« Ta journée » : un bloc peut ne valoir que pour une période (une phase de la Saison)."""
from datetime import date, datetime, time
from types import SimpleNamespace

import sqlalchemy as sa

from conftest import enregistrer_et_connecter
from app.core.migrations import ajouter_periode_sur_notifications
from app.core.notifications_timing import notification_due, notification_doit_partir


def _n(**kw):
    base = dict(actif=True, notifier=True, jours_actifs="1,2,3,4,5,6,7", heure=time(5, 0),
                dernier_envoi=None, valable_du=None, valable_au=None)
    base.update(kw)
    return SimpleNamespace(**base)


def test_un_bloc_sans_periode_vaut_toujours():
    assert notification_due(_n(), datetime(2027, 1, 20, 5, 0)) is True


def test_un_bloc_ne_sonne_que_dans_sa_periode():
    phase2 = _n(valable_du=date(2027, 1, 17), valable_au=date(2027, 2, 13))
    assert notification_due(phase2, datetime(2027, 1, 16, 5, 0)) is False
    assert notification_due(phase2, datetime(2027, 1, 17, 5, 0)) is True   # bornes incluses
    assert notification_due(phase2, datetime(2027, 2, 13, 5, 0)) is True
    assert notification_due(phase2, datetime(2027, 2, 14, 5, 0)) is False
    assert notification_doit_partir(phase2, datetime(2027, 1, 16, 5, 0)) is False
    assert notification_doit_partir(phase2, datetime(2027, 1, 18, 5, 0)) is True


def test_periode_posee_modifiee_et_retiree(client):
    h = enregistrer_et_connecter(client, "per1")
    r = client.post("/notifications", json={"libelle": "Bloc SQL", "heure": "05:00", "jours_actifs": "1,2,3,4,5",
                                             "valable_du": "2027-01-17", "valable_au": "2027-02-13"}, headers=h)
    assert r.status_code == 201, r.text
    assert (r.json()["valable_du"], r.json()["valable_au"]) == ("2027-01-17", "2027-02-13")
    nid = r.json()["id_notification"]
    r = client.patch(f"/notifications/{nid}", json={"valable_au": "2027-02-20"}, headers=h)
    assert r.json()["valable_au"] == "2027-02-20"
    r = client.patch(f"/notifications/{nid}", json={"valable_du": None, "valable_au": None}, headers=h)
    assert (r.json()["valable_du"], r.json()["valable_au"]) == (None, None)


def test_periode_a_l_envers_refusee(client):
    h = enregistrer_et_connecter(client, "per2")
    r = client.post("/notifications", json={"libelle": "X", "heure": "05:00", "jours_actifs": "1",
                                             "valable_du": "2027-02-13", "valable_au": "2027-01-17"}, headers=h)
    assert r.status_code == 422
    nid = client.post("/notifications", json={"libelle": "Y", "heure": "05:00", "jours_actifs": "1",
                                               "valable_du": "2027-01-17"}, headers=h).json()["id_notification"]
    assert client.patch(f"/notifications/{nid}", json={"valable_au": "2027-01-10"}, headers=h).status_code == 422


def test_migration_periode_idempotente(tmp_path):
    e = sa.create_engine(f"sqlite:///{tmp_path}/p.db")
    with e.begin() as c:
        c.execute(sa.text("CREATE TABLE notifications (id_notification INTEGER PRIMARY KEY, libelle VARCHAR(100))"))
        c.execute(sa.text("INSERT INTO notifications (libelle) VALUES ('ancien')"))
    ajouter_periode_sur_notifications(e)
    ajouter_periode_sur_notifications(e)
    colonnes = {c["name"] for c in sa.inspect(e).get_columns("notifications")}
    assert {"valable_du", "valable_au"} <= colonnes
    with e.begin() as c:
        assert c.execute(sa.text("SELECT valable_du, valable_au FROM notifications")).fetchone() == (None, None)
