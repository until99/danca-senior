// Substitui o supabase.js nos testes. Cada chamada vai para window.__srv, uma função
// exposta pelo Playwright que guarda os dados no processo do teste. Assim dois
// "aparelhos" (contextos do navegador) conversam com o mesmo servidor falso.
(() => {
  const call = (op, args) => window.__srv(op, args || {});
  const toB64 = (blob) => new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result).split(',')[1]);
    r.onerror = rej;
    r.readAsDataURL(blob);
  });
  const fromB64 = (b64, type) => {
    const bin = atob(b64), arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return new Blob([arr], { type });
  };
  window.supabase = {
    createClient(url, key) {
      let session = null;
      return {
        auth: {
          async getSession() { return { data: { session } }; },
          async signInWithPassword(cred) {
            const r = await call('signIn', cred);
            if (r.error) return { data: {}, error: r.error };
            session = { user: { email: cred.email } };
            return { data: { session }, error: null };
          },
          async signOut() { session = null; return { error: null }; },
        },
        from(table) {
          return {
            select() {
              return {
                eq(col, val) {
                  return { maybeSingle: () => call('select', { table, id: val }) };
                },
              };
            },
            upsert: (row) => call('upsert', { table, row }),
          };
        },
        storage: {
          from(bucket) {
            return {
              list: (prefix, opts) => call('list', { bucket, opts }),
              async upload(name, blob, opts) {
                return call('upload', { bucket, name, data: await toB64(blob), type: (opts && opts.contentType) || blob.type });
              },
              createSignedUrls: (paths, expiresIn) => call('signedUrls', { bucket, paths }),
              async download(name) {
                const r = await call('download', { bucket, name });
                if (r.error) return { data: null, error: r.error };
                return { data: fromB64(r.data, r.type), error: null };
              },
            };
          },
        },
      };
    },
  };
})();
