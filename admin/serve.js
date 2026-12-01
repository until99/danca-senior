// Abre o site de gerenciamento no computador: npm run admin  →  http://localhost:4400/admin/
// Serve só a pasta admin/ e os dois arquivos do app que ele usa (nunca o sync-config.js).
const http = require('http');
const fs = require('fs');
const path = require('path');

const repo = path.join(__dirname, '..');
const port = Number(process.env.PORT || 4400);
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml' };
const allowed = (url) => url.startsWith('/admin/') || url === '/www/supabase.js' || url === '/www/index.html';

http.createServer((req, res) => {
  let url = decodeURIComponent(req.url.split('?')[0]);
  if (url === '/' || url === '/admin') { res.writeHead(302, { Location: '/admin/' }); return res.end(); }
  if (url.endsWith('/')) url += 'index.html';
  const file = path.normalize(path.join(repo, url));
  if (!allowed(url) || !file.startsWith(repo)) { res.writeHead(404); return res.end('not found'); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end('not found'); }
    res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(data);
  });
}).listen(port, () => console.log('Gerenciador aberto em http://localhost:' + port + '/admin/'));
