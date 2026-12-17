"""
Ambiances musicales : la liste de l'utilisateur (gospel, calme piano et kora,
manga…), chacune vers une playlist. Yiri ne joue rien lui-même : il ouvre la
playlist choisie dans l'appli qui la prend (Boomplay, YouTube…).
"""
import json

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_user
from app.models.utilisateur import Utilisateur
from app.schemas.ambiance import Ambiances

router = APIRouter(prefix="/ambiances", tags=["ambiances"])

# Proposées tant que la personne n'a rien enregistré : des noms, sans lien.
PAR_DEFAUT = [
    {"nom": "Gospel et paroles", "lien": "", "detail": "« Ma nature », « Enfant du pays »… quand les paroles ne gênent pas"},
    {"nom": "Rap", "lien": "", "detail": "Pour l'énergie"},
    {"nom": "Mélodies calmes", "lien": "", "detail": "Gibran Alcocer, Einaudi « Experience », Greensleeves, Tido Kang"},
    {"nom": "Openings et endings d'anime", "lien": "", "detail": "Pour entrer dans le flow"},
]


def _lire(u: Utilisateur) -> list[dict]:
    if not u.ambiances:
        return PAR_DEFAUT
    try:
        donnees = json.loads(u.ambiances)
        return donnees if isinstance(donnees, list) else PAR_DEFAUT
    except ValueError:
        return PAR_DEFAUT


@router.get("", response_model=Ambiances)
def lire_ambiances(current_user: Utilisateur = Depends(get_current_user)):
    return {"ambiances": _lire(current_user)}


@router.put("", response_model=Ambiances)
def enregistrer_ambiances(
    payload: Ambiances,
    current_user: Utilisateur = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    for a in payload.ambiances:
        if a.sons and not a.lien:
            a.lien = a.sons[0].lien
    current_user.ambiances = json.dumps([a.model_dump() for a in payload.ambiances], ensure_ascii=False)
    db.add(current_user)
    db.commit()
    return payload
