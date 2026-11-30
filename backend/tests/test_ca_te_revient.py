"""
« Ça te revient » : une ancienne Observation est relue (toujours vrai, ça a
changé, pas encore). Table neuve `revisites` ; l'Observation n'est jamais
modifiée.
"""
from datetime import datetime, timedelta, timezone

from conftest import enregistrer_et_connecter
from app.core.database import SessionLocal
from app.models.observation import Observation
from app.models.revisite import Revisite, VerdictRevisite
from app.routers.revisites import choisir_observation


def _vieillir(id_observation: int, jours: int):
    db = SessionLocal()
    o = db.get(Observation, id_observation)
    o.date_creation = datetime.now(timezone.utc).replace(tzinfo=None) - timedelta(days=jours)
    db.commit()
    db.close()


def _obs(client, h, contenu, jours=0, id_axe=None):
    r = client.post("/observations", json={"contenu": contenu, "id_axe": id_axe}, headers=h)
    assert r.status_code == 201, r.text
    oid = r.json()["id_observation"]
    if jours:
        _vieillir(oid, jours)
    return oid


def test_rien_a_revoir_si_tout_est_recent(client):
    h = enregistrer_et_connecter(client, "rev1")
    _obs(client, h, "Récente", jours=5)
    r = client.get("/revisites/a-revoir", headers=h)
    assert r.status_code == 200 and r.json() is None


def test_la_plus_ancienne_revient_avec_sa_construction(client):
    h = enregistrer_et_connecter(client, "rev2")
    cid = client.post("/constructions", json={"nom": "Anglais oral"}, headers=h).json()["id_construction"]
    _obs(client, h, "Moyenne", jours=30)
    vieille = _obs(client, h, "Je parle mieux quand le sujet m'intéresse", jours=90, id_axe=cid)
    r = client.get("/revisites/a-revoir", headers=h).json()
    assert r["observation"]["id_observation"] == vieille
    assert r["nom_construction"] == "Anglais oral"
    assert r["confirmee_depuis"] is None


def test_toujours_vrai_puis_une_seule_par_jour(client):
    h = enregistrer_et_connecter(client, "rev3")
    a = _obs(client, h, "A", jours=90)
    _obs(client, h, "B", jours=60)
    r = client.post("/revisites", json={"id_observation": a, "verdict": "tient"}, headers=h)
    assert r.status_code == 201, r.text
    # L'Observation elle-même n'a pas bougé.
    assert client.get(f"/observations/{a}", headers=h).json()["contenu"] == "A"
    # Une relecture par jour : plus rien aujourd'hui, même si B est éligible.
    assert client.get("/revisites/a-revoir", headers=h).json() is None


def test_ca_a_change_cree_une_observation_liee_et_retire_l_ancienne(client):
    h = enregistrer_et_connecter(client, "rev4")
    cid = client.post("/constructions", json={"nom": "Yiri"}, headers=h).json()["id_construction"]
    a = _obs(client, h, "Je code mieux le soir", jours=40, id_axe=cid)
    r = client.post("/revisites", json={"id_observation": a, "verdict": "change", "nouveau_contenu": "Maintenant, le matin"}, headers=h)
    assert r.status_code == 201, r.text
    nouvelle = r.json()["id_observation_nouvelle"]
    o = client.get(f"/observations/{nouvelle}", headers=h).json()
    assert o["contenu"] == "Maintenant, le matin" and o["id_axe"] == cid
    # Trajectoire : la relecture apparaît, l'ancienne et la nouvelle aussi.
    items = client.get("/trajectory", headers=h).json()["items"]
    assert any(e["type"] == "revisit" and e["title"] == "A changé" and e["content"] == "Je code mieux le soir" for e in items)


def test_change_exige_un_contenu(client):
    h = enregistrer_et_connecter(client, "rev5")
    a = _obs(client, h, "X", jours=40)
    assert client.post("/revisites", json={"id_observation": a, "verdict": "change"}, headers=h).status_code == 422
    assert client.post("/revisites", json={"id_observation": a, "verdict": "tient", "nouveau_contenu": "y"}, headers=h).status_code == 422


def test_pas_de_relecture_sur_l_observation_d_autrui(client):
    h1 = enregistrer_et_connecter(client, "rev6a")
    h2 = enregistrer_et_connecter(client, "rev6b")
    a = _obs(client, h1, "Privée", jours=40)
    assert client.post("/revisites", json={"id_observation": a, "verdict": "tient"}, headers=h2).status_code == 404
    assert client.get("/revisites", headers=h2).json() == []
    assert client.get("/revisites/a-revoir", headers=h2).json() is None


def _o(i, jours, now):
    return Observation(id_observation=i, id_utilisateur=1, contenu=str(i), date_creation=now - timedelta(days=jours))


def _r(i, verdict, jours, now):
    return Revisite(id_revisite=100 + i, id_utilisateur=1, id_observation=i, verdict=verdict, date_creation=now - timedelta(days=jours))


def test_delais_entre_deux_relectures():
    now = datetime(2026, 11, 30, 9)
    obs = [_o(1, 120, now)]
    assert choisir_observation(obs, [_r(1, VerdictRevisite.tient, 30, now)], now) is None      # < 42 j
    assert choisir_observation(obs, [_r(1, VerdictRevisite.tient, 45, now)], now).id_observation == 1
    assert choisir_observation(obs, [_r(1, VerdictRevisite.incertain, 10, now)], now) is None  # < 21 j
    assert choisir_observation(obs, [_r(1, VerdictRevisite.incertain, 22, now)], now).id_observation == 1
    assert choisir_observation(obs, [_r(1, VerdictRevisite.change, 200, now)], now) is None    # remplacée, pour toujours


def test_on_prefere_celle_qu_on_n_a_pas_relue_depuis_longtemps():
    now = datetime(2026, 11, 30, 9)
    obs = [_o(1, 200, now), _o(2, 60, now)]
    # 1 relue il y a 50 j (repère : -50 j) ; 2 jamais relue (repère : sa création, -60 j) → 2.
    assert choisir_observation(obs, [_r(1, VerdictRevisite.tient, 50, now)], now).id_observation == 2
