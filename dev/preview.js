// Local preview: the real site and the real Code.gs on a pretend Sheet with sample data.
// Usage: dev/node.sh dev/preview.js [open|drawn|live]     Password: test
// "live" uses docs/config.js, so claims go to the real Sheet and send real emails.
const http = require('http'), fs = require('fs'), path = require('path');
const g = require('./fake-google')(), root = path.join(__dirname, '../docs');
g.ctx.setup(); g.setKey('Settings', 'Site password', 'test');
const people = [['Anna', 'Schmidt', 'AC AD', 1], ['Jonas', 'Weber', 'BE', 0], ['Priya', 'Nair', 'CF CG DH', 1], ['Sam', 'Ortiz', 'FA', 0], ['Katharina', 'Vogel', 'GG HH', 1], ['Leo', 'Brown', 'IJ JB', 0]];
people.forEach(([f, l, sq, paid], i) => { [[1, sq], [2, f], [3, l], [4, 'sample@example.com'], [9, !!paid]].forEach(([c, v]) => g.sheets.Manual.set(i + 2, c, v)); });
if (process.argv[2] === 'drawn') {
  g.ctx.rebuildBoard(); g.answer = false; g.setKey('Game', 'Status', 'Frozen'); g.answer = true; g.ctx.leftoversCover(); g.ctx.drawNumbers();
  g.setKey('Game', 'Q1', 7, 3); g.setKey('Game', 'Q2', 17, 14);
}
g.ctx.rebuildBoard();
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.jpg': 'image/jpeg' };
const port = Number(process.env.PORT) || 4173;
http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x').pathname;
  if (req.method === 'POST' && url === '/api') {
    let body = ''; req.on('data', d => { body += d; }).on('end', () => { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(g.post(body))); }); return;
  }
  if (url === '/config.js' && process.argv[2] !== 'live') { res.setHeader('Content-Type', 'text/javascript'); return res.end("window.SQUARES_API = '/api';"); }
  const file = path.join(root, path.normalize(url.endsWith('/') ? url + 'index.html' : url));
  if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.statusCode = 404; return res.end(); }
  res.setHeader('Content-Type', types[path.extname(file)] || 'text/plain'); res.end(fs.readFileSync(file));
}).listen(port, '127.0.0.1', () => console.log('Preview: http://localhost:' + port + '/en/  or  /de/' + (process.argv[2] === 'live' ? '  (LIVE: your real Sheet and password)' : '  (password: test)')));
