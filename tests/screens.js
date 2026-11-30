// Gera capturas de tela do app (celular e tablet) para revisão visual.
// Uso: node tests/screens.js <pasta-de-saída>
const { chromium } = require('@playwright/test');
const { spawn } = require('child_process');
const path = require('path');
const { FakeSupabase, openApp, createAlbum, createDance } = require('./helpers');

(async () => {
  const out = process.argv[2] || 'screens';
  const srv = spawn(process.execPath, [path.join(__dirname, 'serve.js')], { stdio: 'ignore' });
  await new Promise(r => setTimeout(r, 600));
  const browser = await chromium.launch();
  try {
    for (const [name, vp] of [['celular', { width: 390, height: 844 }], ['tablet', { width: 820, height: 1180 }]]) {
      const page = await browser.newPage({ viewport: vp, deviceScaleFactor: 2, isMobile: true, hasTouch: true, baseURL: 'http://localhost:4321' });
      await openApp(page, { server: new FakeSupabase() });
      await page.screenshot({ path: path.join(out, name + '-0-vazio.png') });
      await createAlbum(page, 'Forró de Salão');
      await createDance(page, 'Baião de Dois');
      await createDance(page, 'Xote das Meninas');
      await page.waitForTimeout(500);
      await page.screenshot({ path: path.join(out, name + '-2-album.png') });
      await page.click('#btnBack');
      await createAlbum(page, 'Quadrilha');
      await page.click('#btnBack');
      await page.waitForTimeout(500);
      await page.screenshot({ path: path.join(out, name + '-1-albuns.png') });
      await page.click('#btnSettings');
      await page.waitForTimeout(2200);
      await page.screenshot({ path: path.join(out, name + '-3-ajustes.png') });
      await page.click('#ovSettings [data-close]');
      await page.locator('#albumGrid .card', { hasText: 'Forró' }).click();
      await page.click('#btnNewDance');
      await page.fill('#formDance [name=name]', 'Ciranda');
      await page.click('#dNext');
      await page.waitForTimeout(400);
      await page.screenshot({ path: path.join(out, name + '-4-nova-danca.png') });
      await page.click('#dBack'); await page.click('#dBack');
      await page.locator('#danceGrid .card').first().click();
      await page.waitForTimeout(400);
      await page.screenshot({ path: path.join(out, name + '-5-tocando.png') });
      await page.close();
    }
  } finally {
    await browser.close();
    srv.kill();
  }
})();
