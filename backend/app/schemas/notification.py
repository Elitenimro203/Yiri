import re
from datetime import date, time

from pydantic import BaseModel, Field, field_validator, model_validator


_LIEN = re.compile(r"https?://\S+")


def _valider_musique(v: str | None) -> str | None:
    # Un lien web uniquement : le téléphone l'ouvre tel quel. Le partage de
    # Boomplay colle du texte autour du lien (« Écoute … sur Boomplay
    # https://… ») : on garde seulement le lien.
    if v is None:
        return v
    v = v.strip()
    if not v:
        return None
    trouve = _LIEN.search(v)
    if not trouve:
        raise ValueError("La musique doit être un lien qui commence par https://")
    lien = trouve.group(0).rstrip(".,;)»\"'")
    if len(lien) > 500:
        raise ValueError("Le lien de la musique est trop long (500 caractères au plus)")
    return lien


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
    musique: str | None = Field(default=None, max_length=1000)
    reveil: bool = False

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
    musique: str | None = Field(default=None, max_length=1000)
    reveil: bool | None = None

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
    reveil: bool = False

    class Config:
        from_attributes = True
