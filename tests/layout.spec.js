// Layout: colunas no celular e no tablet, e posição dos avisos.
const { test, expect } = require('@playwright/test');
const { openApp, createAlbum, createDance, columns } = require('./helpers');

test('álbuns: 1 coluna no celular, 3 no tablet', async ({ page }, info) => {
  await openApp(page);
  for (const n of ['Forró', 'Quadrilha', 'Xote', 'Samba']) { await createAlbum(page, n); await page.click('#btnBack'); }
  expect(await columns(page, '#albumGrid')).toBe(info.project.name === 'celular' ? 1 : 3);
});

test('danças dentro do álbum: 1 coluna no celular, 3 no tablet', async ({ page }, info) => {
  await openApp(page);
  await createAlbum(page, 'Quadrilha');
  await createDance(page, 'Baião de Dois');
  expect(await columns(page, '#danceGrid')).toBe(info.project.name === 'celular' ? 1 : 3);
});

test('aviso de álbum excluído aparece no centro da tela', async ({ page }) => {
  await openApp(page);
  await createAlbum(page, 'Quadrilha');
  await page.click('#btnEditAlbum');
  await page.click('#btnDelAlbum');
  await page.click('#cfYes');
  const toast = page.locator('#toast');
  await expect(toast).toBeVisible();
  await page.waitForTimeout(400); // fim da animação de entrada
  const box = await toast.boundingBox();
  const vp = page.viewportSize();
  expect(Math.abs(box.x + box.width / 2 - vp.width / 2)).toBeLessThan(3);
  expect(Math.abs(box.y + box.height / 2 - vp.height / 2)).toBeLessThan(3);
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(vp.width);
});

test('caixa de confirmação fica dentro da tela', async ({ page }) => {
  await openApp(page);
  await createAlbum(page, 'Quadrilha');
  await page.click('#btnEditAlbum');
  await page.click('#btnDelAlbum');
  const box = await page.locator('#ovConfirm .modal').boundingBox();
  const vp = page.viewportSize();
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(vp.width);
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.y + box.height).toBeLessThanOrEqual(vp.height);
});

test('nenhuma tela tem rolagem horizontal', async ({ page }) => {
  await openApp(page);
  const noHScroll = () => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  expect(await noHScroll()).toBe(true);
  await createAlbum(page, 'Forró de Salão');
  await createDance(page, 'Xote com um nome bem comprido para testar a quebra de linha');
  expect(await noHScroll()).toBe(true);
});
