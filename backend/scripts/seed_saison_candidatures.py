"""
Installe la Saison « Candidatures & Data » (1er déc 2026 → 15 janv 2027) :
une Saison, 3 Constructions, leurs Engagements et les rappels qui forment
le programme fixe de la journée.

Pourquoi un script plutôt qu'une nouvelle fonctionnalité : tout ce dont le
programme a besoin existe déjà dans l'API moderne (Saison, Construction,
Engagement, rappels à heure fixe par jour de la semaine). Le programme du
jour vit dans les rappels : chaque bloc horaire envoie une notification
précise (« 08:30 · Parcours Data : révision 10 min puis palier »).

Trois Constructions seulement, exprès : la page Aujourd'hui en met 3 en
avant, et une saison focalisée tient mieux qu'un programme à 10 axes.

Usage :
    python scripts/seed_saison_candidatures.py --base-url https://<api>
        → demande email + mot de passe (compte créé avec mot de passe)
    python scripts/seed_saison_candidatures.py --base-url https://<api> --token <jeton>
        → pour un compte Google : copier le jeton depuis le navigateur
          (DevTools → Application → Local Storage → clé « yiri_token »)
    --dry-run  affiche ce qui serait créé, sans rien envoyer.

S'il existe déjà une Saison active, le script s'arrête (l'API n'en autorise
qu'une). Termine-la dans l'app, ou relance avec --terminer-saison-active.
"""
import argparse
import getpass
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from seed import appel  # noqa: E402  (même helper urllib, aucune dépendance)

SEMAINE = "1,2,3,4,5,6"
TOUS = "1,2,3,4,5,6,7"

SAISON = {
    "nom": "Candidatures & Data",
    "intention": (
        "Déposer ma candidature CMU-Africa avant le 15 décembre (date anticipée, "
        "test Duolingo pris en charge), avancer le Parcours Data chaque semaine "
        "et décrocher un stage data/backend. Un programme fixe, le même chaque "
        "semaine, pour ne plus décider quoi faire le matin."
    ),
    "date_debut": "2026-12-01",
    "date_fin": "2027-01-15",
}

# clé interne -> construction, engagements, rappels (heure, jours ISO 1=lundi, libellé)
CONSTRUCTIONS = {
    "cmu": {
        "nom": "Candidature CMU-Africa",
        "intention": "Dossier complet déposé avant le 15 décembre 2026 (au plus tard le 15 janvier 2027).",
        "engagements": [
            ("recurrent", "Lun-Ven 15h00-16h30 : la tâche CMU du jour (voir programme).", "2026-12-01", "2026-12-15"),
            ("recurrent", "Lun-Sam 5h00-5h45 : anglais (préparation Duolingo English Test, puis oral).", "2026-12-01", None),
            ("recurrent", "Mar et Jeu 18h00-18h30 : réponse orale de 3 min filmée (format essai vidéo CMU).", "2026-12-01", None),
            ("ponctuel", "Passer le Duolingo English Test (objectif 120+).", "2026-12-08", "2026-12-08"),
            ("ponctuel", "Écrire les 3 essais (300 mots max chacun).", "2026-12-01", "2026-12-10"),
            ("ponctuel", "Obtenir l'accord de 3 recommandeurs et leurs coordonnées.", "2026-12-01", "2026-12-05"),
            ("ponctuel", "CV 2 pages en PDF, relevés de notes et barème scannés.", "2026-12-01", "2026-12-06"),
            ("ponctuel", "Enregistrer l'essai vidéo et soumettre le dossier.", "2026-12-13", "2026-12-15"),
        ],
        "rappels": [
            ("05:00", SEMAINE, "Anglais 45 min"),
            ("15:00", "1,2,3,4,5", "Tâche CMU du jour"),
            ("18:00", "2,4", "Oral filmé 3 min"),
        ],
    },
    "data": {
        "nom": "Parcours Data → stage",
        "intention": "Valider les paliers du Parcours Data avec un projet visible sur GitHub, et décrocher un stage data/backend.",
        "engagements": [
            ("recurrent", "Lun, Mer, Jeu 8h30-12h00 : palier en cours du Parcours Data (10 min de révision d'abord, puis pratique).", "2026-12-01", None),
            ("recurrent", "Mar 8h30-12h00 : algorithmique (trace à la main, puis code).", "2026-12-01", None),
            ("recurrent", "Ven et Sam 8h30-12h00 : projet pipeline (refaire la section Udemy avec ma propre API), push GitHub.", "2026-12-01", None),
            ("recurrent", "Lun et Mer 18h00-19h00 : 1 section du cours Udemy, notes seulement.", "2026-12-01", None),
            ("recurrent", "Sam 15h00-16h30 : 2 candidatures de stage + préparation entretien BAD.", "2026-12-01", None),
        ],
        "rappels": [
            ("08:30", "1,3,4", "Parcours Data : révision 10 min puis palier"),
            ("08:30", "2", "Algo : trace à la main puis code"),
            ("08:30", "5,6", "Projet pipeline, push GitHub en fin de bloc"),
            ("18:00", "1,3", "Udemy : 1 section, notes"),
            ("15:00", "6", "2 candidatures stage + prépa BAD"),
        ],
    },
    "base": {
        "nom": "Corps, foi et rythme",
        "intention": "Garder la base qui rend le reste possible : réveil 4h, méditation, sport, lecture, coucher 20h15.",
        "engagements": [
            ("recurrent", "Tous les jours 4h00 : réveil et prière, 4h15 méditation biblique.", "2026-12-01", None),
            ("recurrent", "Lun-Sam 13h20-15h00 : sport (Lun bras, Mar basket, Mer jambes, Jeu basket, Ven cardio, Sam basket libre). Dimanche repos.", "2026-12-01", None),
            ("recurrent", "Tous les jours 16h30-17h15 : lecture.", "2026-12-01", None),
            ("recurrent", "Lun-Sam 19h30 : bilan de 5 min dans Yiri et tâche n°1 de demain. Coucher 20h15.", "2026-12-01", None),
            ("recurrent", "Dimanche 17h00 : revue de la semaine (Réflexion) et plan de la suivante.", "2026-12-01", None),
        ],
        "rappels": [
            ("04:00", TOUS, "Réveil et prière"),
            ("04:15", TOUS, "Méditation biblique"),
            ("13:20", SEMAINE, "Sport"),
            ("16:30", TOUS, "Lecture 45 min"),
            ("19:30", SEMAINE, "Bilan 5 min + tâche n°1 de demain"),
            ("17:00", "7", "Revue de la semaine"),
        ],
    },
}


class ErreurInstallation(Exception):
    pass


def installer(requete, terminer_saison_active: bool = False, log=print) -> dict:
    """
    `requete(method, path, body) -> (status, data)` : injecté pour pouvoir
    tester avec le TestClient sans serveur. Renvoie un résumé des ids créés.
    """
    status, active = requete("GET", "/seasons/active", None)
    if status == 200:
        if not terminer_saison_active:
            raise ErreurInstallation(
                f"Une Saison est déjà active (« {active['nom']} »). Termine-la dans l'app "
                "ou relance avec --terminer-saison-active."
            )
        requete("POST", f"/seasons/{active['id_saison']}/terminer", None)
        log(f"ℹ️  Saison « {active['nom']} » terminée.")

    status, saison = requete("POST", "/seasons", SAISON)
    if status != 201:
        raise ErreurInstallation(f"Création de la Saison refusée ({status}) : {saison}")
    log(f"✅ Saison « {saison['nom']} » (id={saison['id_saison']})")

    resume = {"saison": saison["id_saison"], "constructions": {}, "engagements": 0, "rappels": 0}
    for cle, c in CONSTRUCTIONS.items():
        status, cons = requete("POST", "/constructions", {
            "nom": c["nom"], "intention": c["intention"], "id_saison": saison["id_saison"],
        })
        if status != 201:
            raise ErreurInstallation(f"Construction « {c['nom']} » refusée ({status}) : {cons}")
        cid = cons["id_construction"]
        resume["constructions"][cle] = cid
        log(f"  ✅ Construction « {c['nom']} » (id={cid})")

        for type_, description, debut, fin in c["engagements"]:
            status, eng = requete("POST", f"/axes/{cid}/engagements", {
                "description": description, "type": type_, "date_debut": debut, "date_fin": fin,
            })
            if status != 201:
                raise ErreurInstallation(f"Engagement refusé ({status}) : {eng}")
            resume["engagements"] += 1

        for heure, jours, libelle in c["rappels"]:
            status, notif = requete("POST", "/notifications", {
                "libelle": libelle, "heure": heure, "jours_actifs": jours, "id_axe": cid,
            })
            if status != 201:
                raise ErreurInstallation(f"Rappel « {libelle} » refusé ({status}) : {notif}")
            resume["rappels"] += 1

    log(f"\nTerminé : {resume['engagements']} engagements, {resume['rappels']} rappels.")
    return resume


def afficher_programme():
    jours = {"1": "Lun", "2": "Mar", "3": "Mer", "4": "Jeu", "5": "Ven", "6": "Sam", "7": "Dim"}
    rappels = sorted(
        (h, j, lib, c["nom"]) for c in CONSTRUCTIONS.values() for h, j, lib in c["rappels"]
    )
    for h, j, lib, nom in rappels:
        print(f"{h}  {'/'.join(jours[x] for x in j.split(',')):<27} {lib}  [{nom}]")


def main():
    p = argparse.ArgumentParser(description="Installe la Saison « Candidatures & Data »")
    p.add_argument("--base-url", default="http://localhost:8000")
    p.add_argument("--email", default=None)
    p.add_argument("--token", default=None, help="Jeton yiri_token (compte Google)")
    p.add_argument("--terminer-saison-active", action="store_true")
    p.add_argument("--dry-run", action="store_true")
    args = p.parse_args()

    if args.dry_run:
        afficher_programme()
        return

    token = args.token
    if not token:
        email = args.email or input("Email : ").strip()
        mdp = getpass.getpass("Mot de passe : ")
        status, data = appel(args.base_url, "POST", "/auth/login",
                             {"grant_type": "password", "username": email, "password": mdp}, form=True)
        if status != 200:
            sys.exit(f"❌ Connexion refusée ({status}). Compte Google ? Utilise --token.")
        token = data["access_token"]

    def requete(method, path, body):
        return appel(args.base_url, method, path, body, token=token)

    try:
        installer(requete, terminer_saison_active=args.terminer_saison_active)
    except ErreurInstallation as e:
        sys.exit(f"❌ {e}")


if __name__ == "__main__":
    main()
