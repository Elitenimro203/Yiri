from datetime import datetime

from pydantic import BaseModel, Field, model_validator

from app.models.revisite import VerdictRevisite
from app.schemas.observation import ObservationOut


class RevisiteCreate(BaseModel):
    id_observation: int
    verdict: VerdictRevisite
    # Requis pour « change » : ce qui est vrai maintenant.
    nouveau_contenu: str | None = Field(default=None, min_length=1, max_length=2000)

    @model_validator(mode="after")
    def _contenu_si_change(self):
        if self.verdict == VerdictRevisite.change and not (self.nouveau_contenu or "").strip():
            raise ValueError("Dis ce qui a changé.")
        if self.verdict != VerdictRevisite.change and self.nouveau_contenu is not None:
            raise ValueError("nouveau_contenu n'a de sens que si quelque chose a changé.")
        return self


class RevisiteOut(BaseModel):
    id_revisite: int
    id_observation: int
    verdict: VerdictRevisite
    id_observation_nouvelle: int | None
    date_creation: datetime

    class Config:
        from_attributes = True


class ARevoir(BaseModel):
    """L'Observation à faire revenir aujourd'hui, avec ce qu'on sait déjà d'elle."""
    observation: ObservationOut
    nom_construction: str | None
    # Date du premier « Toujours vrai » s'il y en a eu — pour « Tient depuis… ».
    confirmee_depuis: datetime | None
