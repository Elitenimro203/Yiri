from sqlalchemy import Column, Integer, String, Time, Boolean, ForeignKey, Date
from sqlalchemy.orm import relationship

from app.core.database import Base


class Notification(Base):
    __tablename__ = "notifications"

    id_notification = Column(Integer, primary_key=True, index=True)
    id_utilisateur = Column(Integer, ForeignKey("utilisateurs.id_utilisateur"), nullable=False)
    id_axe = Column(Integer, ForeignKey("axes.id_axe"), nullable=True)  # RG-06 : nullable = rappel global
    libelle = Column(String(100), nullable=False)
    heure = Column(Time, nullable=False)
    jours_actifs = Column(String(20), nullable=False)  # ex: "1,2,3,4,5,6,7"
    actif = Column(Boolean, default=True, nullable=False)
    # « Ta journée » : un bloc peut apparaître dans la journée sans sonner.
    # Seuls les rappels « notifier » partent en notification push.
    notifier = Column(Boolean, default=True, nullable=False, server_default="1")
    # Fin du bloc, facultative. Sans elle, le bloc dure jusqu'au suivant ;
    # avec elle, l'écart jusqu'au bloc suivant devient du temps libre.
    heure_fin = Column(Time, nullable=True)
    # Dernier jour où ce rappel est parti : jamais deux fois le même jour, et
    # rattrapage possible si le serveur s'est réveillé un peu en retard.
    dernier_envoi = Column(Date, nullable=True)
    # Période facultative : un bloc qui ne vaut que pour une phase (ex. du 17
    # janvier au 14 février). Sans elle, il vaut toujours. Bornes incluses.
    valable_du = Column(Date, nullable=True)
    valable_au = Column(Date, nullable=True)
    # Musique du bloc, facultative : un lien (playlist Boomplay, YouTube…)
    # que le téléphone propose d'ouvrir d'un geste au début du bloc.
    musique = Column(String(500), nullable=True)
    # Sonne comme un réveil (volume Alarme, insiste jusqu'à l'arrêt), à
    # n'importe quelle heure : la sieste de 14 h comme le lever de 4 h 30.
    reveil = Column(Boolean, default=False, nullable=False, server_default="0")

    utilisateur = relationship("Utilisateur", back_populates="notifications")
    axe = relationship("Axe", back_populates="notifications")
