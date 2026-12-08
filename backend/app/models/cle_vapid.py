from sqlalchemy import Column, Integer, String

from app.core.database import Base


class CleVapid(Base):
    """
    Les clés VAPID qui signent les notifications push. Si elles ne sont pas
    fournies par l'environnement, le serveur les crée une fois et les garde
    ici : ainsi les alertes marchent sans configuration à la main, et la clé
    privée ne transite jamais ailleurs que dans la base.
    """
    __tablename__ = "cles_vapid"

    id_cle = Column(Integer, primary_key=True)
    publique = Column(String(200), nullable=False)
    privee = Column(String(200), nullable=False)
