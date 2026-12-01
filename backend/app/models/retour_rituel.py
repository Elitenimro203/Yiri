import enum
from datetime import datetime, timezone

from sqlalchemy import Column, DateTime, Enum, ForeignKey, Integer

from app.core.database import Base


class Rituel(str, enum.Enum):
    veillee = "veillee"   # la veillée du dimanche
    revient = "revient"   # « Ça te revient »


class ReponseAide(str, enum.Enum):
    non = "non"
    un_peu = "un_peu"
    oui = "oui"


class RetourRituel(Base):
    """
    « Ça t'a aidé ? » après un rituel. Réponse facultative, d'un geste. Sert
    à savoir quels rituels aident vraiment (phase de test), jamais affichée
    comme une note. Table neuve, créée par create_all().
    """
    __tablename__ = "retours_rituel"

    id_retour = Column(Integer, primary_key=True, index=True)
    id_utilisateur = Column(Integer, ForeignKey("utilisateurs.id_utilisateur"), nullable=False, index=True)
    rituel = Column(Enum(Rituel), nullable=False)
    reponse = Column(Enum(ReponseAide), nullable=False)
    date_creation = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)
