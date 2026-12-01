// Site de gerenciamento (admin/): entrada, álbuns, ajuste de foto com prévia e envio para os aparelhos.
const path = require('path');
const fs = require('fs');
const { test, expect } = require('@playwright/test');
const { FakeSupabase, openApp, openAlbum, photo, song } = require('./helpers');

const SUPA_MOCK = fs.readFileSync(path.join(__dirname, 'mocks', 'supabase.js'), 'utf8');
const WRONG_PW = 'errada'; // senha inventada

const b64 = (buf) => buf.toString('base64');

// servidor com um álbum e uma dança, como se o celular já tivesse enviado
function seeded(rev = 1000) {
  const server = new FakeSupabase();
  server.files['p1.png'] = { data: b64(photo().buffer), type: 'image/png' };
  server.files['s1.mp3'] = { data: b64(song().buffer), type: 'audio/mpeg' };
  server.rows.main = {
    id: 'main',
    data: {
      albums: [{ id: 'a1', name: 'Forró', cover: '' }],
      dances: [{ id: 'd1', name: 'Xote das Meninas', album: 'a1', photo: 'p1.png', audio: 's1.mp3' }],
      trash: [],
      rev,
    },
  };
  return server;
}

async function openAdmin(page, server, password = server.password) {
  await page.route('**/supabase.js', r => r.fulfill({ contentType: 'text/javascript', body: SUPA_MOCK }));
  await page.exposeFunction('__srv', (op, args) => server.handle(op, args));
  await page.goto('/admin/');
  await page.fill('#formLogin [name=password]', password);
  await page.click('#formLogin button');
}
const loggedIn = (page) => expect(page.locator('#appView')).toBeVisible();
const frame = (page, host) => page.frameLocator(host + ' iframe');

test('senha errada mostra aviso; a certa abre os álbuns do servidor', async ({ page }) => {
  const server = seeded();
  await openAdmin(page, server, WRONG_PW);
  await expect(page.locator('#loginErr')).toHaveText('E-mail ou senha incorretos.');
  await page.fill('#formLogin [name=password]', server.password);
  await page.click('#formLogin button');
  await loggedIn(page);
  await expect(page.locator('#albumList')).toContainText('Forró');
  await expect(page.locator('#detail')).toContainText('Xote das Meninas');
});

test('a prévia usa o visual real do app: 1 coluna no celular, 3 no tablet', async ({ page }) => {
  const server = seeded();
  server.rows.main.data.albums.push({ id: 'a2', name: 'Samba', cover: '' }, { id: 'a3', name: 'Valsa', cover: '' });
  await openAdmin(page, server);
  await loggedIn(page);
  const pv = frame(page, '#pvMain');
  await expect(pv.locator('#albumGrid .albumwrap')).toHaveCount(3);
  await expect(pv.locator('#albumGrid .more-btn')).toHaveCount(3);
  const cols = () => pv.locator('#albumGrid').evaluate(el => getComputedStyle(el).gridTemplateColumns.split(' ').length);
  await page.click('#pvMain [data-device=phone]');
  await expect.poll(cols).toBe(1);
  await page.click('#pvMain [data-device=tablet]');
  await expect.poll(cols).toBe(3);
  // tela "Tocando": foto inteira no fundo preto, como no app
  await page.click('#pvMain [data-device=phone]');
  await page.click('#pvMain [data-screen=full]');
  await expect(pv.locator('#imTitle, .im-title')).toHaveText('Xote das Meninas');
  await expect(pv.locator('#imPhoto')).toHaveAttribute('style', /data:image\/png/);
});

test('ajustar a foto da dança: prévia ao vivo e foto nova chega ao celular', async ({ page, browser }) => {
  const server = seeded();
  await openAdmin(page, server);
  await loggedIn(page);
  await page.locator('.dance-item', { hasText: 'Xote das Meninas' }).getByRole('button', { name: 'Ajustar foto' }).click();
  await expect(page.locator('#dlgEditor')).toHaveAttribute('open', '');
  // a prévia mostra o cartão da dança com a foto em ajuste
  const pv = frame(page, '#pvEditor');
  await expect(pv.locator('#danceGrid canvas.live')).toHaveCount(1);
  await page.locator('#edZoom').fill('2');
  await expect(page.locator('#vZoom')).toHaveText('200%');
  await page.click('#pvEditor [data-screen=full]');
  await expect(pv.locator('#imPhoto canvas.live')).toHaveCount(1);

  await page.click('#edSave');
  await expect(page.locator('#dlgEditor')).not.toHaveAttribute('open', '');
  const d = server.state().dances[0];
  expect(d.photo).toMatch(/^[a-z0-9]+\.jpg$/);
  expect(server.files[d.photo].type).toBe('image/jpeg');
  expect(server.files['p1.png']).toBeTruthy();          // a antiga fica (a lixeira do app ainda pode precisar)
  expect(server.state().rev).toBeGreaterThan(1000);

  // o celular abre o app e recebe a foto nova
  const phone = await (await browser.newContext()).newPage();
  await openApp(phone, { server });
  await openAlbum(phone, 'Forró');
  await expect(phone.locator('#danceGrid .card img')).toHaveAttribute('src', /^data:image\/jpeg/);
});

test('novo álbum aparece no celular; nome repetido é recusado', async ({ page, browser }) => {
  const server = seeded();
  await openAdmin(page, server);
  await loggedIn(page);
  await page.click('#btnNewAlbum');
  await page.fill('#formAlbum [name=name]', 'forro');           // igual a "Forró", sem acento
  await page.click('#formAlbum button[type=submit]');
  await expect(page.locator('#aErr')).toHaveText('Já existe um álbum com esse nome.');
  await page.fill('#formAlbum [name=name]', 'Quadrilha');
  await page.click('#formAlbum button[type=submit]');
  await expect(page.locator('#albumList')).toContainText('Quadrilha');
  expect(server.state().albums.map(a => a.name)).toEqual(['Forró', 'Quadrilha']);

  const phone = await (await browser.newContext()).newPage();
  await openApp(phone, { server });
  await expect(phone.locator('#albumGrid .card', { hasText: 'Quadrilha' })).toHaveCount(1);
});

test('novo álbum com capa passa pelo editor e guarda a capa recortada', async ({ page }) => {
  const server = seeded();
  await openAdmin(page, server);
  await loggedIn(page);
  await page.click('#btnNewAlbum');
  await page.fill('#formAlbum [name=name]', 'Valsa');
  await page.setInputFiles('#formAlbum [name=cover]', photo());
  await page.click('#formAlbum button[type=submit]');
  await expect(page.locator('#dlgEditor')).toHaveAttribute('open', '');
  await expect(frame(page, '#pvEditor').locator('.albumwrap', { hasText: 'Valsa' }).locator('canvas.live')).toHaveCount(1);
  await page.click('#edSave');
  await expect(page.locator('#dlgEditor')).not.toHaveAttribute('open', '');
  const a = server.state().albums.find(x => x.name === 'Valsa');
  expect(a.cover).toMatch(/\.jpg$/);
});

test('nova dança com foto e música', async ({ page }) => {
  const server = seeded();
  await openAdmin(page, server);
  await loggedIn(page);
  await page.click('#btnNewDance');
  await page.fill('#formDance [name=name]', 'Asa Branca');
  await page.click('#formDance button[type=submit]');
  await expect(page.locator('#dErr')).toHaveText('Escolha a foto da coreografia.');
  await page.setInputFiles('#formDance [name=photo]', photo());
  await page.setInputFiles('#formDance [name=audio]', song('asa.mp3'));
  await page.click('#formDance button[type=submit]');
  await page.click('#edSave');
  await expect(page.locator('#detail')).toContainText('Asa Branca');
  const d = server.state().dances.find(x => x.name === 'Asa Branca');
  expect(d).toMatchObject({ album: 'a1' });
  expect(d.audio).toMatch(/\.mp3$/);
  expect(server.files[d.audio].type).toBe('audio/mpeg');
});

test('renomear e excluir usam as mesmas regras e a mesma lixeira do app', async ({ page }) => {
  const server = seeded();
  server.rows.main.data.trash.push({ type: 'dance', dance: { id: 'd9', name: 'Baião', album: 'a1', photo: '', audio: '' } });
  await openAdmin(page, server);
  await loggedIn(page);
  await page.locator('.dance-item').getByRole('button', { name: 'Renomear' }).click();
  await page.fill('#dlgText [name=v]', 'baiao');                 // já existe na lixeira
  await page.click('#tOk');
  await expect(page.locator('#tErr')).toContainText('Já existe uma dança com esse nome');
  await page.fill('#dlgText [name=v]', 'Xote');
  await page.click('#tOk');
  await expect.poll(() => server.state().dances[0].name).toBe('Xote');

  await page.click('#btnDelAlbum');
  await page.click('#cOk');
  await expect.poll(() => server.state().albums.length).toBe(0);
  expect(server.state().trash[0]).toMatchObject({ type: 'album', album: { id: 'a1' }, dances: [{ id: 'd1' }] });
});

test('o relógio do celular adiantado não faz a mudança do site se perder', async ({ page }) => {
  const future = Date.now() + 3600 * 1000;
  const server = seeded(future);
  await openAdmin(page, server);
  await loggedIn(page);
  await page.click('#btnRenameAlbum');
  await page.fill('#dlgText [name=v]', 'Forró de Salão');
  await page.click('#tOk');
  await expect.poll(() => server.state().albums[0].name).toBe('Forró de Salão');
  expect(server.state().rev).toBeGreaterThan(future);
});

test('ângulo: a foto gira sem deixar cantos vazios e é salva girada', async ({ page }) => {
  const server = seeded();
  await openAdmin(page, server);
  await loggedIn(page);
  await page.locator('.dance-item').getByRole('button', { name: 'Ajustar foto' }).click();
  await page.locator('#edAngle').fill('30');
  await expect(page.locator('#vAngle')).toHaveText('+30°');
  // a foto de teste tem uma cor só: se não sobrou canto vazio (branco), os cantos têm a cor do centro
  // (a referência fica fora das linhas da grade de alinhamento, que aparece enquanto o ângulo muda)
  await expect.poll(() => page.locator('#edStage').evaluate(cv => {
    const x = cv.getContext('2d'), px = (a, b) => Array.from(x.getImageData(a, b, 1, 1).data).join();
    const ref = px(Math.round(cv.width * 0.42), Math.round(cv.height * 0.42));
    return [px(1, 1), px(cv.width - 2, 1), px(1, cv.height - 2), px(cv.width - 2, cv.height - 2)].every(p => p === ref);
  })).toBe(true);
  await page.click('#edAngle0');
  await expect(page.locator('#vAngle')).toHaveText('0°');
  await page.locator('#edAngle').fill('-12.5');
  await expect(page.locator('#vAngle')).toHaveText('−12,5°');
  await page.click('#edSave');
  await expect(page.locator('#dlgEditor')).not.toHaveAttribute('open', '');
  expect(server.state().dances[0].photo).toMatch(/\.jpg$/);
});

test('cor e luz: controles finos, ajustes prontos e redefinir', async ({ page }) => {
  const server = seeded();
  await openAdmin(page, server);
  await loggedIn(page);
  await page.locator('.dance-item').getByRole('button', { name: 'Ajustar foto' }).click();
  for (const k of ['bright', 'contrast', 'high', 'shadow', 'sat', 'vib', 'temp', 'tint']) await expect(page.locator('#ed-' + k)).toBeVisible();
  const center = () => page.locator('#edStage').evaluate(cv => Array.from(cv.getContext('2d').getImageData(cv.width >> 1, cv.height >> 1, 1, 1).data).slice(0, 3));
  const before = await center();

  await page.locator('#ed-temp').fill('80');                 // mais quente: mais vermelho, menos azul
  await expect(page.locator('#v-temp')).toHaveText('+80');
  await expect.poll(async () => { const c = await center(); return c[0] - before[0] > 0 || c[2] - before[2] < 0; }).toBe(true);

  await page.click('[data-preset=bw]');                       // preto e branco: r = g = b
  await expect(page.locator('[data-preset=bw]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#v-sat')).toHaveText('0%');
  await expect.poll(async () => { const [r, g, b] = await center(); return Math.max(r, g, b) - Math.min(r, g, b) <= 2; }).toBe(true);

  await page.click('#edColorReset');
  await expect(page.locator('#v-sat')).toHaveText('100%');
  await expect(page.locator('#v-temp')).toHaveText('0');
  await expect(page.locator('#edColorReset')).toBeDisabled();
  await expect.poll(center).toEqual(before);

  await page.click('[data-preset=auto]');
  await expect(page.locator('[data-preset=auto]')).toHaveAttribute('aria-pressed', 'true');
  await page.click('#edSave');
  await expect(page.locator('#dlgEditor')).not.toHaveAttribute('open', '');
});
