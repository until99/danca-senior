// Simula o Capacitor como se o app estivesse rodando no Android.
// Preferences e Filesystem guardam tudo no localStorage, então sobrevivem a um reload
// (igual a fechar e abrir o app) e ficam separados entre "aparelhos" (contextos do navegador).
(() => {
  const ls = window.localStorage;
  const listeners = {};
  const mime = (p) => {
    const e = (p.split('.').pop() || '').toLowerCase();
    return ({ jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', mp3: 'audio/mpeg', m4a: 'audio/mp4', wav: 'audio/wav' })[e] || 'application/octet-stream';
  };
  const fsKey = (path) => 'fs:' + path;
  window.Capacitor = {
    isNativePlatform: () => true,
    convertFileSrc: (uri) => {
      const path = uri.replace('mock://', '');
      const b64 = ls.getItem(fsKey(path));
      return b64 == null ? '' : 'data:' + mime(path) + ';base64,' + b64;
    },
    Plugins: {
      Preferences: {
        async get({ key }) { return { value: ls.getItem('pref:' + key) }; },
        async set({ key, value }) { ls.setItem('pref:' + key, value); },
      },
      Filesystem: {
        async writeFile({ path, data }) { ls.setItem(fsKey(path), data); return { uri: 'mock://' + path }; },
        async readFile({ path }) {
          const d = ls.getItem(fsKey(path));
          if (d == null) throw new Error('File does not exist');
          return { data: d };
        },
        async deleteFile({ path }) { ls.removeItem(fsKey(path)); },
        async getUri({ path }) { return { uri: 'mock://' + path }; },
      },
      App: {
        addListener(name, cb) { (listeners[name] = listeners[name] || []).push(cb); return { remove() {} }; },
        exitApp() { window.__exited = true; },
      },
    },
  };
  // usado pelos testes para simular eventos do Android (voltar ao app, botão Voltar)
  window.__capEmit = (name, data) => (listeners[name] || []).forEach(cb => cb(data));
  window.__fsFiles = () => Object.keys(ls).filter(k => k.startsWith('fs:')).map(k => k.slice(3));
})();
