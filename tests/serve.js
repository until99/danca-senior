// Servidor estático mínimo para os testes: / é o app (www/), /admin/ é o site de gerenciamento
// e /www/... aponta para o app (o site lê o visual do app de lá).
const http = require('http');
const fs = require('fs');
const path = require('path');

const repo = path.join(__dirname, '..');
const www = path.join(repo, 'www');
const port = Number(process.env.PORT || 4321);
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml' };

http.createServer((req, res) => {
  let url = decodeURIComponent(req.url.split('?')[0]);
  if (url.endsWith('/')) url += 'index.html';
  const isRepoPath = url.startsWith('/admin/') || url.startsWith('/www/');
  const root = isRepoPath ? repo : www;
  const file = path.normalize(path.join(root, url));
  if (!file.startsWith(root)) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end('not found'); }
    res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' });
    res.end(data);
  });
}).listen(port, () => console.log('servindo www/ em http://localhost:' + port));
