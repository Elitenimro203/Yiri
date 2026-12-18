# Saison « Candidatures & Data » — 1er déc 2026 → 15 janv 2027

Le programme est le même chaque semaine. Il est installé dans Yiri par
`backend/scripts/seed_saison_candidatures.py` : 1 Saison, 3 Constructions,
leurs Engagements, et 14 rappels qui forment la journée.

## Pourquoi cette forme

- **Trois Constructions seulement** (CMU-Africa, Parcours Data → stage, Corps-foi-rythme).
  L'ancien programme comptait 10 axes, et le bilan personnel recommande de travailler par
  saisons, une rotation à la fois. GreenGrow, le sujet libre et la confiance sociale passent
  en pause pour cette saison : ils reviendront à la suivante.
- **Une échéance ferme, de l'extérieur** : CMU-Africa ferme sa date anticipée le **15 décembre**
  (le Duolingo English Test est pris en charge si tu déposes avant), et sa date finale le 15 janvier.
  C'est le « bouton urgence » dont parle le bilan.
- **Les blocs ennuyeux sont courts et à heure fixe** : on n'attend pas l'envie, le rappel décide.
- **On garde ce qui marchait** dans New Life : réveil 4h, méditation, sport l'après-midi, coucher 20h15.

## La journée (lundi à samedi)

| Heure | Bloc |
|---|---|
| 04:00 | Réveil et prière |
| 04:15 | Méditation biblique |
| 04:30 | Routine physique courte |
| 05:00–05:45 | Anglais (Duolingo English Test, puis oral) |
| 06:00–08:30 | Petit-déjeuner, trajet, marge |
| 08:30–12:00 | **Bloc profond** (voir tableau) |
| 12:00–13:20 | Déjeuner, sieste 20 min |
| 13:20–15:00 | Sport |
| 15:00–16:30 | **Bloc candidatures** (voir tableau) |
| 16:30–17:15 | Lecture |
| 17:15–18:00 | Repas, temps libre |
| 18:00–19:00 | Bloc du soir (voir tableau) |
| 19:30 | Bilan de 5 min dans Yiri et tâche n°1 de demain |
| 19:50 | Prière du soir, écrans éteints |
| 20:15 | Coucher |

Dimanche : repos, lecture à 16:30, **revue de la semaine à 17:00** (Réflexion dans Yiri).

## Ce qui change selon le jour

| Jour | 08:30–12:00 | 13:20 Sport | 15:00–16:30 | 18:00–19:00 |
|---|---|---|---|---|
| Lun | Parcours Data (palier) | Bras | Tâche CMU | Udemy, 1 section |
| Mar | Algorithmique | Basket | Tâche CMU | Oral filmé 3 min |
| Mer | Parcours Data (palier) | Jambes | Tâche CMU | Udemy, 1 section |
| Jeu | Parcours Data (palier) | Basket | Tâche CMU | Oral filmé 3 min |
| Ven | Projet pipeline (ta propre API) | Cardio | Tâche CMU | Libre |
| Sam | Projet pipeline + GitHub | Basket libre | 2 candidatures stage + prépa BAD | Temps social |
| Dim | Repos | Repos | — | Revue à 17:00 |

Le bloc Parcours Data commence toujours par 10 min de révision espacée (J+3, J+7, J+21).

## La tâche CMU du jour (jusqu'au 15 déc)

| Date | Tâche |
|---|---|
| Mar 1 | Lire les 3 questions d'essai, écrire aux 3 recommandeurs, s'inscrire au Duolingo English Test |
| Mer 2 | Essai 1 : mots-clés d'abord, puis rédaction d'un seul jet (300 mots max) |
| Jeu 3 | Essai 2 |
| Ven 4 | Essai 3, relancer les recommandeurs |
| Lun 7 | CV 2 pages en PDF (base : CV PNUD), relevés de notes et barème scannés |
| Mar 8 | Passer le Duolingo English Test |
| Mer 9 | Relire les essais 1 et 2 |
| Jeu 10 | Relire l'essai 3 (et l'essai facultatif si utile) |
| Ven 11 | Remplir le formulaire en ligne |
| Lun 14 | Enregistrer l'essai vidéo (préparé par les oraux du mardi et du jeudi), **soumettre** |
| Mar 15 | Marge, date limite anticipée |

Annonce la date du 14 décembre à quelqu'un (père, frère) : la pression d'un tiers déclenche ton mode sprint.

## Après le 15 décembre

Le bloc de 15:00 devient : Lun et Mer candidatures de stage, Mar et Jeu préparation de
l'entretien BAD (présentation de 2 min en anglais), Ven README ou article du palier.
Dans Yiri : page Rappels, renommer « Tâche CMU du jour » et ajouter l'engagement correspondant.

Fin de saison le 15 janvier : terminer la Saison, écrire ce que tu retiens, ouvrir la suivante
(Stage & paliers 2–3).

## Installer

```bash
cd backend
python scripts/seed_saison_candidatures.py --dry-run           # aperçu
python scripts/seed_saison_candidatures.py --base-url https://<api-render> --token <yiri_token>
```

Compte Google : le jeton se trouve dans le navigateur, DevTools → Application → Local Storage
→ `yiri_token`. Si une Saison est déjà active, terminer-la dans l'app ou ajouter
`--terminer-saison-active`. Les rappels partent à l'heure du serveur (UTC, donc l'heure d'Abidjan).
