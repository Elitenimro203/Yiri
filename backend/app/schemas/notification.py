from datetime import date, time

from pydantic import BaseModel, Field, field_validator, model_validator


def _valider_musique(v: str | None) -> str | None:
    # Un lien web uniquement : le téléphone l'ouvre tel quel.
    if v is None:
        return v
    v = v.strip()
    if not v:
        return None
    if not (v.startswith("https://") or v.startswith("http://")):
        raise ValueError("La musique doit être un lien qui commence par https://")
    return v


def _valider_jours(v: str | None) -> str | None:
    # Validation métier au niveau du schéma : refuse "8" ou "lundi" avant même
    # d'atteindre la logique métier. Échoue vite, échoue clairement (422 explicite).
    if v is None:
        return v
    for j in v.split(","):
        if not j.strip().isdigit() or not (1 <= int(j.strip()) <= 7):
            raise ValueError(f"Jour invalide: '{j}' — attendu un entier entre 1 et 7")
    return v


class NotificationCreate(BaseModel):
    libelle: str = Field(min_length=1, max_length=100)
    heure: time
    heure_fin: time | None = None
    jours_actifs: str  # ex: "1,2,3,4,5,6,7"
    id_axe: int | None = None
    notifier: bool = True
    valable_du: date | None = None
    valable_au: date | None = None
    musique: str | None = Field(default=None, max_length=500)

    @field_validator("jours_actifs")
    @classmethod
    def valider_jours(cls, v):
        return _valider_jours(v)

    @field_validator("musique")
    @classmethod
    def valider_musique(cls, v):
        return _valider_musique(v)

    @model_validator(mode="after")
    def _periode_coherente(self):
        if self.valable_du and self.valable_au and self.valable_au < self.valable_du:
            raise ValueError("valable_au ne peut pas précéder valable_du")
        return self


class NotificationUpdate(BaseModel):
    libelle: str | None = Field(default=None, min_length=1, max_length=100)
    heure: time | None = None
    heure_fin: time | None = None
    jours_actifs: str | None = None
    id_axe: int | None = None
    actif: bool | None = None
    notifier: bool | None = None
    valable_du: date | None = None
    valable_au: date | None = None
    musique: str | None = Field(default=None, max_length=500)

    @field_validator("jours_actifs")
    @classmethod
    def valider_jours(cls, v):
        return _valider_jours(v)

    @field_validator("musique")
    @classmethod
    def valider_musique(cls, v):
        return _valider_musique(v)


class NotificationOut(BaseModel):
    id_notification: int
    libelle: str
    heure: time
    heure_fin: time | None = None
    jours_actifs: str
    actif: bool
    notifier: bool
    id_axe: int | None
    valable_du: date | None = None
    valable_au: date | None = None
    musique: str | None = None

    class Config:
        from_attributes = True
