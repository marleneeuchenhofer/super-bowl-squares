// Minimal in-memory stand-in for the Google services Code.gs uses.
const fs = require('fs'), path = require('path'), vm = require('vm');

module.exports = function load() {
  const sheets = {}, mails = [], alerts = [], cache = {}, triggers = [];
  let answer = true, failMail = false;
  const chain = () => new Proxy(function () {}, { get: () => chain(), apply: () => chain() });

  class Range {
    constructor(s, r, c, n = 1, m = 1) { Object.assign(this, { s, r, c, n, m }); }
    getValues() { return Array.from({ length: this.n }, (_, i) => Array.from({ length: this.m }, (_, j) => this.s.get(this.r + i, this.c + j))); }
    setValues(v) {
      if (v.length !== this.n || v.some(x => x.length !== this.m)) throw new Error('setValues size mismatch');
      if (this.r + this.n - 1 > this.s.max) throw new Error('out of bounds');
      v.forEach((row, i) => row.forEach((x, j) => this.s.set(this.r + i, this.c + j, x))); return this;
    }
    setValue(v) { this.s.set(this.r, this.c, v); return this; }
    insertCheckboxes() { for (let i = 0; i < this.n; i++) for (let j = 0; j < this.m; j++) if (this.s.get(this.r + i, this.c + j) === '') this.s.set(this.r + i, this.c + j, false); return this; }
    getSheet() { return this.s; }
  }
  ['setFontWeight', 'setBackground', 'setFontColor', 'setDataValidation', 'setNumberFormat'].forEach(m => { Range.prototype[m] = function () { return this; }; });

  class Sheet {
    constructor(name) { this.name = name; this.d = []; this.max = 1000; this.rules = []; }
    getName() { return this.name; }
    get(r, c) { const v = (this.d[r - 1] || [])[c - 1]; return v === undefined ? '' : v; }
    set(r, c, v) {
      if (typeof v === 'string' && v[0] === '=') v = '#EVALUATED!';           // Sheets would run this
      else if (typeof v === 'string' && v[0] === "'") v = v.slice(1);           // text marker
      (this.d[r - 1] = this.d[r - 1] || [])[c - 1] = v;
    }
    getLastRow() { for (let i = this.d.length; i > 0; i--) if ((this.d[i - 1] || []).some(v => v !== '' && v !== undefined)) return i; return 0; }
    getMaxRows() { return this.max; }
    insertRowsAfter(_, n) { this.max += n; }
    getDataRange() { return this.getRange(1, 1, Math.max(1, this.getLastRow()), Math.max(1, ...this.d.map(r => (r || []).length))); }
    getRange(r, c, n, m) { return typeof r === 'string' ? new Range(this, 1, 1) : new Range(this, r, c, n, m); }
    setColumnWidth() {} setFrozenRows() {}
    getConditionalFormatRules() { return this.rules; } setConditionalFormatRules(r) { this.rules = r; }
    protect() { return chain(); }
  }
  const ss = {
    getSheetByName: n => sheets[n] || null, insertSheet: n => (sheets[n] = new Sheet(n)),
    getSpreadsheetTimeZone: () => 'America/New_York'
  };
  const Button = { YES: 'YES', NO: 'NO' };
  let held = false;
  const ctx = vm.createContext({
    Date, console: { error() {}, log() {} },
    SpreadsheetApp: {
      getActiveSpreadsheet: () => ss, flush() {}, newDataValidation: chain, newConditionalFormatRule: chain,
      getUi: () => ({ Button, ButtonSet: { YES_NO: 1 }, createMenu: chain, alert: (t, b) => { alerts.push(t); return b ? (answer ? 'YES' : 'NO') : 'OK'; } })
    },
    LockService: { getScriptLock: () => ({ waitLock() { if (held) throw new Error('deadlock'); held = true; }, releaseLock() { held = false; } }) },
    CacheService: { getScriptCache: () => ({ get: k => cache[k] || null, put: (k, v) => { cache[k] = v; }, remove: k => { delete cache[k]; } }) },
    MailApp: { sendEmail: (to, subject, body, options) => { if (failMail) throw new Error('quota'); mails.push({ to, subject, body, options }); } },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: t => ({ text: t, setMimeType() { return this; } }) },
    ScriptApp: { getProjectTriggers: () => triggers, newTrigger: h => { const o = { forSpreadsheet: () => o, onEdit: () => o, onChange: () => o, create: () => triggers.push({ getHandlerFunction: () => h }) }; return o; } },
    Utilities: { parseDate: () => new Date('2027-02-14T04:59:00Z') }
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../apps-script/Code.gs'), 'utf8'), ctx);
  const setKey = (tab, key, ...vals) => { const s = sheets[tab], i = s.d.findIndex(r => r && r[0] === key); if (i < 0) throw new Error(key); vals.forEach((v, j) => s.set(i + 1, j + 2, v)); };
  return {
    ctx, sheets, mails, alerts, triggers, setKey,
    set answer(v) { answer = v; }, set failMail(v) { failMail = v; },
    post: body => JSON.parse(ctx.doPost({ postData: { contents: typeof body === 'string' ? body : JSON.stringify(body) } }).text)
  };
};
