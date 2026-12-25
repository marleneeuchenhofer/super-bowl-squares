(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const LETTERS = 'ABCDEFGHIJ', MAX = 10, REFRESH_MS = 45000;
  const store = {
    get(k) { try { return localStorage.getItem('squares-' + k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem('squares-' + k, v); } catch { /* private mode */ } },
    drop(k) { try { localStorage.removeItem('squares-' + k); } catch { /* private mode */ } }
  };
  // The language comes from the address (/en/ or /de/), so a shared link opens in the right one.
  const lang = document.documentElement.lang === 'de' ? 'de' : 'en';
  store.set('lang', lang);
  // The password is remembered until 15 minutes after the site was last open.
  const PASSWORD_MS = 15 * 60 * 1000;
  let password = Date.now() - Number(store.get('password-at')) < PASSWORD_MS ? store.get('password') || '' : '';
  if (!password) store.drop('password');
  const touch = () => { if (password && board) store.set('password-at', Date.now()); };
  let board = null, picked = new Set(), requestId = null, detail = null, gateError = null, formError = null, done = null, seq = 0;

  const t = () => window.TEXT[lang];
  const fill = (s, o) => s.replace(/\{(\w+)\}/g, (_, k) => o[k]);
  const money = (n, cur) => new Intl.NumberFormat(lang === 'de' ? 'de-DE' : 'en-US', { style: 'currency', currency: cur, minimumFractionDigits: n % 1 ? 2 : 0 }).format(n);
  // Column team is Team 1 (top), row team is Team 2 (left); German adds that in front of the name.
  const team = side => { const name = board.teams[side]; return name ? fill(t().team, { n: side === 'col' ? 1 : 2, name }) : ''; };
  const plural = n => n + ' ' + (n === 1 ? t().square : t().squares);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

  async function api(body) {
    if (!window.SQUARES_API) return { ok: false, error: 'setup' };
    try {
      // A plain-text body avoids a CORS preflight, which Apps Script cannot answer.
      const r = await fetch(window.SQUARES_API, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ ...body, password }) });
      return await r.json();
    } catch { return { ok: false, error: 'network' }; }
  }

  // ---------------------------------------------------------------- rendering

  function render() {
    document.documentElement.lang = lang;
    document.querySelectorAll('[data-t]').forEach(e => { e.textContent = t()[e.dataset.t]; });
    document.querySelectorAll('[data-lang]').forEach(a => { if (a.dataset.lang === lang) a.setAttribute('aria-current', 'page'); });
    $('football').setAttribute('aria-label', t().football); $('football').title = t().football;
    $('gateMsg').textContent = gateError ? t().err[gateError] : '';
    if (board) renderBoard();
    renderPick();
    renderForm();
  }

  function renderBoard() {
    const b = board, x = t();
    $('raised').textContent = money(b.fundraiser.raised, 'USD');
    $('goal').textContent = x.of + ' ' + money(b.fundraiser.goal, 'USD');
    $('fundBar').style.width = (b.fundraiser.goal ? Math.min(100, 100 * b.fundraiser.raised / b.fundraiser.goal) : 0) + '%';

    $('status').classList.toggle('hint', b.claimsOpen && b.phase !== 'drawn');
    $('status').textContent = b.phase === 'drawn' ? x.statusDrawn : b.claimsOpen ? fill(x.statusOpen, { price: money(b.prices.USD, 'USD') }) : b.taken >= 100 ? x.statusFull : x.statusFrozen;
    // Each fact: label, main value, smaller second line.
    const facts = [[x.price, money(b.prices.USD, 'USD'), x.or + ' ' + money(b.prices.EUR, 'EUR') + ' / ' + money(b.prices.CAD, 'CAD')],
      [x.left, String(100 - b.taken), x.of100],
      [x.prize, money(b.prizePerQuarter, 'USD'), b.phase === 'drawn' ? '' : fill(x.upTo, { max: money(b.maxPrizePerQuarter, 'USD') })]];
    if (b.claimsOpen && b.closes) facts.push([x.closes, new Date(b.closes).toLocaleDateString(lang === 'de' ? 'de-DE' : 'en-US', { day: 'numeric', month: 'short', timeZone: 'America/New_York' }), x.closesBy]);
    $('facts').replaceChildren(...facts.map(([k, v, note]) => { const d = el('div'); d.append(el('dt', '', k), el('dd', 'value', v)); if (note) d.append(el('dd', 'note', note)); return d; }));

    $('rowTeam').textContent = team('row'); $('colTeam').textContent = team('col');
    const wins = new Set(b.quarters.map(q => q.square).filter(Boolean));
    const axis = (nums, i) => el('span', 'axis' + (nums ? ' digit' : ''), nums ? nums[i] : LETTERS[i]);
    const focused = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.sq : null;
    const cells = [el('span')];
    for (let c = 0; c < 10; c++) cells.push(axis(b.colNumbers, c));
    for (let r = 0; r < 10; r++) {
      cells.push(axis(b.rowNumbers, r));
      for (let c = 0; c < 10; c++) {
        const id = LETTERS[r] + LETTERS[c], s = b.squares[id], on = picked.has(id);
        const e = el('button', 'sq ' + (s ? s.status : 'free') + (on ? ' on' : '') + (wins.has(id) ? ' win' : ''));
        e.type = 'button'; e.dataset.sq = id;
        if (s) {
          e.append(el('span', 'long', s.name), el('span', 'short', s.name.split(' ').map(w => Array.from(w)[0]).join('').toUpperCase()));
          e.setAttribute('aria-label', id + ', ' + s.name + ', ' + x[s.status]);
        } else {
          e.textContent = id; e.setAttribute('aria-label', id + ', ' + x.open);
          if (b.claimsOpen) e.setAttribute('aria-pressed', on);
        }
        cells.push(e);
      }
    }
    $('grid').replaceChildren(...cells);
    if (focused) { const f = $('grid').querySelector('[data-sq="' + focused + '"]'); if (f) f.focus({ preventScroll: true }); }
    renderDetail();

    $('quarters').replaceChildren(...b.quarters.map(q => {
      const d = el('div', q.square ? 'won' : ''); d.append(el('b', '', x.afterQ[q.label]));
      if (q.row === null) d.append(el('span', 'muted', x.noScore));
      else d.append(el('span', '', fill(t().score, { col: b.teams.col, c: q.col, row: b.teams.row, r: q.row })));
      if (q.square) d.append(el('span', '', q.winner ? x.winner + ': ' + q.winner + ' (' + q.square + '), ' + money(b.prizePerQuarter, 'USD') : x.noWinner));
      return d;
    }));

    // Texts are ours and the values are formatted numbers, so this HTML is safe.
    $('panel-how').innerHTML = fill(x.how, { prices: ['USD', 'EUR', 'CAD'].map(c => money(b.prices[c], c)).join(' / '), max: money(b.maxPrizePerQuarter, 'USD'), half: money(b.prices.USD / 2, 'USD') });
  }

  function renderDetail() {
    const s = detail && board.squares[detail];
    $('detail').textContent = detail === 'max' ? t().max : s ? detail + ': ' + s.name + ', ' + t()[s.status] : '';
  }

  function renderPick() {
    $('pick').hidden = !picked.size || !board || !board.claimsOpen;
    if (picked.size) $('pickText').textContent = plural(picked.size) + ', ' + money(picked.size * board.prices.USD, 'USD');
  }

  function renderForm() {
    if (!board) return;
    const f = $('form'), cur = f.currency.value || 'USD';
    f.currency.replaceChildren(...['USD', 'EUR', 'CAD'].map(c => { const o = el('option', '', c + ' (' + money(board.prices[c], c) + ')'); o.value = c; return o; }));
    f.currency.value = cur;
    $('formSquares').textContent = [...picked].sort().join(', ');
    if (!$('submit').disabled) $('submit').textContent = t().submit + ' ' + money(picked.size * board.prices[cur], cur);
    $('formMsg').textContent = formError ? fill(t().err[formError.code] || t().err.server, { list: (formError.taken || []).join(', ') }) : '';
    if (done) $('doneText').textContent = done.squares.join(', ') + '. ' + fill(done.emailSent ? t().doneMail : t().doneNoMail, { sum: money(done.total, done.currency) });
  }

  // ---------------------------------------------------------------- data

  function setBoard(b) {
    board = b;
    // Keep a selection only while its squares are still open.
    for (const s of [...picked]) if (b.squares[s] || !b.claimsOpen) picked.delete(s);
    $('gate').hidden = true; $('app').hidden = false; $('stale').textContent = '';
  }

  async function load() {
    const mine = ++seq, r = await api({ action: 'board' });
    if (mine !== seq) return;                       // a newer answer, such as a claim, has arrived
    $('loading').hidden = true;
    if (r.ok) { gateError = null; store.set('password', password); store.set('password-at', Date.now()); if (!$('submit').disabled) setBoard(r.board); }
    else if (board && r.error !== 'password') { $('stale').textContent = t().stale; return; }
    else { board = null; picked.clear(); if (r.error === 'password') { password = ''; store.drop('password'); } $('app').hidden = true; $('gate').hidden = false; gateError = r.error; if ($('dialog').open) $('dialog').close(); }
    render();
  }

  // ---------------------------------------------------------------- events

  $('gate').addEventListener('submit', async e => {
    e.preventDefault();
    const btn = $('gate').querySelector('button');
    password = $('password').value.trim(); btn.disabled = true;
    await load(); btn.disabled = false;
  });

  // Switching language opens the other address; the remembered password comes along.
  window.addEventListener('pagehide', touch);

  $('football').addEventListener('click', () => {
    if (document.querySelectorAll('.drop').length > 150) return;
    for (let i = 0; i < 45; i++) {
      const d = el('span', 'drop', '🏈'); d.setAttribute('aria-hidden', 'true');
      d.style.cssText = `left:${Math.random() * 96}vw;font-size:${1.2 + Math.random() * 1.8}rem;animation-duration:${1.8 + Math.random() * 1.8}s;animation-delay:${Math.random() * 1.2}s;--spin:${Math.random() * 1080 - 540}deg;--rest:${Math.random() * 90}vh`;
      d.addEventListener('animationend', () => d.remove());
      document.body.append(d);
    }
  });

  const photo = $('photo'), showPhoto = () => { photo.hidden = !photo.naturalWidth; };
  if (photo.complete) showPhoto(); else photo.addEventListener('load', showPhoto);

  function showTab(name) {
    for (const n of ['board', 'how']) { $('tab-' + n).setAttribute('aria-selected', n === name); $('panel-' + n).hidden = n !== name; }
  }
  $('tab-board').addEventListener('click', () => showTab('board'));
  $('tab-how').addEventListener('click', () => showTab('how'));

  $('grid').addEventListener('click', e => {
    const b = e.target.closest('[data-sq]'); if (!b) return;
    const id = b.dataset.sq; detail = null;
    if (board.squares[id]) detail = id;
    else if (board.claimsOpen) {
      requestId = null;
      if (picked.has(id)) picked.delete(id); else if (picked.size < MAX) picked.add(id); else detail = 'max';
    }
    renderBoard(); renderPick();
  });
  $('clear').addEventListener('click', () => { picked.clear(); requestId = null; render(); });

  $('claim').addEventListener('click', () => {
    formError = done = null; $('form').hidden = false; $('done').hidden = true;
    renderForm(); $('dialog').showModal();
  });
  document.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => $('dialog').close()));
  $('form').currency.addEventListener('change', renderForm);
  $('form').method.addEventListener('change', e => { $('form').currency.value = e.target.value === 'Bank transfer' ? 'EUR' : 'USD'; renderForm(); });

  $('form').addEventListener('submit', async e => {
    e.preventDefault();
    const f = e.target;
    if (!picked.size) { formError = { code: 'squares' }; return renderForm(); }
    // The same id is reused on retry, so a lost answer cannot create a second claim.
    requestId = requestId || Date.now().toString(36) + Math.random().toString(36).slice(2);
    formError = null; $('submit').disabled = true; $('submit').textContent = t().sending; seq++;
    const r = await api({ action: 'claim', requestId, squares: [...picked].sort(), first: f.first.value, last: f.last.value, email: f.email.value.trim(), phone: f.phone.value, method: f.method.value, currency: f.currency.value, lang });
    $('submit').disabled = false; seq++;
    if (r.ok) { done = r; picked.clear(); requestId = null; f.hidden = true; $('done').hidden = false; }
    else { formError = { code: r.error, taken: r.taken }; if (r.error !== 'network' && r.error !== 'server') requestId = null; }
    if (r.board) setBoard(r.board);
    render();
  });

  setInterval(() => { if (board && !document.hidden && !$('submit').disabled) load(); }, REFRESH_MS);
  document.addEventListener('visibilitychange', () => { touch(); if (board && !document.hidden && !$('submit').disabled) load(); });

  showTab('board'); render();
  // With a remembered password, check it quietly instead of flashing the password box.
  if (password) { $('gate').hidden = true; $('loading').hidden = false; load(); }
})();
