const test = require('node:test'), assert = require('node:assert/strict'), load = require('./fake-google');

function ready() {
  const g = load(); g.ctx.setup();
  g.setKey('Settings', 'Site password', 'go'); g.setKey('Settings', 'Organizer email', 'me@example.com');
  g.setKey('Settings', 'Venmo', '@secret-handle');
  g.board = () => { g.ctx.rebuildBoard(); return g.post({ action: 'board', password: 'go' }).board; };
  g.claim = (squares, extra) => g.post({ action: 'claim', password: 'go', requestId: 'r' + Math.random(), squares, first: 'Max', last: 'Müller', email: 'max@example.com', phone: '+49 170 123', method: 'Venmo', currency: 'USD', lang: 'en', ...extra });
  g.manual = (row, sq, first, last, o = {}) => { const s = g.sheets.Manual; s.set(row, 1, sq); s.set(row, 2, first); s.set(row, 3, last); s.set(row, 4, o.email || 'x@example.com'); s.set(row, 8, o.type || ''); s.set(row, 9, !!o.paid); s.set(row, 10, !!o.released); };
  return g;
}
const all = [...'ABCDEFGHIJ'].flatMap(r => [...'ABCDEFGHIJ'].map(c => r + c));

test('password is required, and an unset password keeps the site off', () => {
  const g = ready();
  assert.deepEqual(g.post({ action: 'board', password: 'no' }), { ok: false, error: 'password' });
  assert.equal(g.post({ action: 'claim', squares: ['AA'] }).error, 'password');
  g.setKey('Settings', 'Site password', '');
  assert.equal(g.post({ action: 'board', password: '' }).error, 'setup');
  assert.equal(g.post('not json').error, 'server');
});

test('a claim reserves squares, is saved with contact details and sends an email', () => {
  const g = ready(), r = g.claim(['AA', 'BC']);
  assert.equal(r.ok, true); assert.equal(r.total, 40); assert.equal(r.emailSent, true);
  assert.deepEqual(r.board.squares.AA, { name: 'Max M.', status: 'reserved' });
  assert.equal(g.sheets.Responses.get(2, 6), 'max@example.com');
  assert.equal(g.sheets.Responses.get(3, 3), 'BC');
  assert.match(g.mails[0].body, /@secret-handle/); assert.equal(g.mails[0].options.bcc, 'me@example.com');
});

test('nothing private reaches the website', () => {
  const g = ready(); g.claim(['AA']); g.manual(2, 'BB', 'Anna Schmidt', '');
  const text = JSON.stringify(g.board());
  for (const s of ['example.com', '170', 'Müller', 'Schmidt', 'secret-handle', '"go"']) assert.ok(!text.includes(s), s);
  assert.match(text, /Anna S\./);
});

test('occupied squares are refused as a whole; retries do not double-claim', () => {
  const g = ready(); g.claim(['AA'], { requestId: 'same' });
  const r = g.claim(['AA', 'AB']); assert.equal(r.error, 'taken'); assert.deepEqual(r.taken, ['AA']);
  assert.equal(r.board.squares.AB, undefined);
  assert.equal(g.claim(['AA'], { requestId: 'same' }).ok, true);
  assert.equal(g.board().taken, 1); assert.equal(g.mails.length, 1);
});

test('bad input is refused', () => {
  const g = ready();
  assert.equal(g.claim([]).error, 'squares'); assert.equal(g.claim(all.slice(0, 11)).error, 'squares');
  assert.equal(g.claim(['ZZ']).error, 'squares'); assert.equal(g.claim('AA').error, 'squares');
  assert.equal(g.claim(['AA'], { email: 'a@b.c,evil@x.y' }).error, 'email');
  assert.equal(g.claim(['AA'], { method: 'Gold' }).error, 'payment'); assert.equal(g.claim(['AA'], { last: ' ' }).error, 'name');
  assert.equal(g.claim(all.slice(0, 10)).ok, true);
});

test('typed formulas stay text', () => {
  const g = ready(); g.claim(['AA'], { first: '=IMPORTXML("x")', phone: '=1+1' });
  assert.equal(g.sheets.Responses.get(2, 4), '=IMPORTXML("x")'); assert.equal(g.sheets.Board.get(2, 7), '=1+1');
});

test('manual rows, Paid and Released update the board', () => {
  const g = ready(); g.manual(2, 'aa, AB ba', 'Lena', 'Kurz'); g.manual(3, 'CC', 'Tom', 'Ott', { paid: true });
  let b = g.board(); assert.equal(b.taken, 4); assert.equal(b.squares.BA.status, 'reserved'); assert.equal(b.squares.CC.status, 'paid');
  g.sheets.Manual.set(2, 10, true); b = g.board(); assert.equal(b.taken, 1);
  assert.equal(g.claim(['AA']).ok, true);
  g.sheets.Responses.set(2, 12, true); assert.equal(g.board().squares.AA.status, 'paid');
  assert.equal(g.sheets.Responses.getLastRow(), 2);
});

test('clashes are flagged, and paid wins', () => {
  const g = ready(); g.claim(['AA']); g.manual(2, 'AA XX', 'Tom', 'Ott');
  assert.equal(g.board().squares.AA.name, 'Max M.');
  assert.match(g.sheets.Manual.get(2, 12), /AA already taken by Max M\..*Not a square: XX/);
  g.sheets.Manual.set(2, 9, true); assert.equal(g.board().squares.AA.name, 'Tom O.');
  assert.match(g.sheets.Responses.get(2, 15), /already taken/);
});

test('a failed email keeps the claim', () => {
  const g = ready(); g.failMail = true; const r = g.claim(['AA']);
  assert.equal(r.ok, true); assert.equal(r.emailSent, false); assert.equal(g.sheets.Responses.get(2, 14), 'Confirmation email failed');
});

test('German email uses the chosen currency', () => {
  const g = ready(); g.setKey('Settings', 'Bank transfer', 'IBAN X'); g.claim(['AA', 'AB'], { lang: 'de', method: 'Bank transfer', currency: 'EUR' });
  assert.match(g.mails[0].body, /€38/); assert.match(g.mails[0].body, /Banküberweisung\nIBAN X/);
});

test('claims stop at the closing date', () => {
  const g = ready(); g.setKey('Settings', 'Closing date', new Date(Date.now() - 1000));
  assert.equal(g.claim(['AA']).error, 'closed');
});

test('order is enforced and numbers are drawn once', () => {
  const g = ready(); g.manual(2, all.slice(0, 50).join(' '), 'Lena', 'Kurz', { paid: true }); g.board();
  g.ctx.drawNumbers(); g.ctx.leftoversEmpty(); assert.equal(g.board().phase, 'open');
  g.ctx.freezeBoard(); assert.equal(g.claim(['JJ']).error, 'closed');
  g.ctx.drawNumbers(); assert.equal(g.board().rowNumbers, null);
  g.ctx.leftoversDouble(); let b = g.board();
  assert.equal(b.taken, 100); assert.equal(b.paid, 50); assert.equal(b.prizePerQuarter, 125);
  g.ctx.leftoversCover(); assert.equal(g.board().paid, 50);
  g.ctx.drawNumbers(); b = g.board(); assert.equal(b.phase, 'drawn');
  assert.deepEqual([...b.rowNumbers].sort(), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  g.ctx.drawNumbers(); g.ctx.reopenBoard(); const again = g.board();
  assert.deepEqual([again.rowNumbers, again.colNumbers], [b.rowNumbers, b.colNumbers]);
});

test('covering leftovers fills the pot; freezing can release unpaid', () => {
  const g = ready(); g.manual(2, 'AA AB', 'Lena', 'Kurz', { paid: true }); g.claim(['CC']);
  g.ctx.freezeBoard(); assert.equal(g.board().taken, 2);
  g.ctx.leftoversCover(); const b = g.board(); assert.equal(b.paid, 100); assert.equal(b.prizePerQuarter, 250); assert.equal(b.squares.CC.name, 'Marlene E.');
});

test('winners use the last digit of the running totals', () => {
  const g = ready(); g.manual(2, all.join(' '), 'Lena', 'Kurz', { paid: true });
  g.setKey('Game', 'Status', 'Numbers drawn'); g.setKey('Game', 'Row numbers', '3 1 4 0 5 9 2 6 8 7'); g.setKey('Game', 'Column numbers', '0 1 2 3 4 5 6 7 8 9');
  g.setKey('Game', 'Q1', 0, 0); g.setKey('Game', 'Q2', 17, 14); g.setKey('Game', 'Q3', 20, '');
  const q = g.board().quarters; assert.equal(q[0].square, 'DA'); assert.equal(q[1].square, 'JE'); assert.equal(q[1].winner, 'Lena K.'); assert.equal(q[2].square, null);
  g.sheets.Manual.set(2, 10, true); assert.equal(g.board().quarters[1].winner, null);
});

test('setup can run twice without losing anything', () => {
  const g = ready(); g.claim(['AA']); g.ctx.setup(); assert.equal(g.board().taken, 1); assert.equal(g.triggers.length, 2);
});

test('the draw warns about unpaid squares and can be called off', () => {
  const g = ready(); g.claim(['AA']); g.setKey('Game', 'Status', 'Frozen'); g.ctx.leftoversEmpty();
  g.answer = false; g.ctx.drawNumbers();
  assert.match(g.alerts.at(-1), /1 row\(s\) are still unpaid/); assert.equal(g.board().phase, 'frozen');
});

test('the English and German pages are the same page apart from their language', () => {
  const fs = require('fs'), read = l => fs.readFileSync(require('path').join(__dirname, '../docs', l, 'index.html'), 'utf8');
  assert.match(read('en'), /<html lang="en">/); assert.match(read('de'), /<html lang="de">/);
  assert.equal(read('de').replace('<html lang="de">', '<html lang="en">'), read('en'));
});
