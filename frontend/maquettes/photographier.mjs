// Photographie les écrans de Yiri (taille téléphone) avec Chrome installé sur la machine.
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';

const sortie = process.argv[2] ?? 'captures';
fs.mkdirSync(sortie, { recursive: true });
const ecrans = [['aujourdhui', '/today'], ['ta-journee', '/reminders'], ['constructions', '/constructions'], ['concentration', '/concentration']];
const navigateur = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
for (const theme of ['clair']) {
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
  await page.goto('http://127.0.0.1:4173/login');
  await page.evaluate(() => { localStorage.setItem('yiri_token', 'demo'); localStorage.setItem('yiri.accueilVu', '1'); });
  for (const [nom, url] of ecrans) {
    await page.goto(`http://127.0.0.1:4173${url}`, { waitUntil: 'networkidle0' });
    await new Promise((r) => setTimeout(r, 1500));
    await page.screenshot({ path: `${sortie}/${theme}-${nom}.png` });
    await page.addStyleTag({ content: '.y-barre{display:none!important}' });
    await page.screenshot({ path: `${sortie}/${theme}-${nom}-long.png`, fullPage: true });
  }
  await page.close();
}
await navigateur.close();
