from pydantic import BaseModel, Field, field_validator

# Couleurs d'humeur proposées pour une ambiance (l'appli les dessine).
TEINTES = {"ambre", "braise", "nuit", "violet", "lagune", "sable"}


def _lien_web(v: str) -> str:
    v = v.strip()
    if v and not (v.startswith("https://") or v.startswith("http://")):
        raise ValueError("Le lien doit commencer par https://")
    return v


class Son(BaseModel):
    """Un lien rangé dans une ambiance : une playlist, un album ou un morceau."""

    lien: str = Field(min_length=1, max_length=500)
    titre: str = Field(default="", max_length=80)

    @field_validator("lien")
    @classmethod
    def lien_web(cls, v: str) -> str:
        v = _lien_web(v)
        if not v:
            raise ValueError("Le lien doit commencer par https://")
        return v


class Ambiance(BaseModel):
    nom: str = Field(min_length=1, max_length=60)
    # Premier son, gardé pour les versions de l'appli qui ne lisent qu'un lien.
    lien: str = Field(default="", max_length=500)
    detail: str = Field(default="", max_length=200)
    sons: list[Son] = Field(default_factory=list, max_length=20)
    teinte: str = Field(default="", max_length=20)

    @field_validator("lien")
    @classmethod
    def lien_web(cls, v: str) -> str:
        return _lien_web(v)

    @field_validator("teinte")
    @classmethod
    def teinte_connue(cls, v: str) -> str:
        v = v.strip()
        return v if v in TEINTES else ""


class Ambiances(BaseModel):
    ambiances: list[Ambiance] = Field(default_factory=list, max_length=12)
