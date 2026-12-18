// Faux serveur d'API pour photographier les écrans sans compte réel.
// Données inventées, relatives à l'heure courante (UTC), pour qu'un bloc soit en cours.
import http from 'node:http';

const pad = (n) => String(n).padStart(2, '0');
const hm = (d) => `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:00`;
function blocs() {
  const now = new Date(); now.setUTCHours(14, 30, 0, 0);
  const debut = new Date(now.getTime() - 17 * 60000);
  const fin = new Date(debut.getTime() + 45 * 60000);
  const ensuite = new Date(fin.getTime() + 15 * 60000);
  const avant = new Date(debut.getTime() - 90 * 60000);
  const tous = '1,2,3,4,5,6,7';
  const b = (id, libelle, h, hf, axe, musique = null) => ({ id_notification: id, libelle, heure: hm(h), heure_fin: hf ? hm(hf) : null, jours_actifs: tous, actif: true, notifier: true, id_axe: axe, valable_du: null, valable_au: null, musique, reveil: false });
  return [
    b(1, 'Révision SQL', avant, new Date(avant.getTime() + 60 * 60000), 1),
    ['flow', 'formes'].includes(process.env.JEU)
      ? b(2, 'Projet data · pipeline', debut, fin, 1, 'https://www.boomplay.com/albums/900001')
      : b(2, 'Sport · course', debut, fin, 2, 'https://www.boomplay.com/playlists/700002'),
    b(3, 'Lecture', ensuite, new Date(ensuite.getTime() + 40 * 60000), null),
  ];
}
const jour = new Date().toISOString().slice(0, 10);
const routes = {
  '/auth/me': { id_utilisateur: 1, email: 'demo@yiri.app', nom: 'Démo' },
  '/seasons/active': { id_saison: 1, nom: 'Saison des fondations', intention: 'Poser les bases', date_debut: '2026-12-01', date_fin: '2027-03-14', statut: 'actif' },
  '/constructions': [
    { id_construction: 1, id_saison: 1, nom: 'Data engineering', intention: 'Maîtriser les pipelines', statut: 'active', ordre_affichage: 1, date_creation: '2026-12-01' },
    { id_construction: 2, id_saison: 1, nom: 'Corps en forme', intention: 'Courir trois fois par semaine', statut: 'active', ordre_affichage: 2, date_creation: '2026-12-01' },
    { id_construction: 3, id_saison: 1, nom: 'Freelance', intention: 'Deux premiers clients', statut: 'active', ordre_affichage: 3, date_creation: '2026-12-02' },
  ],
  '/revisites/a-revoir': null,
  '/actions': (() => {
    const d = new Date(); const lundi = new Date(d); lundi.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
    const j = (k) => { const x = new Date(lundi); x.setUTCDate(lundi.getUTCDate() + k); return x.toISOString().slice(0, 10) + 'T10:00:00'; };
    const a = (id, axe, k, contenu) => ({ id_entree: id, id_axe: axe, id_engagement: null, date_action: j(k), contenu });
    return [a(1, 1, 0, 'Module dbt'), a(2, 1, 1, 'Exercices SQL'), a(3, 1, 2, 'Pipeline Airflow'), a(4, 2, 0, 'Course 5 km'), a(5, 2, 2, 'Course 6 km'), a(6, 3, 1, 'Maquette O’Barber')];
  })(),
};

// Ambiances musicales : plusieurs sons par ambiance, une couleur d'humeur.
const son = (lien, titre) => ({ lien, titre });
routes['/ambiances'] = { ambiances: [
  { nom: 'Gospel et paroles', lien: '', detail: '', teinte: 'ambre', sons: [son('https://www.boomplay.com/playlists/700001', 'Gospel du matin'), son('https://www.boomplay.com/songs/800001', 'Ma nature'), son('https://www.boomplay.com/songs/800002', 'Enfant du pays')] },
  { nom: 'Rap', lien: '', detail: 'Pour l’énergie', teinte: 'braise', sons: [son('https://www.boomplay.com/playlists/700002', 'Rap ivoire'), son('https://www.youtube.com/playlist?list=PLdemo1', 'Rap US')] },
  { nom: 'Mélodies calmes', lien: '', detail: 'Alcocer, Einaudi, Greensleeves, Tido Kang', teinte: 'nuit', sons: [son('https://www.youtube.com/watch?v=demo&list=PLdemo2', 'Piano pour travailler'), son('https://www.boomplay.com/albums/900001', 'Experience')] },
  { nom: 'Anime', lien: '', detail: 'Openings et endings', teinte: 'violet', sons: [son('https://www.youtube.com/playlist?list=PLdemo3', 'Openings')] },
  { nom: 'Afro chill', lien: '', detail: '', teinte: 'lagune', sons: [] },
] };
// Jours relatifs à aujourd'hui (UTC) pour des données crédibles.
const ilYa = (k, h = '10:00:00') => { const x = new Date(); x.setUTCDate(x.getUTCDate() - k); return x.toISOString().slice(0, 10) + 'T' + h; };
const obs = (id, axe, k, contenu) => ({ id_observation: id, id_utilisateur: 1, id_axe: axe, id_entree: null, contenu, date_creation: ilYa(k, '08:40:00') });
routes['/observations'] = [
  obs(1, 1, 0, 'Les jointures passent mieux quand je dessine les tables avant d’écrire.'),
  obs(2, 2, 1, 'Courir le matin tôt, avant la chaleur, rend la sortie presque facile.'),
  obs(3, 3, 2, 'Le client répond plus vite quand je propose deux options plutôt qu’une.'),
  obs(4, 1, 5, 'Une heure concentrée vaut mieux que trois heures dispersées.'),
  obs(5, 2, 9, 'Je saute la course quand je me couche après minuit.'),
];
const bil = (id, axe, k, comprehension, type_decision, remarque) => ({ id_bilan: id, id_programme: null, id_utilisateur: 1, id_axe: axe, semaine: null, score_snapshot: null, quoi_a_marche: null, quoi_n_a_pas_marche: null, ajustement_semaine_suivante: null, remarque, comprehension, decision: null, type_decision, date_creation: ilYa(k, '21:00:00') });
routes['/bilans'] = [
  bil(1, 1, 1, 'Je progresse quand je pratique sur un vrai jeu de données.', 'approfondir', 'Monter un petit pipeline de bout en bout.'),
  bil(2, 2, 4, 'Trois sorties par semaine, c’est tenable si elles sont courtes.', 'continuer', null),
  bil(3, 3, 8, 'Le premier client vient du réseau, pas des annonces.', 'modifier', 'Écrire à cinq personnes que je connais.'),
];
const saison = routes['/seasons/active'];
routes['/seasons'] = [saison, { id_saison: 0, nom: 'Saison d’essai', intention: 'Trouver mon rythme', date_debut: '2026-09-01', date_fin: '2026-11-30', statut: 'termine' }];
routes['/seasons/1'] = saison;
routes['/revisites/a-revoir'] = { observation: routes['/observations'][3], nom_construction: 'Data engineering', confirmee_depuis: ilYa(12) };
const cons = (id) => { const c = routes['/constructions'].find((x) => x.id_construction === id); return c ? { id_construction: id, nom: c.nom } : null; };
const ev = (type, k, h, axe, title, content) => ({ type, date: ilYa(k, h), source_type: type, source_id: k * 10 + axe, title, content, season: { id_saison: 1, nom: saison.nom }, construction: cons(axe) });
const evenements = [
  ev('observation', 0, '08:40:00', 1, 'Observation', routes['/observations'][0].contenu),
  ev('action', 0, '10:00:00', 1, 'Module dbt', null),
  ev('action', 1, '07:10:00', 2, 'Course 5 km', null),
  ev('reflection', 1, '21:00:00', 1, 'Réflexion', routes['/bilans'][0].comprehension),
  ev('decision', 1, '21:05:00', 1, 'Approfondir', routes['/bilans'][0].remarque),
  ev('observation', 2, '19:40:00', 3, 'Observation', routes['/observations'][2].contenu),
  ev('action', 2, '15:00:00', 3, 'Maquette O’Barber', null),
  ev('revisit', 6, '18:00:00', 2, 'Revisite', 'Toujours vrai.'),
  ev('construction_created', 14, '09:00:00', 3, 'Freelance', 'Deux premiers clients'),
  ev('season_started', 15, '08:00:00', 1, 'Saison des fondations', 'Poser les bases'),
].map((e) => (e.type === 'season_started' ? { ...e, construction: null } : e.type === 'action' ? { ...e, content: e.title } : e));
routes['/trajectory'] = { items: evenements, total: evenements.length, limit: 200, offset: 0 };
const eng = (id, axe, description, type = 'recurrent') => ({ id_engagement: id, id_axe: axe, description, type, date_debut: '2026-12-01', date_fin: null, actif: true });
const engagements = { 1: [eng(1, 1, 'Une heure de SQL chaque matin'), eng(2, 1, 'Finir le module Airflow', 'ponctuel')], 2: [eng(3, 2, 'Courir trois fois par semaine')], 3: [eng(4, 3, 'Écrire à deux prospects par semaine')] };

http.createServer((req, res) => {
  const chemin = req.url.split('?')[0];
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', '*');
  res.setHeader('Access-Control-Allow-Methods', '*');
  if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }
  let corps = chemin === '/notifications' ? blocs() : chemin in routes ? routes[chemin] : [];
  const m = chemin.match(/^\/axes\/(\d+)\/engagements$/);
  if (m) corps = engagements[m[1]] ?? [];
  if (chemin.startsWith('/constructions/') ) corps = routes['/constructions'].find((c) => `/constructions/${c.id_construction}` === chemin) ?? null;
  res.writeHead(200, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(corps));
}).listen(8787, () => console.log('faux serveur prêt', jour));
