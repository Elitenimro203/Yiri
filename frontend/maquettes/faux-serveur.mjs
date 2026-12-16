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
  const b = (id, libelle, h, hf, axe) => ({ id_notification: id, libelle, heure: hm(h), heure_fin: hf ? hm(hf) : null, jours_actifs: tous, actif: true, notifier: true, id_axe: axe, valable_du: null, valable_au: null });
  return [
    b(1, 'Révision SQL', avant, new Date(avant.getTime() + 60 * 60000), 1),
    b(2, 'Sport · course', debut, fin, 2),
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
http.createServer((req, res) => {
  const chemin = req.url.split('?')[0];
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', '*');
  res.setHeader('Access-Control-Allow-Methods', '*');
  if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }
  let corps = chemin === '/notifications' ? blocs() : chemin in routes ? routes[chemin] : [];
  if (chemin.startsWith('/constructions/') ) corps = routes['/constructions'].find((c) => `/constructions/${c.id_construction}` === chemin) ?? null;
  res.writeHead(200, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(corps));
}).listen(8787, () => console.log('faux serveur prêt', jour));
