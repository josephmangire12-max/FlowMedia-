// Small browser-like sandbox for testing the app script (no browser needed).
const fs = require('fs'), vm = require('vm');
const SRC = fs.readFileSync(process.env.APP_JS, 'utf8');
function el(tag) {
  const e = { tag, dataset: {}, style: {}, hidden: false, value: '', textContent: '', checked: true, files: [], disabled: false, firstChild: { style: {} }, options: [{ textContent: '' }], readyState: 4, videoWidth: 640, videoHeight: 360,
    classList: { toggle() {}, add() {}, remove() {}, contains: () => false }, append() {}, remove() {}, querySelector(s) { return String(s).startsWith('.') ? { style: {}, classList: { toggle() {}, add() {}, remove() {} }, textContent: '', hidden: false } : null }, querySelectorAll() { return [] }, addEventListener() {}, insertAdjacentHTML() {},
    play() { e.__plays = (e.__plays || 0) + 1; return Promise.resolve() }, pause() {}, getBoundingClientRect() { return { left: 0, top: 0, width: 400, height: 800 } }, closest() { return e }, innerHTML: '' };
  if (tag === 'video') Object.defineProperty(e, 'src', { set(v) { e._src = v; setImmediate(() => e.onerror && e.onerror()) }, get() { return e._src } });
  return e;
}
function makeCtx(cfg, fetchImpl, opts = {}) {
  const cache = {}, L = {}, store = Object.assign({}, opts.ls || {});
  const doc = { querySelector: s => cache[s] || (cache[s] = el('x')), querySelectorAll: () => [], addEventListener(t, f) { (L[t] = L[t] || []).push(f) }, removeEventListener() {}, visibilityState: 'visible', createElement: t => el(t), documentElement: { dataset: {} }, head: { querySelector: () => null, append() {} } };
  const puts = [];
  class XHR { constructor() { this.upload = {}; this.h = {} } open(m, u) { this.m = m; this.u = u } setRequestHeader(k, v) { this.h[k.toLowerCase()] = v }
    send(b) { puts.push({ url: this.u, headers: this.h, size: b && b.size }); setImmediate(() => { const r = (opts.xhr && opts.xhr(this)) || {}; if (r.fail) return this.onerror(); this.upload.onprogress && this.upload.onprogress({ lengthComputable: true, loaded: 50, total: 100 }); this.upload.onprogress && this.upload.onprogress({ lengthComputable: true, loaded: 100, total: 100 }); this.status = r.status || 200; this.onload() }) } }
  const ctx = { document: doc, window: { FLOW_CONFIG: cfg, AudioContext: function () {}, Capacitor: opts.capacitor, AppMintAds: opts.mint }, localStorage: { getItem: k => store[k] || null, setItem(k, v) { store[k] = v } }, matchMedia: () => ({ matches: false }), structuredClone: x => JSON.parse(JSON.stringify(x)),
    fetch: async (u, o) => { if (String(u).startsWith('blob:')) return { blob: async () => ({ size: 1000, type: 'video/mp4', slice(x, y) { return { size: y - x, a: x, b: y } } }) }; return fetchImpl(String(u), o) }, navigator: {}, XMLHttpRequest: XHR,
    URL: class { constructor(u) { const m = String(u).match(/^(https?:)\/\/([^/]+)/); if (!m) throw new Error('bad url'); this.protocol = m[1]; this.origin = m[0] } static createObjectURL() { return 'blob:x' } },
    AbortController: class { constructor() { this.signal = {} } abort() {} }, IntersectionObserver: function () { this.observe = () => {} }, location: { protocol: 'http:' },
    setTimeout, clearTimeout, setInterval, clearInterval, setImmediate, console, Math, Date, JSON, Promise, Set, Object, Array, String, Number, Map, RegExp, Blob: function () {}, Image: function () {} };
  ctx.globalThis = ctx; ctx._L = L; ctx._puts = puts; vm.createContext(ctx); vm.runInContext(SRC, ctx); if (!opts.paySoon) vm.runInContext('PAY_SOON=false', ctx); return ctx;
}
const run = (c, code) => vm.runInContext(code, c);
const click = (c, ds) => { const t = { dataset: ds, remove() {}, closest: () => t, tagName: 'BUTTON', textContent: '', disabled: false, classList: { toggle() {}, contains: () => false } }; (c._L.click || []).forEach(f => f({ target: t, stopPropagation() {} })); return t };
const set = (c, id, v) => run(c, `$('${id}').value=${JSON.stringify(v)}`);
const wait = ms => new Promise(r => setTimeout(r, ms));
function tester() { let pass = 0, fail = 0; const ok = (n, v) => { console.log((v ? 'PASS' : 'FAIL').padEnd(5), n); v ? pass++ : fail++ }; const done = () => { console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0) }; return { ok, done } }
module.exports = { makeCtx, run, click, set, wait, tester };
