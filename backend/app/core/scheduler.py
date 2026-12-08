import logging
import threading
from datetime import datetime
from zoneinfo import ZoneInfo

from apscheduler.schedulers.background import BackgroundScheduler

from app.core.database import SessionLocal
from app.core.config import get_settings
from app.core.notifications_timing import notification_due
from app.core.push_service import envoyer_push
from app.models.notification import Notification
from app.models.push_subscription import PushSubscription

logger = logging.getLogger(__name__)


def _libelle_notification(notif: Notification) -> tuple[str, str]:
    """(titre, corps) du message envoyé — dépend de si le rappel est lié à un axe ou global."""
    if notif.axe is not None:
        return ("Yiri", f"{notif.libelle} — {notif.axe.nom}")
    return ("Yiri", notif.libelle)


_verrou = threading.Lock()


def verifier_et_envoyer_rappels(maintenant: datetime | None = None) -> int:
    """
    Appelée chaque minute par le planificateur, et par /reveil. Envoie les
    rappels dus (avec rattrapage), une seule fois par jour chacun. Heure de
    référence : le fuseau des rappels (Abidjan par défaut), jamais celle du
    serveur. Renvoie le nombre de rappels partis.
    """
    if maintenant is None:
        maintenant = datetime.now(ZoneInfo(get_settings().FUSEAU_RAPPELS)).replace(tzinfo=None)
    if not _verrou.acquire(blocking=False):
        return 0  # une vérification est déjà en cours
    db = SessionLocal()
    envoyes = 0
    try:
        notifs = db.query(Notification).filter(Notification.actif.is_(True)).all()
        for notif in notifs:
            if not notification_due(notif, maintenant):
                continue
            notif.dernier_envoi = maintenant.date()
            db.commit()  # noté AVANT l'envoi : jamais de doublon, même si l'envoi échoue
            titre, corps = _libelle_notification(notif)
            subs = db.query(PushSubscription).filter(PushSubscription.id_utilisateur == notif.id_utilisateur).all()
            for sub in subs:
                envoyer_push(db, sub, titre, corps)
            envoyes += 1
    finally:
        db.close()
        _verrou.release()
    return envoyes


_scheduler: BackgroundScheduler | None = None


def demarrer_scheduler():
    global _scheduler
    if _scheduler is not None:
        return
    _scheduler = BackgroundScheduler()
    _scheduler.add_job(verifier_et_envoyer_rappels, "interval", minutes=1, id="rappels")
    _scheduler.start()
    logger.info("Planificateur de rappels démarré (vérification chaque minute)")


def arreter_scheduler():
    global _scheduler
    if _scheduler is not None:
        _scheduler.shutdown(wait=False)
        _scheduler = None
