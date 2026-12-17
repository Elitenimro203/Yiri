// Photographie les écrans de Yiri (taille téléphone) avec Chrome installé sur la machine.
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';

const sortie = process.argv[2] ?? 'captures';
fs.mkdirSync(sortie, { recursive: true });
// [nom, adresse, clic facultatif après chargement]
const JEUX = {
  ambiances: [
    ['musique', '/today', ['.y-maintenant-musique']],
    ['musique-bas', '/today', ['.y-maintenant-musique', { bas: '.y-feuille' }]],
    ['ranger-playlist', '/today?ranger=' + encodeURIComponent('Écoute Louange du soir sur Boomplay https://www.boomplay.com/playlists/700009?srModel=COPYLINK'), ['.y-amb-puce']],
    ['ranger-morceau', '/today?ranger=' + encodeURIComponent('Écoute Ma nature de Mink’s sur Boomplay https://www.boomplay.com/songs/800001'), []],
    ['fiche-ambiance', '/today', ['.y-maintenant-musique', '.y-amb-case .y-amb-plus']],
    ['formulaire-bloc', '/reminders', ['.y-frise-courant', { texte: 'Modifier' }, { voir: '.y-amb-choix' }]],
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
  await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: theme === 'sombre' ? 'dark' : 'light' }]);
  await page.goto('http://127.0.0.1:4173/login', { waitUntil: 'networkidle0' });
  await page.evaluate(() => localStorage.setItem('yiri.accueilVu', '1'));
  await page.goto('http://127.0.0.1:4173/login', { waitUntil: 'networkidle0' });
  await new Promise((r) => setTimeout(r, 1200));
  await page.screenshot({ path: `${sortie}/${theme}-connexion.png` });
  await page.evaluate(() => { localStorage.setItem('yiri_token', 'demo'); localStorage.setItem('yiri.accueilVu', '1'); localStorage.setItem('yiri.signes.plusTard', String(Date.now())); });
  if (theme === 'sombre') await page.evaluate(() => localStorage.setItem('yiri.apparence', JSON.stringify({ theme: 'noir', intensite: 'calme' })));
  for (const [nom, url, clic] of ecrans) {
    await page.goto(`http://127.0.0.1:4173${url}`, { waitUntil: 'networkidle0' });
    await new Promise((r) => setTimeout(r, 1500));
    const etapes = clic == null ? [] : Array.isArray(clic) ? clic : [clic];
    for (const e of etapes) {
      try {
        if (typeof e === 'string') await page.click(e);
        else if (e.texte) await page.evaluate((t) => [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === t)?.click(), e.texte);
        else if (e.bas) await page.evaluate((s) => { const el = document.querySelector(s); if (el) el.scrollTop = el.scrollHeight; }, e.bas);
        else if (e.voir) await page.evaluate((s) => document.querySelector(s)?.scrollIntoView({ block: 'center' }), e.voir);
        await new Promise((r) => setTimeout(r, 900));
      } catch (err) { console.log('étape impossible', nom, JSON.stringify(e), err.message); }
    }
    await page.screenshot({ path: `${sortie}/${theme}-${nom}.png` });
    if (!clic && !process.env.JEU) {
      await page.addStyleTag({ content: '.y-barre{display:none!important}' });
      await page.screenshot({ path: `${sortie}/${theme}-${nom}-long.png`, fullPage: true });
    }
  }
  await page.close();
}
await navigateur.close();
