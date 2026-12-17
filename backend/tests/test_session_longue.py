"""
Session longue de l'appli : un jeton vaut 30 jours, et /auth/renouveler en
donne un neuf tant que l'ancien est valide. Sans ça, les notes du soir
partaient en 401 au bout d'une heure (16 déc. 2026).
"""
import uuid
from datetime import datetime, timezone

from jose import jwt

from app.core.config import get_settings


def _inscrit(client):
    email = f"session-{uuid.uuid4().hex[:8]}@exemple.ci"
    client.post("/auth/register", json={"email": email, "mot_de_passe": "motdepasse1", "nom": "Test"})
    r = client.post("/auth/login", data={"username": email, "password": "motdepasse1"})
    assert r.status_code == 200, r.text
    return r.json()["access_token"]


def _jours_restants(jeton):
    s = get_settings()
    exp = jwt.decode(jeton, s.SECRET_KEY, algorithms=[s.ALGORITHM])["exp"]
    return (exp - datetime.now(timezone.utc).timestamp()) / 86400


def test_jeton_vaut_trente_jours(client):
    assert 29.9 < _jours_restants(_inscrit(client)) <= 30


def test_renouveler_donne_un_jeton_valide(client):
    jeton = _inscrit(client)
    r = client.post("/auth/renouveler", headers={"Authorization": f"Bearer {jeton}"})
    assert r.status_code == 200, r.text
    neuf = r.json()["access_token"]
    assert client.get("/auth/me", headers={"Authorization": f"Bearer {neuf}"}).status_code == 200


def test_renouveler_sans_jeton_refuse(client):
    assert client.post("/auth/renouveler").status_code == 401
