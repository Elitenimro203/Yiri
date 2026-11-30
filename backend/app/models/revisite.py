import enum
from datetime import datetime, timezone

from sqlalchemy import Column, DateTime, Enum, ForeignKey, Integer

from app.core.database import Base


class VerdictRevisite(str, enum.Enum):
    tient = "tient"          # « Toujours vrai »
    change = "change"        # « Ça a changé » — la nouvelle phrase est une Observation liée
    incertain = "incertain"  # « Je ne sais pas encore »


class Revisite(Base):
    """
    « Ça te revient » : le moment où une ancienne Observation est relue.
    Table à part, jamais une modification de l'Observation : ce qu'on a
    remarqué reste tel quel ; relire est un autre moment, avec sa propre
    date (comme une Réflexion est distincte d'une Observation). Chaque
    relecture est conservée — elle peut apparaître dans la Trajectoire.

    Création par create_all() au démarrage (table neuve) : aucune migration
    de table existante.
    """
    __tablename__ = "revisites"

    id_revisite = Column(Integer, primary_key=True, index=True)
    id_utilisateur = Column(Integer, ForeignKey("utilisateurs.id_utilisateur"), nullable=False, index=True)
    id_observation = Column(Integer, ForeignKey("observations.id_observation"), nullable=False, index=True)
    verdict = Column(Enum(VerdictRevisite), nullable=False)
    # Seulement pour « change » : l'Observation qui dit ce qui a changé.
    id_observation_nouvelle = Column(Integer, ForeignKey("observations.id_observation"), nullable=True)
    date_creation = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)
