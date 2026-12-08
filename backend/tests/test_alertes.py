"""Alertes : clés VAPID créées d'office, rattrapage après réveil, jamais deux fois le même jour."""
from datetime import date, datetime, time
from types import SimpleNamespace

from conftest import enregistrer_et_connecter
from app.core.notifications_timing import notification_due
from app.core import vapid


def test_la_cle_publique_existe_meme_sans_configuration(client):
    vapid.oublier_cache()
    r = client.get("/push/vapid-public-key")
    assert r.status_code == 200
    cle = r.json()["vapid_public_key"]
    assert cle and len(cle) == 87
    assert client.get("/push/vapid-public-key").json()["vapid_public_key"] == cle  # stable


def _n(**k):
    base = dict(actif=True, notifier=True, jours_actifs="1,2,3,4,5,6,7", heure=time(4, 30), dernier_envoi=None)
    base.update(k)
    return SimpleNamespace(**base)


def test_rattrapage_dans_les_20_minutes_puis_trop_tard():
    mardi = lambda h, m: datetime(2026, 12, 8, h, m)
    assert notification_due(_n(), mardi(4, 30)) is True
    assert notification_due(_n(), mardi(4, 49)) is True   # serveur réveillé en retard
    assert notification_due(_n(), mardi(4, 51)) is False  # trop tard pour aider
    assert notification_due(_n(), mardi(4, 29)) is False


def test_jamais_deux_fois_le_meme_jour_ni_si_silencieux():
    mardi = datetime(2026, 12, 8, 4, 31)
    assert notification_due(_n(dernier_envoi=date(2026, 12, 8)), mardi) is False
    assert notification_due(_n(dernier_envoi=date(2026, 12, 7)), mardi) is True
    assert notification_due(_n(notifier=False), mardi) is False
    assert notification_due(_n(jours_actifs="1"), mardi) is False


def test_reveil_envoie_une_seule_fois(client):
    from app.core.scheduler import verifier_et_envoyer_rappels
    h = enregistrer_et_connecter(client, "al1")
    client.post("/notifications", json={"libelle": "Réveil", "heure": "04:30", "jours_actifs": "2"}, headers=h)
    assert verifier_et_envoyer_rappels(datetime(2026, 12, 8, 4, 35)) >= 1
    assert verifier_et_envoyer_rappels(datetime(2026, 12, 8, 4, 36)) == 0
    assert client.get("/reveil").status_code == 200
