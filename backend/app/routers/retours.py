from datetime import datetime

from fastapi import APIRouter, Depends, status
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_user
from app.models.retour_rituel import ReponseAide, RetourRituel, Rituel
from app.models.utilisateur import Utilisateur

router = APIRouter(prefix="/retours", tags=["retours"])


class RetourCreate(BaseModel):
    rituel: Rituel
    reponse: ReponseAide


class RetourOut(BaseModel):
    id_retour: int
    rituel: Rituel
    reponse: ReponseAide
    date_creation: datetime

    class Config:
        from_attributes = True


@router.post("", response_model=RetourOut, status_code=status.HTTP_201_CREATED)
def creer_retour(payload: RetourCreate, current_user: Utilisateur = Depends(get_current_user), db: Session = Depends(get_db)):
    r = RetourRituel(id_utilisateur=current_user.id_utilisateur, rituel=payload.rituel, reponse=payload.reponse)
    db.add(r)
    db.commit()
    db.refresh(r)
    return r


@router.get("", response_model=list[RetourOut])
def lister_retours(current_user: Utilisateur = Depends(get_current_user), db: Session = Depends(get_db)):
    return db.query(RetourRituel).filter(RetourRituel.id_utilisateur == current_user.id_utilisateur).order_by(RetourRituel.date_creation.desc()).all()
