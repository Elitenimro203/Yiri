"""Le script de Saison « Candidatures & Data » passe par l'API réelle sans erreur."""
import sys
from pathlib import Path

import pytest

from conftest import enregistrer_et_connecter

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from seed_saison_candidatures import CONSTRUCTIONS, ErreurInstallation, installer  # noqa: E402


def _requete(client, headers):
    def requete(method, path, body):
        r = client.request(method, path, json=body, headers=headers)
        return r.status_code, (r.json() if r.content else None)
    return requete


def test_installe_saison_constructions_engagements_rappels(client):
    h = enregistrer_et_connecter(client, "seedsaison1")
    resume = installer(_requete(client, h), log=lambda *_: None)

    assert client.get("/seasons/active", headers=h).json()["nom"] == "Candidatures & Data"
    assert len(client.get("/constructions", headers=h).json()) == 3
    attendu_rappels = sum(len(c["rappels"]) for c in CONSTRUCTIONS.values())
    assert len(client.get("/notifications", headers=h).json()) == attendu_rappels == resume["rappels"]
    cid = resume["constructions"]["cmu"]
    assert len(client.get(f"/axes/{cid}/engagements", headers=h).json()) == len(CONSTRUCTIONS["cmu"]["engagements"])


def test_refuse_si_saison_deja_active_sauf_option(client):
    h = enregistrer_et_connecter(client, "seedsaison2")
    client.post("/seasons", json={"nom": "Ancienne", "date_debut": "2026-09-01"}, headers=h)

    with pytest.raises(ErreurInstallation):
        installer(_requete(client, h), log=lambda *_: None)
    assert len(client.get("/constructions", headers=h).json()) == 0  # rien créé

    installer(_requete(client, h), terminer_saison_active=True, log=lambda *_: None)
    assert client.get("/seasons/active", headers=h).json()["nom"] == "Candidatures & Data"
