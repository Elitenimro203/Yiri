from datetime import datetime, timedelta, time as time_cls

from app.models.notification import Notification


def dans_sa_periode(notif, jour) -> bool:
    """Le bloc vaut-il ce jour-là ? Sans période, toujours ; bornes incluses."""
    du = getattr(notif, "valable_du", None)
    au = getattr(notif, "valable_au", None)
    return (du is None or du <= jour) and (au is None or jour <= au)


def notification_doit_partir(notif: Notification, maintenant: datetime) -> bool:
    """
    Pure et testable sans DB ni réseau : est-ce que CE rappel doit se déclencher
    à CET instant précis ? Séparée de l'envoi (qui a des effets de bord et des
    dépendances externes) pour qu'on puisse tester la logique de timing seule,
    sans avoir à simuler un vrai navigateur abonné au push.
    """
    if not notif.actif:
        return False
    # Un bloc « silencieux » s'affiche dans Ta journée mais ne sonne pas.
    if getattr(notif, 'notifier', True) is False:
        return False

    jour_iso = maintenant.isoweekday()  # 1=lundi..7=dimanche, même convention que jours_actifs
    jours = {int(j.strip()) for j in notif.jours_actifs.split(',')}
    if jour_iso not in jours:
        return False
    if not dans_sa_periode(notif, maintenant.date()):
        return False

    # On compare heure+minute seulement — la comparaison exacte à la seconde
    # near serait irréaliste vu que le planificateur tourne à intervalle
    # (typiquement chaque minute), pas en continu.
    return maintenant.hour == notif.heure.hour and maintenant.minute == notif.heure.minute


# Si le serveur dormait (offre gratuite) et se réveille un peu tard, on envoie
# encore le rappel pendant cette fenêtre ; au-delà, il est trop tard pour aider.
FENETRE_RATTRAPAGE = timedelta(minutes=20)


def notification_due(notif, maintenant: datetime) -> bool:
    """
    À envoyer maintenant ? Le jour et l'heure sont arrivés (depuis moins de
    20 minutes) et il n'est pas encore parti aujourd'hui.
    """
    if not notif.actif or getattr(notif, "notifier", True) is False:
        return False
    if maintenant.isoweekday() not in {int(j.strip()) for j in notif.jours_actifs.split(",")}:
        return False
    if not dans_sa_periode(notif, maintenant.date()):
        return False
    if getattr(notif, "dernier_envoi", None) == maintenant.date():
        return False
    debut = maintenant.replace(hour=notif.heure.hour, minute=notif.heure.minute, second=0, microsecond=0)
    return debut <= maintenant < debut + FENETRE_RATTRAPAGE
