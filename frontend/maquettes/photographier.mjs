// Photographie les écrans de Yiri (taille téléphone) avec Chrome installé sur la machine.
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';

const sortie = process.argv[2] ?? 'captures';
fs.mkdirSync(sortie, { recursive: true });
const ecrans = [['aujourdhui', '/today'], ['ta-journee', '/reminders'], ['constructions', '/constructions'], ['concentration', '/concentration']];
const navigateur = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
for (const theme of ['clair', 'sombre']) {
  const page = await navigateur.newPage();
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await page.emulateTimezone('Africa/Abidjan');
  await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: theme === 'sombre' ? 'dark' : 'light' }]);
  await page.goto('http://127.0.0.1:4173/login');
  await page.evaluate(() => { localStorage.setItem('yiri_token', 'demo'); localStorage.setItem('yiri.accueilVu', '1'); });
  for (const [nom, url] of ecrans) {
    await page.goto(`http://127.0.0.1:4173${url}`, { waitUntil: 'networkidle0' });
    await new Promise((r) => setTimeout(r, 1500));
    await page.screenshot({ path: `${sortie}/${theme}-${nom}.png` });
    await page.screenshot({ path: `${sortie}/${theme}-${nom}-long.png`, fullPage: true });
  }
  await page.close();
}
await navigateur.close();
