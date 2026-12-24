/**
 * Super Bowl Squares: the Google Sheet side.
 *
 * Responses  claims made on the website (one row per square)
 * Manual     claims you type in yourself (several squares per row are fine)
 * Board      the two combined; rebuilt automatically, and what the website reads
 * Game       freeze status, numbers, teams and scores
 * Settings   password, prices, payment details
 *
 * Run setup() once from the editor. After that use the "Squares" menu in the Sheet.
 */

var LETTERS = 'ABCDEFGHIJ';
var MAX_PER_REQUEST = 10;
var OVERDUE_DAYS = 5;
var CACHE_KEY = 'public-state';

var RESPONSE_COLS = ['Timestamp', 'Request ID', 'Square', 'First name', 'Last name', 'Email', 'Phone',
  'Payment method', 'Currency', 'Amount', 'Language', 'Paid', 'Released', 'Notes', 'Check'];
var MANUAL_COLS = ['Square', 'First name', 'Last name', 'Email', 'Phone', 'Payment method', 'Currency',
  'Type', 'Paid', 'Released', 'Notes', 'Check'];
var BOARD_COLS = ['Square', 'Status', 'Shown as', 'First name', 'Last name', 'Email', 'Phone',
  'Payment method', 'Currency', 'Source', 'Type'];

var METHODS = ['Venmo', 'Zelle', 'PayPal', 'Cash', 'Bank transfer'];
var CURRENCIES = ['USD', 'EUR', 'CAD'];
var MANUAL_ROWS = 200;

// ---------------------------------------------------------------- pure logic

function allSquares_() {
  var out = [];
  for (var r = 0; r < 10; r++) for (var c = 0; c < 10; c++) out.push(LETTERS[r] + LETTERS[c]);
  return out;
}

/** "aa, AB BA" -> {squares: ['AA','AB','BA'], invalid: []} */
function parseSquares_(text) {
  var squares = [], invalid = [];
  String(text == null ? '' : text).toUpperCase().split(/[^A-Z0-9]+/).forEach(function (part) {
    if (!part) return;
    if (!/^[A-J]{2}$/.test(part)) invalid.push(part);
    else if (squares.indexOf(part) < 0) squares.push(part);
  });
  return { squares: squares, invalid: invalid };
}

/** First word of the first name plus last initial, even if a full name was typed in one cell. */
function publicName_(first, last) {
  var f = String(first || '').trim().split(/\s+/).filter(String);
  var l = String(last || '').trim();
  if (!l && f.length > 1) l = f[f.length - 1];
  if (!f.length) return l ? Array.from(l)[0].toUpperCase() + '.' : 'Reserved';
  return f[0] + (l ? ' ' + Array.from(l)[0].toUpperCase() + '.' : '');
}

/**
 * Decides who holds each square. Paid claims win, then website claims, then manual ones;
 * earlier rows first. Losing claims get a warning in their Check column.
 */
function resolveBoard_(claims) {
  var ordered = claims.map(function (c, i) { return { c: c, i: i }; }).sort(function (a, b) {
    return (b.c.paid - a.c.paid) ||
      ((a.c.source === 'Manual') - (b.c.source === 'Manual')) || (a.i - b.i);
  });
  var holders = {};
  ordered.forEach(function (o) {
    var c = o.c, problems = [];
    c.squares.forEach(function (sq) {
      if (holders[sq]) problems.push(sq + ' already taken by ' +
        publicName_(holders[sq].first, holders[sq].last) + ' (' + holders[sq].source + ' row ' + holders[sq].row + ')');
      else holders[sq] = c;
    });
    if (c.invalid.length) problems.push('Not a square: ' + c.invalid.join(', '));
    if (!c.first && !c.last) problems.push('Name missing');
    if (!c.email && !c.phone) problems.push('Contact missing');
    c.check = problems.length ? '⚠ ' + problems.join('; ') : 'OK';
  });
  return holders;
}

function validateClaim_(req) {
  function clean(v, max) { return String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, max); }
  var parsed = parseSquares_(Array.isArray(req.squares) ? req.squares.join(' ') : '');
  var claim = {
    id: clean(req.requestId, 60), squares: parsed.squares,
    first: clean(req.first, 40), last: clean(req.last, 40),
    email: clean(req.email, 120), phone: clean(req.phone, 40),
    method: clean(req.method, 20), currency: clean(req.currency, 3),
    lang: req.lang === 'de' ? 'de' : 'en'
  };
  if (!claim.squares.length || claim.squares.length > MAX_PER_REQUEST || parsed.invalid.length) return { error: 'squares' };
  if (!claim.id || !claim.first || !claim.last) return { error: 'name' };
  if (!/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(claim.email)) return { error: 'email' };
  if (METHODS.indexOf(claim.method) < 0 || CURRENCIES.indexOf(claim.currency) < 0) return { error: 'payment' };
  return { claim: claim };
}

/** Text a visitor typed must never be read by Sheets as a formula. */
function asText_(v) {
  v = String(v == null ? '' : v);
  return v ? "'" + v : '';
}

function shuffle_(list) {
  var a = list.slice();
  for (var i = a.length - 1; i > 0; i--) {
    var j = Math.floor(Math.random() * (i + 1)), t = a[i];
    a[i] = a[j]; a[j] = t;
  }
  return a;
}

function isScore_(v) { return v !== '' && v != null && isFinite(Number(v)) && Number(v) >= 0 && Number(v) % 1 === 0; }

/** Everything the public page may know. boardRows come from the Board tab. */
function buildPublicState_(boardRows, game, settings, now) {
  var squares = {}, paidCount = 0, taken = 0;
  boardRows.forEach(function (r) {
    if (r['Status'] === 'Open' || !r['Status']) return;
    taken++;
    var paid = r['Status'] === 'Paid';
    if (paid && r['Type'] !== 'Bonus') paidCount++;
    squares[r['Square']] = { name: String(r['Shown as']), status: paid ? 'paid' : 'reserved' };
  });
  var usd = Number(settings['Price USD']) || 0;
  var pot = paidCount * usd / 2;
  var closes = settings['Closing date'];
  var closesMs = closes instanceof Date ? closes.getTime() : null;
  var status = String(game.values['Status'] || 'Open');

  var rows = parseNumbers_(game.values['Row numbers']), cols = parseNumbers_(game.values['Column numbers']);
  var drawn = status === 'Numbers drawn' && rows && cols;
  var quarters = ['Q1', 'Q2', 'Q3', 'Final'].map(function (q) {
    var s = game.scores[q] || [], out = { label: q, row: null, col: null, square: null, winner: null };
    if (!isScore_(s[0]) || !isScore_(s[1])) return out;
    out.row = Number(s[0]); out.col = Number(s[1]);
    if (drawn) {
      out.square = LETTERS[rows.indexOf(out.row % 10)] + LETTERS[cols.indexOf(out.col % 10)];
      out.winner = squares[out.square] ? squares[out.square].name : null;
    }
    return out;
  });

  return {
    squares: squares, taken: taken, paid: paidCount,
    claimsOpen: status === 'Open' && taken < 100 && (closesMs === null || now < closesMs),
    phase: drawn ? 'drawn' : (status === 'Open' ? 'open' : 'frozen'),
    closes: closesMs,
    prices: { USD: usd, EUR: Number(settings['Price EUR']) || 0, CAD: Number(settings['Price CAD']) || 0 },
    prizePerQuarter: pot / 4, maxPrizePerQuarter: 100 * usd / 8,
    teams: { row: String(game.values['Row team'] || ''), col: String(game.values['Column team'] || '') },
    rowNumbers: drawn ? rows : null, colNumbers: drawn ? cols : null, quarters: quarters,
    fundraiser: { raised: Number(settings['Fundraiser raised']) || 0, goal: Number(settings['Fundraiser goal']) || 0 }
  };
}

function parseNumbers_(text) {
  var n = String(text == null ? '' : text).split(/\D+/).filter(String).map(Number);
  return n.slice().sort().join('') === '0123456789' ? n : null;
}

function money_(amount, currency) {
  var n = amount % 1 ? amount.toFixed(2) : String(amount);
  return currency === 'EUR' ? '€' + n : (currency === 'CAD' ? 'CA$' : 'US$') + n;
}

function confirmationEmail_(claim, total, details) {
  var list = claim.squares.join(', '), sum = money_(total, claim.currency), ref = 'Squares ' + claim.squares.join(' ');
  if (claim.lang === 'de') {
    var method = { 'Cash': 'Bar', 'Bank transfer': 'Banküberweisung' }[claim.method] || claim.method;
    return {
      subject: 'Deine Super-Bowl-Squares: ' + list,
      body: 'Hallo ' + claim.first + ',\n\ndanke fürs Mitmachen! Diese Felder sind für dich reserviert: ' + list +
        '\n\nBetrag: ' + sum + '\nZahlungsart: ' + method + '\n' +
        (details || 'Die Zahlungsdetails schicke ich dir separat.') + '\nVerwendungszweck: ' + ref +
        '\n\nSobald deine Zahlung da ist, erscheinen deine Felder als bezahlt. Unbezahlte Felder kann ich wieder freigeben.' +
        '\n\nDie Hälfte der Einnahmen geht an meine Spendenaktion für die TargetCancer Foundation, die andere Hälfte an die Gewinner.' +
        '\n\nFragen? Antworte einfach auf diese E-Mail.\n\nMarlene'
    };
  }
  return {
    subject: 'Your Super Bowl squares: ' + list,
    body: 'Hi ' + claim.first + ',\n\nThank you for joining in! These squares are reserved for you: ' + list +
      '\n\nAmount: ' + sum + '\nPayment method: ' + claim.method + '\n' +
      (details || 'I will send you the payment details separately.') + '\nPayment note: ' + ref +
      '\n\nYour squares will show as paid once your payment arrives. I may release squares that stay unpaid.' +
      '\n\nHalf of the money goes to my fundraiser for TargetCancer Foundation and half goes to the winners.' +
      '\n\nQuestions? Just reply to this email.\n\nMarlene'
  };
}

// ---------------------------------------------------------------- sheet access

function sheet_(name) {
  var s = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name);
  if (!s) throw new Error('Missing tab "' + name + '". Run setup() first.');
  return s;
}

/** Rows as objects keyed by header, each with its sheet row number in _row. */
function readTable_(name) {
  var values = sheet_(name).getDataRange().getValues(), head = values[0];
  return values.slice(1).map(function (v, i) {
    var o = { _row: i + 2 };
    head.forEach(function (h, c) { o[h] = v[c]; });
    return o;
  });
}

function readSettings_() {
  var out = {};
  sheet_('Settings').getDataRange().getValues().forEach(function (r) { out[r[0]] = r[1]; });
  return out;
}

function readGame_() {
  var game = { values: {}, scores: {} };
  sheet_('Game').getDataRange().getValues().forEach(function (r) {
    if (['Q1', 'Q2', 'Q3', 'Final'].indexOf(r[0]) >= 0) game.scores[r[0]] = [r[1], r[2]];
    else game.values[r[0]] = r[1];
  });
  return game;
}

function setGame_(key, value) {
  var s = sheet_('Game'), rows = s.getDataRange().getValues();
  for (var i = 0; i < rows.length; i++) if (rows[i][0] === key) { s.getRange(i + 1, 2).setValue(value); return; }
  throw new Error('Game tab has no "' + key + '" row.');
}

function readClaims_() {
  var claims = [];
  ['Responses', 'Manual'].forEach(function (source) {
    readTable_(source).forEach(function (r) {
      if (String(r['Square']).trim() === '' || r['Released'] === true) return;
      var p = parseSquares_(r['Square']);
      claims.push({
        source: source, row: r._row, squares: p.squares, invalid: p.invalid,
        first: String(r['First name']).trim(), last: String(r['Last name']).trim(),
        email: String(r['Email']).trim(), phone: String(r['Phone']).trim(),
        method: r['Payment method'], currency: r['Currency'],
        type: r['Type'] || 'Regular', paid: r['Paid'] === true
      });
    });
  });
  return claims;
}

function appendRows_(name, cols, objects) {
  var s = sheet_(name), sq = cols.indexOf('Square');
  var values = s.getDataRange().getValues(), start = values.length + 1;
  // Manual has prepared empty rows, so continue after the last row that names a square.
  while (start > 2 && String(values[start - 2][sq]).trim() === '') start--;
  var missing = start + objects.length - 1 - s.getMaxRows();
  if (missing > 0) s.insertRowsAfter(s.getMaxRows(), missing);
  s.getRange(start, 1, objects.length, cols.length).setValues(objects.map(function (o) {
    return cols.map(function (c) { return o[c] === undefined ? '' : o[c]; });
  }));
  ['Paid', 'Released'].forEach(function (c) {
    s.getRange(start, cols.indexOf(c) + 1, objects.length, 1).insertCheckboxes();
  });
  return start;
}

/** Rebuilds the Board tab and the Check columns. Call while holding the lock. */
function syncBoard_() {
  var claims = readClaims_(), holders = resolveBoard_(claims);
  var rows = allSquares_().map(function (sq) {
    var c = holders[sq];
    if (!c) return [sq, 'Open', '', '', '', '', '', '', '', '', ''];
    return [sq, c.paid ? 'Paid' : 'Reserved', asText_(publicName_(c.first, c.last)), asText_(c.first), asText_(c.last),
      asText_(c.email), asText_(c.phone), c.method, c.currency, c.source + ' row ' + c.row, c.type];
  });
  sheet_('Board').getRange(2, 1, 100, BOARD_COLS.length).setValues(rows);

  [['Responses', RESPONSE_COLS], ['Manual', MANUAL_COLS]].forEach(function (t) {
    var s = sheet_(t[0]), n = s.getLastRow() - 1;
    if (n < 1) return;
    var checks = [];
    for (var i = 0; i < n; i++) checks.push(['']);
    claims.forEach(function (c) { if (c.source === t[0]) checks[c.row - 2][0] = c.check; });
    s.getRange(2, t[1].indexOf('Check') + 1, n, 1).setValues(checks);
  });
  SpreadsheetApp.flush();
  CacheService.getScriptCache().remove(CACHE_KEY);
  return holders;
}

function withLock_(fn) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try { return fn(); } finally { lock.releaseLock(); }
}

function rebuildBoard() { withLock_(syncBoard_); }

/** Installed by setup(). */
function onSheetEdit(e) {
  if (e && e.range && e.range.getSheet().getName() === 'Board') return;
  rebuildBoard();
}

/** Deleting or inserting rows does not fire an edit event, so it is handled here. */
function onSheetChange(e) {
  if (e && e.changeType !== 'EDIT' && e.changeType !== 'FORMAT') rebuildBoard();
}

// ---------------------------------------------------------------- web API

function doGet() {
  return ContentService.createTextOutput('Super Bowl Squares is running.');
}

function doPost(e) {
  var out;
  try { out = handle_(JSON.parse(e.postData.contents)); }
  catch (err) { console.error(err && err.stack || err); out = { ok: false, error: 'server' }; }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

function handle_(req) {
  var settings = readSettings_(), password = String(settings['Site password'] || '').trim();
  if (!password) return { ok: false, error: 'setup' };
  if (String(req.password || '').trim() !== password) return { ok: false, error: 'password' };
  if (req.action === 'board') return { ok: true, board: publicState_(settings) };
  if (req.action === 'claim') return claim_(req, settings);
  return { ok: false, error: 'server' };
}

function publicState_(settings) {
  var cache = CacheService.getScriptCache(), hit = cache.get(CACHE_KEY);
  if (hit) return JSON.parse(hit);
  var state = buildPublicState_(readTable_('Board'), readGame_(), settings, Date.now());
  cache.put(CACHE_KEY, JSON.stringify(state), 20);
  return state;
}

function claim_(req, settings) {
  var v = validateClaim_(req);
  if (v.error) return { ok: false, error: v.error };
  var claim = v.claim, price = Number(settings['Price ' + claim.currency]) || 0, total = price * claim.squares.length;
  var firstRow;

  var early = withLock_(function () {
    // A retry after a dropped connection must not fail or claim twice.
    var repeat = readTable_('Responses').some(function (r) { return String(r['Request ID']) === claim.id; });
    if (repeat) return { ok: true, squares: claim.squares, total: total, currency: claim.currency, emailSent: true, board: publicState_(settings) };

    var holders = syncBoard_();
    if (!buildPublicState_(readTable_('Board'), readGame_(), settings, Date.now()).claimsOpen) {
      return { ok: false, error: 'closed', board: publicState_(settings) };
    }
    var taken = claim.squares.filter(function (s) { return holders[s]; });
    if (taken.length) return { ok: false, error: 'taken', taken: taken, board: publicState_(settings) };

    var now = new Date();
    firstRow = appendRows_('Responses', RESPONSE_COLS, claim.squares.map(function (sq) {
      return {
        'Timestamp': now, 'Request ID': asText_(claim.id), 'Square': sq,
        'First name': asText_(claim.first), 'Last name': asText_(claim.last),
        'Email': asText_(claim.email), 'Phone': asText_(claim.phone),
        'Payment method': claim.method, 'Currency': claim.currency, 'Amount': price,
        'Language': claim.lang, 'Paid': false, 'Released': false
      };
    }));
    syncBoard_();
    return null;
  });
  if (early) return early;

  // The claim is saved by now, so an email problem must not undo it.
  var emailSent = false;
  try {
    var mail = confirmationEmail_(claim, total, String(settings[claim.method] || '').trim());
    var organizer = String(settings['Organizer email'] || '').trim();
    var options = { name: 'Marlene - Super Bowl Squares' };
    if (organizer) { options.bcc = organizer; options.replyTo = organizer; }
    MailApp.sendEmail(claim.email, mail.subject, mail.body, options);
    emailSent = true;
  } catch (err) {
    console.error(err && err.stack || err);
    sheet_('Responses').getRange(firstRow, RESPONSE_COLS.indexOf('Notes') + 1).setValue('Confirmation email failed');
  }
  return { ok: true, squares: claim.squares, total: total, currency: claim.currency, emailSent: emailSent, board: publicState_(settings) };
}

// ---------------------------------------------------------------- menu

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Squares')
    .addItem('1. Freeze board (stop claims)', 'freezeBoard')
    .addItem('2a. Leftovers: double up (exactly 50 sold)', 'leftoversDouble')
    .addItem('2b. Leftovers: I cover the rest', 'leftoversCover')
    .addItem('2c. Leftovers: leave empty', 'leftoversEmpty')
    .addItem('3. Draw the numbers', 'drawNumbers')
    .addSeparator()
    .addItem('Reopen board (before the draw only)', 'reopenBoard')
    .addItem('Rebuild board', 'rebuildBoard')
    .addToUi();
}

function say_(text) { SpreadsheetApp.getUi().alert(text); }
function ask_(text) {
  var ui = SpreadsheetApp.getUi();
  return ui.alert(text, ui.ButtonSet.YES_NO) === ui.Button.YES;
}
function status_() { return String(readGame_().values['Status']); }

function freezeBoard() {
  if (status_() !== 'Open') return say_('The board is already frozen.');
  if (!ask_('Stop new claims on the website now?')) return;
  withLock_(function () { setGame_('Status', 'Frozen'); syncBoard_(); });
  var unpaid = readClaims_().filter(function (c) { return !c.paid; });
  if (unpaid.length && ask_(unpaid.length + ' row(s) are still unpaid. Release those squares now?\n\nChoose No to keep them and decide one by one.')) {
    withLock_(function () {
      readClaims_().forEach(function (c) {
        if (c.paid) return;
        var cols = c.source === 'Manual' ? MANUAL_COLS : RESPONSE_COLS;
        sheet_(c.source).getRange(c.row, cols.indexOf('Released') + 1).setValue(true);
      });
      syncBoard_();
    });
  }
  say_('Claims are closed. Next: choose what happens to leftover squares (step 2), then draw the numbers (step 3).');
}

function reopenBoard() {
  if (status_() === 'Numbers drawn') return say_('The numbers are already drawn, so the board stays closed.');
  withLock_(function () { setGame_('Status', 'Open'); setGame_('Leftover plan', ''); syncBoard_(); });
  say_('The board is open again. Any double-up or covered squares are still in the Manual tab; tick Released there to undo them.');
}

/** Returns true when step 2 may run. */
function readyForLeftovers_() {
  if (status_() !== 'Frozen') { say_(status_() === 'Open' ? 'Freeze the board first (step 1).' : 'The numbers are already drawn.'); return false; }
  if (readGame_().values['Leftover plan']) { say_('You already chose: ' + readGame_().values['Leftover plan'] + '. Reopen the board to start over.'); return false; }
  return true;
}

function leftoversDouble() {
  if (!readyForLeftovers_()) return;
  var done = withLock_(function () {
    var holders = syncBoard_(), held = Object.keys(holders);
    if (held.length !== 50) return held.length;
    var open = shuffle_(allSquares_().filter(function (s) { return !holders[s]; }));
    var byClaim = {};
    held.forEach(function (sq) {
      var c = holders[sq], key = c.source + c.row;
      (byClaim[key] = byClaim[key] || { c: c, n: 0 }).n++;
    });
    appendRows_('Manual', MANUAL_COLS, Object.keys(byClaim).map(function (k) {
      var c = byClaim[k].c;
      return {
        'Square': open.splice(0, byClaim[k].n).join(', '), 'First name': asText_(c.first), 'Last name': asText_(c.last),
        'Email': asText_(c.email), 'Phone': asText_(c.phone), 'Payment method': c.method, 'Currency': c.currency,
        'Type': 'Bonus', 'Paid': c.paid, 'Released': false, 'Notes': 'Free second square'
      };
    }));
    setGame_('Leftover plan', 'Double up');
    syncBoard_();
    return 0;
  });
  say_(done ? 'Doubling up needs exactly 50 taken squares; there are ' + done + '.' : 'Everyone now has a free second square for each one they bought.');
}

function leftoversCover() {
  if (!readyForLeftovers_()) return;
  var holders = withLock_(syncBoard_);
  var open = allSquares_().filter(function (s) { return !holders[s]; });
  var cost = open.length * (Number(readSettings_()['Price USD']) || 0);
  if (!ask_('Put the ' + open.length + ' leftover squares in your name and mark them paid? You would add ' + money_(cost, 'USD') + ' yourself.')) return;
  withLock_(function () {
    if (open.length) {
      appendRows_('Manual', MANUAL_COLS, [{
        'Square': open.join(', '), 'First name': 'Marlene', 'Last name': 'E', 'Email': asText_(readSettings_()['Organizer email']),
        'Payment method': 'Cash', 'Currency': 'USD', 'Type': 'Covered', 'Paid': true, 'Released': false, 'Notes': 'Leftovers covered by organizer'
      }]);
    }
    setGame_('Leftover plan', 'Covered by organizer');
    syncBoard_();
  });
  say_('Done. All squares are taken.');
}

function leftoversEmpty() {
  if (!readyForLeftovers_()) return;
  withLock_(function () { setGame_('Leftover plan', 'Leave empty'); syncBoard_(); });
  say_('Leftover squares stay empty. If one wins, that prize goes to the fundraiser.');
}

function drawNumbers() {
  var game = readGame_();
  if (game.values['Status'] === 'Numbers drawn') return say_('The numbers were already drawn. They stay as they are.');
  if (game.values['Status'] !== 'Frozen') return say_('Freeze the board first (step 1).');
  if (!game.values['Leftover plan']) return say_('Choose what happens to leftover squares first (step 2).');
  var unpaid = readClaims_().filter(function (c) { return !c.paid; }).length;
  if (!ask_((unpaid ? 'Careful: ' + unpaid + ' row(s) are still unpaid and could win. ' : '') +
    'Draw the numbers now? This happens once and cannot be repeated.')) return;
  withLock_(function () {
    if (status_() !== 'Frozen') return;
    setGame_('Row numbers', asText_(shuffle_([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]).join(' ')));
    setGame_('Column numbers', asText_(shuffle_([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]).join(' ')));
    setGame_('Status', 'Numbers drawn');
    syncBoard_();
  });
  say_('The numbers are drawn and now show on the website.');
}

// ---------------------------------------------------------------- setup

/** Creates missing tabs and triggers. Safe to run again: existing tabs are left alone. */
function setup() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();

  function make(name, rows, widths) {
    if (ss.getSheetByName(name)) return null;
    var s = ss.insertSheet(name);
    s.getRange(1, 1, rows.length, rows[0].length).setValues(rows);
    (widths || []).forEach(function (w, i) { s.setColumnWidth(i + 1, w); });
    return s;
  }
  function header(s, n) {
    s.setFrozenRows(1);
    s.getRange(1, 1, 1, n).setFontWeight('bold').setBackground('#0d3b2e').setFontColor('#ffffff');
  }
  function list(s, col, rows, values) {
    s.getRange(2, col, rows, 1).setDataValidation(
      SpreadsheetApp.newDataValidation().requireValueInList(values, true).setAllowInvalid(true).build());
  }
  function rule(s, range, formula, color) {
    var rules = s.getConditionalFormatRules();
    rules.push(SpreadsheetApp.newConditionalFormatRule().whenFormulaSatisfied(formula).setBackground(color).setRanges([s.getRange(range)]).build());
    s.setConditionalFormatRules(rules);
  }

  var s = make('Responses', [RESPONSE_COLS]);
  if (s) {
    header(s, RESPONSE_COLS.length);
    rule(s, 'A2:O', '=LEFT($O2,1)="⚠"', '#f8d0c8');
    rule(s, 'A2:O', '=AND($C2<>"",$M2=TRUE)', '#e3e3e3');
    rule(s, 'A2:O', '=AND($C2<>"",$L2=TRUE)', '#cfe8dc');
    rule(s, 'A2:O', '=AND($C2<>"",NOW()-$A2>' + OVERDUE_DAYS + ')', '#fdeeb5');
  }

  s = make('Manual', [MANUAL_COLS]);
  if (s) {
    header(s, MANUAL_COLS.length);
    list(s, 6, MANUAL_ROWS, METHODS);
    list(s, 7, MANUAL_ROWS, CURRENCIES);
    list(s, 8, MANUAL_ROWS, ['Regular', 'Covered', 'Bonus']);
    s.getRange(2, 9, MANUAL_ROWS, 2).insertCheckboxes();
    rule(s, 'A2:L', '=LEFT($L2,1)="⚠"', '#f8d0c8');
    rule(s, 'A2:L', '=AND($A2<>"",$J2=TRUE)', '#e3e3e3');
    rule(s, 'A2:L', '=AND($A2<>"",$I2=TRUE)', '#cfe8dc');
  }

  s = make('Board', [BOARD_COLS]);
  if (s) {
    header(s, BOARD_COLS.length);
    rule(s, 'A2:K', '=$B2="Paid"', '#cfe8dc');
    rule(s, 'A2:K', '=$B2="Reserved"', '#fdeeb5');
    s.protect().setDescription('Built automatically from Responses and Manual').setWarningOnly(true);
  }

  s = make('Game', [
    ['Status', 'Open', 'Changed by the Squares menu'],
    ['Leftover plan', '', 'Changed by the Squares menu'],
    ['Row team', 'AFC champion', 'Left side of the board'],
    ['Column team', 'NFC champion', 'Top of the board'],
    ['Row numbers', '', 'Drawn by the Squares menu'],
    ['Column numbers', '', 'Drawn by the Squares menu'],
    ['', '', ''],
    ['TOTAL SCORE AT THE END OF', 'Row team', 'Column team'],
    ['Q1', '', ''], ['Q2', '', ''], ['Q3', '', ''], ['Final', '', '']
  ], [230, 200, 240]);
  if (s) {
    s.getRange(1, 1, 12, 1).setFontWeight('bold');
    s.getRange(8, 1, 1, 3).setFontWeight('bold').setBackground('#cfe8dc');
  }

  s = make('Settings', [
    ['Setting', 'Value', 'What it does'],
    ['Site password', '', 'Shared password visitors type to see the board. The site stays off until this is filled in.'],
    ['Organizer email', '', 'Gets a copy of every confirmation; replies go here'],
    ['Closing date', Utilities.parseDate('2027-02-13 23:59', ss.getSpreadsheetTimeZone(), 'yyyy-MM-dd HH:mm'), 'Claims stop automatically after this moment'],
    ['Price USD', 20, 'Per square. Also the value used to work out prizes'],
    ['Price EUR', 19, 'Per square'],
    ['Price CAD', 29, 'Per square'],
    ['Venmo', '', 'Payment instructions, only sent by email'],
    ['Zelle', '', 'Payment instructions, only sent by email'],
    ['PayPal', '', 'Payment instructions, only sent by email'],
    ['Cash', '', 'Payment instructions, only sent by email'],
    ['Bank transfer', '', 'Name, IBAN and BIC, only sent by email'],
    ['Fundraiser raised', 8550, 'Shown on the site. Update from your GivenGain page'],
    ['Fundraiser goal', 15000, 'Shown on the site']
  ], [180, 320, 480]);
  if (s) {
    header(s, 3);
    s.getRange('B4').setNumberFormat('yyyy-mm-dd hh:mm');
  }

  var have = ScriptApp.getProjectTriggers().map(function (t) { return t.getHandlerFunction(); });
  if (have.indexOf('onSheetEdit') < 0) ScriptApp.newTrigger('onSheetEdit').forSpreadsheet(ss).onEdit().create();
  if (have.indexOf('onSheetChange') < 0) ScriptApp.newTrigger('onSheetChange').forSpreadsheet(ss).onChange().create();
  rebuildBoard();
}
