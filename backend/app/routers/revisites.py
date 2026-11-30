from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, Response, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_user
from app.models.observation import Observation
from app.models.revisite import Revisite, VerdictRevisite
from app.models.utilisateur import Utilisateur
from app.routers.observations import _get_observation_ou_404
from app.schemas.revisite import ARevoir, RevisiteCreate, RevisiteOut

router = APIRouter(prefix="/revisites", tags=["revisites"])

# Règles « Ça te revient » — une seule Observation par jour, jamais insistant.
AGE_MINIMUM = timedelta(days=21)          # une observation récente ne « revient » pas
DELAI_APRES_TIENT = timedelta(days=42)    # confirmée : on la laisse tranquille six semaines
DELAI_APRES_INCERTAIN = timedelta(days=21)


def _naif(d: datetime) -> datetime:
    """Les dates stockées sont en UTC ; SQLite les rend sans fuseau."""
    return d.replace(tzinfo=None) if d.tzinfo else d


def choisir_observation(observations: list[Observation], revisites: list[Revisite], maintenant: datetime) -> Observation | None:
    """
    Pure, testable : l'Observation à faire revenir, ou None.
    - rien si une relecture a déjà eu lieu aujourd'hui (une par jour) ;
    - jamais une Observation remplacée (« change ») ni une Observation
      écrite pour dire ce qui a changé il y a moins de 21 jours (même règle d'âge) ;
    - délai après la dernière relecture : 42 j si « tient », 21 j si « incertain » ;
    - parmi les éligibles, celle qu'on n'a pas relue depuis le plus longtemps.
    """
    now = _naif(maintenant)
    if any(_naif(r.date_creation).date() == now.date() for r in revisites):
        return None
    remplacees = {r.id_observation for r in revisites if r.verdict == VerdictRevisite.change}
    derniere: dict[int, Revisite] = {}
    for r in revisites:
        if r.id_observation not in derniere or _naif(r.date_creation) > _naif(derniere[r.id_observation].date_creation):
            derniere[r.id_observation] = r

    eligibles: list[tuple[datetime, Observation]] = []
    for o in observations:
        if o.id_observation in remplacees or now - _naif(o.date_creation) < AGE_MINIMUM:
            continue
        r = derniere.get(o.id_observation)
        if r is not None:
            delai = DELAI_APRES_TIENT if r.verdict == VerdictRevisite.tient else DELAI_APRES_INCERTAIN
            if now - _naif(r.date_creation) < delai:
                continue
        repere = _naif(r.date_creation) if r is not None else _naif(o.date_creation)
        eligibles.append((repere, o))
    if not eligibles:
        return None
    return min(eligibles, key=lambda x: (x[0], x[1].id_observation))[1]


def _revisites_utilisateur(current_user: Utilisateur, db: Session):
    return db.query(Revisite).filter(Revisite.id_utilisateur == current_user.id_utilisateur)


@router.get("/a-revoir", response_model=ARevoir | None)
def a_revoir(
    current_user: Utilisateur = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    observations = db.query(Observation).filter(Observation.id_utilisateur == current_user.id_utilisateur).all()
    revisites = _revisites_utilisateur(current_user, db).all()
    o = choisir_observation(observations, revisites, datetime.now(timezone.utc))
    if o is None:
        return None
    confirmations = sorted(_naif(r.date_creation) for r in revisites if r.id_observation == o.id_observation and r.verdict == VerdictRevisite.tient)
    return ARevoir(observation=o, nom_construction=o.axe.nom if o.axe is not None else None, confirmee_depuis=confirmations[0] if confirmations else None)


@router.post("", response_model=RevisiteOut, status_code=status.HTTP_201_CREATED)
def creer_revisite(
    payload: RevisiteCreate,
    current_user: Utilisateur = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    ancienne = _get_observation_ou_404(payload.id_observation, current_user, db)  # anti-IDOR
    id_nouvelle = None
    if payload.verdict == VerdictRevisite.change:
        # La nouvelle phrase est une Observation à part entière, sur la même Construction.
        nouvelle = Observation(id_utilisateur=current_user.id_utilisateur, id_axe=ancienne.id_axe, contenu=payload.nouveau_contenu.strip())
        db.add(nouvelle)
        db.flush()
        id_nouvelle = nouvelle.id_observation
    r = Revisite(id_utilisateur=current_user.id_utilisateur, id_observation=ancienne.id_observation, verdict=payload.verdict, id_observation_nouvelle=id_nouvelle)
    db.add(r)
    db.commit()
    db.refresh(r)
    return r


@router.get("", response_model=list[RevisiteOut])
def lister_revisites(
    current_user: Utilisateur = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return _revisites_utilisateur(current_user, db).order_by(Revisite.date_creation.desc()).all()
