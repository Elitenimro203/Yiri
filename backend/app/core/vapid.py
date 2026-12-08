import base64
import logging

from cryptography.hazmat.primitives import serialization
from py_vapid import Vapid

from app.core.config import get_settings
from app.core.database import SessionLocal

logger = logging.getLogger(__name__)
settings = get_settings()
_cache: tuple[str, str] | None = None


def _b64(octets: bytes) -> str:
    return base64.urlsafe_b64encode(octets).rstrip(b"=").decode()


def generer_cles() -> tuple[str, str]:
    """(publique, privée) au format attendu par le navigateur et pywebpush."""
    v = Vapid()
    v.generate_keys()
    privee = _b64(v.private_key.private_numbers().private_value.to_bytes(32, "big"))
    publique = _b64(v.public_key.public_bytes(serialization.Encoding.X962, serialization.PublicFormat.UncompressedPoint))
    return publique, privee


def cles_vapid() -> tuple[str | None, str | None]:
    """L'environnement d'abord ; sinon la base ; sinon on les crée et on les garde."""
    global _cache
    if settings.VAPID_PUBLIC_KEY and settings.VAPID_PRIVATE_KEY:
        return settings.VAPID_PUBLIC_KEY, settings.VAPID_PRIVATE_KEY
    if _cache:
        return _cache
    from app.models.cle_vapid import CleVapid
    db = SessionLocal()
    try:
        ligne = db.query(CleVapid).order_by(CleVapid.id_cle).first()
        if ligne is None:
            publique, privee = generer_cles()
            ligne = CleVapid(publique=publique, privee=privee)
            db.add(ligne)
            db.commit()
            logger.info("Clés VAPID créées et enregistrées en base")
        _cache = (ligne.publique, ligne.privee)
        return _cache
    except Exception:  # la base peut être indisponible un instant : pas de push, pas de plantage
        logger.exception("Clés VAPID indisponibles")
        return None, None
    finally:
        db.close()


def oublier_cache() -> None:
    global _cache
    _cache = None
