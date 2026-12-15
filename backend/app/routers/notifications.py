from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_user
from app.models.notification import Notification
from app.models.utilisateur import Utilisateur
from app.routers.axes import _get_axe_ou_404
from app.schemas.notification import NotificationCreate, NotificationUpdate, NotificationOut

router = APIRouter(prefix="/notifications", tags=["notifications"])


def _get_notification_ou_404(notif_id: int, current_user: Utilisateur, db: Session) -> Notification:
    notif = (
        db.query(Notification)
        .filter(Notification.id_notification == notif_id, Notification.id_utilisateur == current_user.id_utilisateur)
        .first()
    )
    if notif is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Notification introuvable")
    return notif


@router.get("", response_model=list[NotificationOut])
def lister_notifications(
    current_user: Utilisateur = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return db.query(Notification).filter(Notification.id_utilisateur == current_user.id_utilisateur).all()


@router.post("", response_model=NotificationOut, status_code=status.HTTP_201_CREATED)
def creer_notification(
    payload: NotificationCreate,
    current_user: Utilisateur = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if payload.id_axe is not None:
        # Anti-IDOR : réutilise le même contrôle de propriété que partout
        # ailleurs (_get_axe_ou_404, routers/axes.py) plutôt qu'une jointure
        # inline dupliquée. L'ancienne jointure directe vers Programme
        # excluait silencieusement toute Construction sans Saison (bug de
        # même nature que celui corrigé en Mission 5 sur _get_axe_ou_404) —
        # corrigé ici en réutilisant l'unique implémentation correcte.
        _get_axe_ou_404(payload.id_axe, current_user, db)

    notif = Notification(id_utilisateur=current_user.id_utilisateur, **payload.model_dump())
    db.add(notif)
    db.commit()
    db.refresh(notif)
    return notif


@router.patch("/{notif_id}", response_model=NotificationOut)
def modifier_notification(
    notif_id: int,
    payload: NotificationUpdate,
    current_user: Utilisateur = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    notif = _get_notification_ou_404(notif_id, current_user, db)
    champs = payload.model_dump(exclude_unset=True)
    if champs.get("id_axe") is not None:
        _get_axe_ou_404(champs["id_axe"], current_user, db)
    du = champs.get("valable_du", notif.valable_du)
    au = champs.get("valable_au", notif.valable_au)
    if du is not None and au is not None and au < du:
        raise HTTPException(status_code=422, detail="La fin de la période doit venir après son début.")
    for champ, valeur in champs.items():
        setattr(notif, champ, valeur)
    db.commit()
    db.refresh(notif)
    return notif


@router.delete("/{notif_id}", status_code=status.HTTP_204_NO_CONTENT)
def supprimer_notification(
    notif_id: int,
    current_user: Utilisateur = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    notif = _get_notification_ou_404(notif_id, current_user, db)
    db.delete(notif)
    db.commit()
