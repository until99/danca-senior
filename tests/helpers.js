const path = require('path');
const fs = require('fs');
const { expect } = require('@playwright/test');

const CAP_MOCK = fs.readFileSync(path.join(__dirname, 'mocks', 'capacitor.js'), 'utf8');
const SUPA_MOCK = fs.readFileSync(path.join(__dirname, 'mocks', 'supabase.js'), 'utf8');

// PNG 1x1 e um "mp3" de poucos bytes: o app só confere tipo/extensão e guarda os bytes.
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
// senha inventada, só existe no servidor falso dos testes
const TEST_PW = 'senha-de-teste';
const MP3 = Buffer.from('SUQzBAAAAAAAI1RTU0UAAAAPAAADTGF2ZjU4Ljc2LjEwMAAAAAAAAAAAAAAA', 'base64');
const photo = (name = 'foto.png') => ({ name, mimeType: 'image/png', buffer: PNG });
const song = (name = 'musica.mp3') => ({ name, mimeType: 'audio/mpeg', buffer: MP3 });

// WAV válido (silêncio) com a duração pedida, para o navegador conseguir ler o tempo da música
function wav(seconds, name = 'musica-' + seconds + 's.wav') {
  const rate = 8000, samples = Math.round(rate * seconds), data = samples; // 8 bits, mono
  const b = Buffer.alloc(44 + data);
  b.write('RIFF', 0); b.writeUInt32LE(36 + data, 4); b.write('WAVE', 8);
  b.write('fmt ', 12); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate, 28); b.writeUInt16LE(1, 32); b.writeUInt16LE(8, 34);
  b.write('data', 36); b.writeUInt32LE(data, 40); b.fill(128, 44);
  return { name, mimeType: 'audio/wav', buffer: b };
}

// Servidor Supabase falso, guardado no processo do teste e compartilhado entre aparelhos.
class FakeSupabase {
  constructor() {
    this.password = TEST_PW;
    this.rows = {};          // app_state: id -> { id, data, updated_at }
    this.files = {};         // nome -> { data(base64), type }
    this.online = true;
    this.downloadDelay = 0;  // ms, para simular internet lenta
    this.calls = [];
  }
  async handle(op, a) {
    this.calls.push(op);
    if (!this.online) return { data: null, error: { message: 'Failed to fetch' } };
    switch (op) {
      case 'signIn':
        return a.password === this.password ? { error: null } : { error: { message: 'Invalid login credentials', status: 400 } };
      case 'select':
        return { data: this.rows[a.id] ? { data: this.rows[a.id].data } : null, error: null };
      case 'upsert':
        this.rows[a.row.id] = JSON.parse(JSON.stringify(a.row));
        return { data: null, error: null };
      case 'list': {
        const all = Object.keys(this.files).map(name => ({ name }));
        const off = (a.opts && a.opts.offset) || 0, lim = (a.opts && a.opts.limit) || 100;
        return { data: all.slice(off, off + lim), error: null };
      }
      case 'upload':
        this.files[a.name] = { data: a.data, type: a.type };
        return { data: { path: a.name }, error: null };
      case 'signedUrls':   // no Supabase de verdade é um link temporário; aqui, o próprio arquivo
        return {
          data: a.paths.map(p => this.files[p]
            ? { path: p, signedUrl: 'data:' + this.files[p].type + ';base64,' + this.files[p].data, error: null }
            : { path: p, signedUrl: null, error: 'Object not found' }),
          error: null,
        };
      case 'download':
        if (this.downloadDelay) await new Promise(r => setTimeout(r, this.downloadDelay));
        if (!this.files[a.name]) return { data: null, error: { message: 'Object not found' } };
        return { data: this.files[a.name].data, type: this.files[a.name].type, error: null };
    }
    return { data: null, error: { message: 'op desconhecida ' + op } };
  }
  state() { return this.rows.main && this.rows.main.data; }
}

/**
 * Abre o app.
 * native: simula o Android (com armazenamento). server: liga a sincronização com o servidor falso.
 */
async function openApp(page, { native = true, server = null, password } = {}) {
  if (native) await page.addInitScript(CAP_MOCK);
  await page.route('**/supabase.js', r => r.fulfill({ contentType: 'text/javascript', body: SUPA_MOCK }));
  const pass = password !== undefined ? password : (server ? server.password : '');
  const cfg = `window.SYNC_CONFIG = { url: 'https://teste.supabase.co', key: 'sb_publishable_teste', email: 'teste@teste.com', password: ${JSON.stringify(pass)} };`;
  await page.route('**/sync-config.js', r => r.fulfill({ contentType: 'text/javascript', body: cfg }));
  if (server) await page.exposeFunction('__srv', (op, args) => server.handle(op, args));
  await page.goto('/');
  await expect(page.locator('#albumsEmpty, #albumGrid .card').first()).toBeVisible();
}

async function createAlbum(page, name) {
  await page.click('#btnNewAlbum');
  await page.fill('#formAlbum [name=name]', name);
  await page.click('#formAlbum button:not([type=button])');
  await expect(page.locator('#pageTitle')).toHaveText(name);
}

async function openAlbum(page, name) {
  await page.locator('#albumGrid .card', { hasText: name }).click();
  await expect(page.locator('#pageTitle')).toHaveText(name);
}

// cria uma dança no álbum aberto, seguindo os 3 passos
async function createDance(page, name, audio = song()) {
  await page.click('#btnNewDance');
  await page.fill('#formDance [name=name]', name);
  await page.click('#dNext');
  await page.setInputFiles('#formDance [name=photo]', photo());
  await page.click('#dNext');
  await page.setInputFiles('#formDance [name=audio]', audio);
  await page.click('#dNext');
  await expect(page.locator('#ovDance')).not.toHaveClass(/\bon\b/);
}

const columns = (page, sel) => page.$eval(sel, el => getComputedStyle(el).gridTemplateColumns.split(' ').filter(Boolean).length);

module.exports = { FakeSupabase, openApp, createAlbum, openAlbum, createDance, columns, photo, song, wav };
