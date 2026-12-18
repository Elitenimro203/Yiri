// Photographie les écrans de Yiri (taille téléphone) avec Chrome installé sur la machine.
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';

const sortie = process.argv[2] ?? 'captures';
fs.mkdirSync(sortie, { recursive: true });
// [nom, adresse, clic facultatif après chargement]
const JEUX = {
  ambiances: [
    ['musique', '/today', ['.y-maintenant-son']],
    ['musique-bas', '/today', ['.y-maintenant-son', { bas: '.y-feuille' }]],
    ['ranger-playlist', '/today?ranger=' + encodeURIComponent('Écoute Louange du soir sur Boomplay https://www.boomplay.com/playlists/700009?srModel=COPYLINK'), ['.y-amb-puce']],
    ['ranger-morceau', '/today?ranger=' + encodeURIComponent('Écoute Ma nature de Mink’s sur Boomplay https://www.boomplay.com/songs/800001'), []],
    ['fiche-ambiance', '/today', ['.y-maintenant-son', '.y-amb-case .y-amb-plus']],
    ['formulaire-bloc', '/reminders', ['.y-frise-courant', { texte: 'Modifier' }, { voir: '.y-amb-choix' }]],
  ],
  formes: ['lumiere', 'tissage', 'onde'].flatMap((f) => [
    [`seuil-${f}`, `/concentration?forme=${f}`, []],
    [`dedans-${f}`, `/concentration?forme=${f}`, [{ saisir: ['#y-flow-intention', 'Écrire la requête des ventes par mois'] }, '.y-flow-direct']],
  ]),
  ligne: [
    ['aujourdhui', '/today', []],
    ['ta-journee', '/reminders', []],
    ['constructions', '/constructions', []],
    ['construction', '/constructions/1', []],
    ['saison', '/saison/1', []],
    ['veillee', '/veillee', []],
    ['seuil', '/concentration', []],
    ['dedans', '/concentration', [{ saisir: ['#y-flow-intention', 'Écrire la requête des ventes par mois'] }, '.y-flow-direct']],
    ['sortie', '/concentration', [{ saisir: ['#y-flow-intention', 'Écrire la requête des ventes par mois'] }, '.y-flow-direct', { texte: 'Sortir' }]],
  ],
  // Yiri sans connexion : on ouvre en ligne (l'appareil garde sa copie), puis
  // on coupe le réseau et on se déplace dans l'appli sans recharger.
  'sans-connexion': [
    ['hors-aujourdhui', '/today', [{ horsLigne: true }]],
    ['hors-ta-journee', '/today', [{ horsLigne: true }, { aller: '/reminders' }]],
    ['hors-constructions', '/today', [{ horsLigne: true }, { aller: '/constructions' }]],
    ['hors-construction', '/today', [{ horsLigne: true }, { aller: '/constructions/1' }]],
    ['hors-envois', '/today', [{ horsLigne: true }, { enAttente: 2 }, { aller: '/veillee' }]],
    ['hors-bloc', '/concentration', [{ horsLigne: true }, { saisir: ['#y-flow-intention', 'Écrire la requête des ventes par mois'] }, '.y-flow-direct']],
    ['serveur-endormi', '/today', [{ enAttente: 1 }, { evenement: ['yiri:hors-ligne', { depuis: 'moins12', raison: 'lent' }] }]],
    ['revenu', '/today', [{ horsLigne: true }, { enAttente: 2 }, { enLigne: true }, { evenement: ['yiri:file', { enAttente: 0 }] }]],
  ],
  // Audit : chaque écran, en entier (pleinePage), en clair et en nuit.
  audit: [
    ['aujourdhui', '/today', [{ pleinePage: true }]],
    ['noter', '/today', ['.y-fab']],
    ['musique', '/today', ['.y-maintenant-son']],
    ['ta-journee', '/reminders', [{ pleinePage: true }]],
    ['fiche-bloc', '/reminders', ['.y-frise-courant']],
    ['constructions', '/constructions', [{ pleinePage: true }]],
    ['construction', '/constructions/1', [{ pleinePage: true }]],
    ['construction-menu', '/constructions/1', ['.y-portrait-menu']],
    ['chemin', '/trajectory', [{ pleinePage: true }]],
    ['saison', '/saison/1', [{ pleinePage: true }]],
    ['reflexions', '/reflections', [{ pleinePage: true }]],
    ['reflechir', '/reflechir', [{ pleinePage: true }]],
    ['veillee', '/veillee', []],
    ['revient', '/revient', [{ pleinePage: true }]],
    ['seuil', '/concentration', []],
    ['dedans', '/concentration', [{ saisir: ['#y-flow-intention', 'Écrire la requête des ventes par mois'] }, '.y-flow-direct']],
    ['sortie', '/concentration', [{ saisir: ['#y-flow-intention', 'Écrire la requête des ventes par mois'] }, '.y-flow-direct', { texte: 'Sortir' }]],
  ],
  flow: [
    ['aujourdhui', '/today', []],
    ['seuil', '/concentration', []],
    ['seuil-rempli', '/concentration', [{ saisir: ['#y-flow-intention', 'Écrire la requête des ventes par mois'] }]],
    ['souffle', '/concentration', [{ saisir: ['#y-flow-intention', 'Écrire la requête des ventes par mois'] }, '.y-flow-entrer', { attendre: 3200 }]],
    ['dedans', '/concentration', [{ saisir: ['#y-flow-intention', 'Écrire la requête des ventes par mois'] }, '.y-flow-direct']],
    ['dedans-envies', '/concentration', [{ saisir: ['#y-flow-intention', 'Écrire la requête des ventes par mois'] }, '.y-flow-direct', '.y-flow-lecteur [aria-expanded]']],
    ['idee', '/concentration', [{ saisir: ['#y-flow-intention', 'Écrire la requête des ventes par mois'] }, '.y-flow-direct', '.y-flow-idee-ouvrir', { saisir: ['.y-flow-idee-champ', 'Demander les données de janvier à Moussa'] }]],
    ['calme', '/concentration', [{ saisir: ['#y-flow-intention', 'Écrire la requête des ventes par mois'] }, '.y-flow-direct', { attendre: 16500 }]],
    ['sortie', '/concentration', [{ saisir: ['#y-flow-intention', 'Écrire la requête des ventes par mois'] }, '.y-flow-direct', '.y-flow-idee-ouvrir', { saisir: ['.y-flow-idee-champ', 'Demander les données de janvier à Moussa'] }, '.y-flow-idee-poser', '.y-flow-idee-ouvrir', { saisir: ['.y-flow-idee-champ', 'Idée de vidéo TikTok : le SQL en 60 secondes'] }, '.y-flow-idee-poser', { texte: 'Sortir' }]],
    ['sortie-bas', '/concentration', [{ saisir: ['#y-flow-intention', 'Écrire la requête des ventes par mois'] }, '.y-flow-direct', '.y-flow-idee-ouvrir', { saisir: ['.y-flow-idee-champ', 'Demander les données de janvier à Moussa'] }, '.y-flow-idee-poser', { texte: 'Sortir' }, { texte: 'Oui' }, { fenetreBas: true }]],
  ],
};
const ecrans = JEUX[process.env.JEU] ?? [
  ['aujourdhui', '/today'], ['ta-journee', '/reminders'], ['fiche-bloc', '/reminders', '.y-frise-courant'],
  ['constructions', '/constructions'], ['construction', '/constructions/1'], ['chemin', '/trajectory'],
  ['saison', '/saison/1'], ['reflexions', '/reflections'], ['reflechir', '/reflechir'],
  ['veillee', '/veillee'], ['revient', '/revient'], ['concentration', '/concentration'],
];
const navigateur = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const themes = process.env.JEU ? ['clair', 'sombre'] : ['clair'];
for (const theme of themes) {
  const page = await navigateur.newPage();
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await page.emulateTimezone('Africa/Abidjan');
  // Horloge figée à 14:30 (heure d'Abidjan) pour voir « Ta journée » en plein bloc.
  await page.evaluateOnNewDocument(() => {
    const cible = new Date(); cible.setUTCHours(14, 30, 0, 0);
    const decalage = cible.getTime() - Date.now();
    const D = Date;
    class Faux extends D { constructor(...a) { if (a.length === 0) super(D.now() + decalage); else super(...a); } static now() { return D.now() + decalage; } }
    globalThis.Date = Faux;
  });
  await page.evaluateOnNewDocument(() => {
    window.open = () => null;
    const hier = new Date(Date.now() - 86400000);
    const j = `${hier.getFullYear()}-${String(hier.getMonth() + 1).padStart(2, '0')}-${String(hier.getDate()).padStart(2, '0')}`;
    const v = JSON.stringify([{ bloc: 'projet data · pipeline', texte: 'Nettoyer le jeu de données des ventes', jour: j }]);
    for (const c of ['1', 'anonyme']) localStorage.setItem(`yiri.flow.intentions.${c}`, v);
    for (const k of Object.keys(localStorage)) if (k.startsWith('yiri.flow.idees.')) localStorage.removeItem(k);
  });
  await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: theme === 'sombre' ? 'dark' : 'light' }]);
  await page.goto('http://127.0.0.1:4173/login', { waitUntil: 'networkidle0' });
  await page.evaluate(() => localStorage.setItem('yiri.accueilVu', '1'));
  await page.goto('http://127.0.0.1:4173/login', { waitUntil: 'networkidle0' });
  await new Promise((r) => setTimeout(r, 1200));
  await page.screenshot({ path: `${sortie}/${theme}-connexion.png` });
  await page.evaluate(() => { localStorage.setItem('yiri_token', 'demo'); localStorage.setItem('yiri.accueilVu', '1'); localStorage.setItem('yiri.signes.plusTard', String(Date.now())); });
  if (theme === 'sombre') await page.evaluate(() => localStorage.setItem('yiri.apparence', JSON.stringify({ theme: 'noir', intensite: 'calme' })));
  for (const [nom, url, clic] of ecrans) {
    await page.setOfflineMode(false);
    await page.evaluate(() => localStorage.removeItem('yiri_file_envoi')).catch(() => {});
    await page.goto(`http://127.0.0.1:4173${url}`, { waitUntil: 'networkidle0' });
    await new Promise((r) => setTimeout(r, 1500));
    const etapes = clic == null ? [] : Array.isArray(clic) ? clic : [clic];
    let pleinePage = false;
    for (const e of etapes) {
      try {
        if (typeof e === 'string') await page.click(e);
        else if (e.texte) await page.evaluate((t) => [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === t)?.click(), e.texte);
        else if (e.bas) await page.evaluate((s) => { const el = document.querySelector(s); if (el) el.scrollTop = el.scrollHeight; }, e.bas);
        else if (e.voir) await page.evaluate((s) => document.querySelector(s)?.scrollIntoView({ block: 'center' }), e.voir);
        else if (e.saisir) await page.type(e.saisir[0], e.saisir[1]);
        else if (e.attendre) await new Promise((r) => setTimeout(r, e.attendre));
        else if (e.fenetreBas) await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
        else if (e.pleinePage) pleinePage = true;
        else if (e.horsLigne) await page.setOfflineMode(true);
        else if (e.enLigne) await page.setOfflineMode(false);
        else if (e.aller) await page.evaluate((u) => { history.pushState({}, '', u); dispatchEvent(new PopStateEvent('popstate')); }, e.aller);
        else if (e.enAttente) await page.evaluate((n) => {
          const file = Array.from({ length: n }, (_, i) => ({ id: `m${i}`, path: '/observations', method: 'POST', quand: Date.now(), idProvisoire: -100 - i, body: { contenu: i ? 'Point du soir' : 'Remarque du bloc', id_axe: 1 } }));
          localStorage.setItem('yiri_file_envoi', JSON.stringify(file));
          dispatchEvent(new CustomEvent('yiri:file', { detail: { enAttente: n } }));
        }, e.enAttente);
        else if (e.evenement) await page.evaluate(([nomEv, detail]) => {
          const d = { ...detail };
          if (d.depuis === 'moins12') d.depuis = Date.now() - 12 * 60_000;
          dispatchEvent(new CustomEvent(nomEv, { detail: d }));
        }, e.evenement);
        await new Promise((r) => setTimeout(r, 900));
      } catch (err) { console.log('étape impossible', nom, JSON.stringify(e), err.message); }
    }
    if (pleinePage) await page.addStyleTag({ content: '.y-barre{display:none!important}' });
    await page.screenshot({ path: `${sortie}/${theme}-${nom}.png`, fullPage: pleinePage });
    if (!clic && !process.env.JEU) {
      await page.addStyleTag({ content: '.y-barre{display:none!important}' });
      await page.screenshot({ path: `${sortie}/${theme}-${nom}-long.png`, fullPage: true });
    }
  }
  await page.close();
}
await navigateur.close();
