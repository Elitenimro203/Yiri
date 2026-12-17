from pydantic import BaseModel, Field, field_validator


class Ambiance(BaseModel):
    nom: str = Field(min_length=1, max_length=60)
    lien: str = Field(default="", max_length=500)
    detail: str = Field(default="", max_length=200)

    @field_validator("lien")
    @classmethod
    def lien_web(cls, v: str) -> str:
        v = v.strip()
        if v and not (v.startswith("https://") or v.startswith("http://")):
            raise ValueError("Le lien doit commencer par https://")
        return v


class Ambiances(BaseModel):
    ambiances: list[Ambiance] = Field(default_factory=list, max_length=12)
