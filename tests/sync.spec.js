// Sincronização entre dois aparelhos, com um servidor Supabase falso.
const { test, expect } = require('@playwright/test');
const { FakeSupabase, openApp, createAlbum, openAlbum, createDance } = require('./helpers');

const WRONG_PW = 'errada'; // senha inventada

test.describe.configure({ mode: 'serial' });

async function twoDevices(browser, server) {
  const a = await (await browser.newContext()).newPage();
  const b = await (await browser.newContext()).newPage();
  return { a, b };
}

test('o que um aparelho cria aparece no outro, com foto e música', async ({ browser }) => {
  const server = new FakeSupabase();
  const { a, b } = await twoDevices(browser, server);
  await openApp(a, { server });
  await createAlbum(a, 'Quadrilha');
  await createDance(a, 'Baião');

  await expect.poll(() => (server.state()?.dances || []).length).toBe(1);
  expect(Object.keys(server.files)).toHaveLength(2); // foto + música

  await openApp(b, { server });
  await expect(b.locator('#albumGrid .card', { hasText: 'Quadrilha' })).toContainText('1 dança');
  await openAlbum(b, 'Quadrilha');
  expect(await b.locator('#danceGrid .card img').getAttribute('src')).toMatch(/^data:image\/png/);
  const files = await b.evaluate(() => window.__fsFiles());
  expect(files).toHaveLength(2);
});

test('ao voltar para o app, busca a alteração do outro aparelho', async ({ browser }) => {
  const server = new FakeSupabase();
  const { a, b } = await twoDevices(browser, server);
  await openApp(a, { server });
  await openApp(b, { server });
  await expect.poll(() => server.state() ? 1 : 0).toBe(1);

  await createAlbum(a, 'Samba');
  await expect.poll(() => (server.state()?.albums || []).map(x => x.name)).toContain('Samba');

  await b.evaluate(() => window.__capEmit('appStateChange', { isActive: true }));
  await expect(b.locator('#albumGrid .card', { hasText: 'Samba' })).toHaveCount(1);
});

test('exclusão no aparelho A some também no B', async ({ browser }) => {
  const server = new FakeSupabase();
  const { a, b } = await twoDevices(browser, server);
  await openApp(a, { server });
  await createAlbum(a, 'Quadrilha');
  await a.click('#btnEditAlbum');
  await a.click('#btnDelAlbum');
  await a.click('#cfYes');
  await expect.poll(() => (server.state()?.trash || []).length).toBe(1);

  await openApp(b, { server });
  await expect(b.locator('#albumGrid .card', { hasText: 'Quadrilha' })).toHaveCount(0);
  await b.click('#btnSettings');
  await expect(b.locator('#btnTrash')).toContainText('Lixeira (1)');
});

test('sem internet: o app funciona e envia sozinho quando a conexão volta', async ({ browser }) => {
  const server = new FakeSupabase();
  server.online = false;
  const page = await (await browser.newContext()).newPage();
  await openApp(page, { server });
  await createAlbum(page, 'Samba');
  await page.waitForTimeout(2500);
  expect(server.state()).toBeUndefined();               // nada chegou ao servidor
  await expect(page.locator('#toast')).not.toContainText(/conex|sincroniz/i);  // e nenhum aviso na tela

  server.online = true;
  await page.evaluate(() => window.dispatchEvent(new Event('online')));   // a internet voltou
  await expect.poll(() => (server.state()?.albums || []).map(x => x.name)).toContain('Samba');
});

test('edição feita durante o download não é perdida', async ({ browser }) => {
  const server = new FakeSupabase();
  const { a, b } = await twoDevices(browser, server);
  await openApp(a, { server });
  await createAlbum(a, 'Quadrilha');
  await createDance(a, 'Baião');
  await expect.poll(() => (server.state()?.dances || []).length).toBe(1);

  server.downloadDelay = 2500; // internet lenta no aparelho B
  await openApp(b, { server });
  await createAlbum(b, 'Criado durante o download');
  await b.waitForTimeout(6000);
  await b.click('#btnBack');
  await expect(b.locator('#albumGrid .card', { hasText: 'Criado durante o download' })).toHaveCount(1);
  await expect.poll(() => (server.state()?.albums || []).map(x => x.name)).toContain('Criado durante o download');
});

test('senha errada não quebra o app: funciona só no aparelho', async ({ browser }) => {
  const server = new FakeSupabase();
  const page = await (await browser.newContext()).newPage();
  await openApp(page, { server, password: WRONG_PW });
  await createAlbum(page, 'Samba');
  await page.waitForTimeout(2500);
  expect(server.state()).toBeUndefined();
  await page.click('#btnBack');
  await expect(page.locator('#albumGrid .card', { hasText: 'Samba' })).toHaveCount(1);
});

test('a sincronização não aparece na interface', async ({ browser }) => {
  const server = new FakeSupabase();
  const page = await (await browser.newContext()).newPage();
  await openApp(page, { server });
  await page.click('#btnSettings');
  await expect(page.locator('#ovSettings')).not.toContainText(/sincroniz|aparelho/i);
  await expect(page.locator('body')).not.toContainText(/sincroniz/i);
});
