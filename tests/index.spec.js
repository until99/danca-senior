// Índice do álbum: botão de 3 pontinhos, nomes, tempos, total e pular direto para uma dança.
const { test, expect } = require('@playwright/test');
const { openApp, createAlbum, createDance, song, wav } = require('./helpers');

// cria um álbum com danças de durações conhecidas e volta para a lista de álbuns
async function albumWithDances(page) {
  await openApp(page);
  await createAlbum(page, 'Forró de Salão');
  await createDance(page, 'Baião de Dois', wav(2));
  await createDance(page, 'Xote das Meninas', wav(3));
  await createDance(page, 'Asa Branca', wav(65));
  await page.click('#btnBack');
}
const dots = (page, album) => page.locator('#albumGrid .albumwrap', { hasText: album }).locator('.more-btn');

test('cada álbum tem o botão de 3 pontinhos, grande o bastante para tocar', async ({ page }) => {
  await openApp(page);
  await createAlbum(page, 'Forró');
  await page.click('#btnBack');
  await createAlbum(page, 'Quadrilha');
  await page.click('#btnBack');
  await expect(page.locator('#albumGrid .more-btn')).toHaveCount(2);
  const box = await dots(page, 'Forró').boundingBox();
  expect(box.width).toBeGreaterThanOrEqual(56);
  expect(box.height).toBeGreaterThanOrEqual(56);
  await expect(dots(page, 'Forró')).toHaveAttribute('aria-label', 'Índice do álbum Forró');
});

test('o índice lista as danças em ordem, com o tempo de cada uma e o total', async ({ page }) => {
  await albumWithDances(page);
  await dots(page, 'Forró de Salão').click();
  await expect(page.locator('#ovIndex')).toHaveClass(/\bon\b/);
  await expect(page.locator('#ixTitle')).toHaveText('Forró de Salão');

  const rows = page.locator('#ixList .ix-row');
  await expect(rows).toHaveCount(3);
  await expect(rows.locator('.ix-name')).toHaveText(['Baião de Dois', 'Xote das Meninas', 'Asa Branca']);
  await expect(rows.locator('.n')).toHaveText(['1', '2', '3']);
  await expect(rows.locator('.ix-time')).toHaveText(['0:02', '0:03', '1:05']);
  await expect(page.locator('#ixTotal')).toContainText('Total: 3 danças');
  await expect(page.locator('#ixTotalTime')).toHaveText('1:10');
});

test('tocar numa dança do índice abre direto nela, com a fila do álbum', async ({ page }) => {
  await albumWithDances(page);
  await dots(page, 'Forró de Salão').click();
  await page.locator('#ixList .ix-row', { hasText: 'Xote das Meninas' }).click();
  await expect(page.locator('#ovIndex')).not.toHaveClass(/\bon\b/);
  await expect(page.locator('#immersive')).toHaveClass(/\bon\b/);
  await expect(page.locator('#imTitle')).toHaveText('Xote das Meninas');
  await expect(page.locator('#imCount')).toHaveText('2 de 3');
  await page.click('#btnNext');
  await expect(page.locator('#imTitle')).toHaveText('Asa Branca');
});

test('os 3 pontinhos abrem o índice sem entrar no álbum', async ({ page }) => {
  await albumWithDances(page);
  await dots(page, 'Forró de Salão').click();
  await expect(page.locator('#ovIndex')).toHaveClass(/\bon\b/);
  await page.locator('#ovIndex [data-close]').click();
  await expect(page.locator('#pageTitle')).toHaveText('Álbuns');
});

test('álbum vazio: o índice avisa que não há danças', async ({ page }) => {
  await openApp(page);
  await createAlbum(page, 'Quadrilha');
  await page.click('#btnBack');
  await dots(page, 'Quadrilha').click();
  await expect(page.locator('#ixList')).toContainText('ainda não tem danças');
  await expect(page.locator('#ixTotal')).toBeHidden();
});

test('música sem tempo legível mostra traço e o total avisa o que ficou de fora', async ({ page }) => {
  await openApp(page);
  await createAlbum(page, 'Samba');
  await createDance(page, 'Samba de Roda', wav(4));
  await createDance(page, 'Arquivo estranho', song()); // bytes que o navegador não consegue ler
  await page.click('#btnBack');
  await dots(page, 'Samba').click();
  await expect(page.locator('#ixList .ix-time')).toHaveText(['0:04', '—']);
  await expect(page.locator('#ixTotalTime')).toHaveText('0:04 (sem contar 1)');
});

test('botão Voltar do Android fecha o índice', async ({ page }) => {
  await albumWithDances(page);
  await dots(page, 'Forró de Salão').click();
  await page.evaluate(() => window.__capEmit('backButton'));
  await expect(page.locator('#ovIndex')).not.toHaveClass(/\bon\b/);
  await expect(page.locator('#pageTitle')).toHaveText('Álbuns');
});
