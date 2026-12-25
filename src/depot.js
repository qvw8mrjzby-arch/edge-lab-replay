/* Kurs-Depot (Dez 2026) – Datenübertragung und schwere Rechnungen außerhalb der Oberfläche.
   · lädt Archiv-Monate im kompakten Binärformat (data/bin, ~60 % kleiner als csv.gz) und entpackt sie im Web Worker
   · merkt sich jeden Monat dauerhaft in IndexedDB (Prüfsumme aus data/bin/index.json) → beim nächsten Mal sofort da, auch offline
   · rechnet Strategie-Labor und Trade-Rat im Worker, damit Chart und Knöpfe flüssig bleiben
   Ohne Worker (alte Browser, gesperrte Umgebung) läuft derselbe Code im Hauptprogramm. */
'use strict';
function depotHost(LC, RC, post) {
  let base = '', dbP = null, S = null, sKey = '', P = null, pKey = '', news = null;
  /* genau eine Verbindung, auch wenn sechs Monate gleichzeitig fragen */
  const openDb = () => dbP || (dbP = new Promise((res) => {
    try { const r = indexedDB.open('elr-kurse', 1); r.onupgradeneeded = () => r.result.createObjectStore('f'); r.onsuccess = () => res(r.result); r.onerror = r.onblocked = () => res(null); setTimeout(() => res(null), 4000); } catch (e) { res(null); }
  }));
  const tx = (mode, fn) => openDb().then((d) => d ? new Promise((res) => { try { const t = d.transaction('f', mode), q = fn(t.objectStore('f')); t.oncomplete = () => res(q && q.result); t.onerror = t.onabort = () => res(null); } catch (e) { res(null); } }) : null);
  const gunzip = async (buf) => {
    if (typeof DecompressionStream === 'undefined') throw new Error('Dieser Browser kann keine .gz-Dateien entpacken.');
    return new Uint8Array(await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  };
  const stats = { net: 0, disk: 0, bytes: 0 };
  /* GitHub Pages antwortet bei vielen Dateien auf einmal ab und zu mit 503/429: kurz warten, nochmal, dann über die Ausweich-Quelle */
  const RAW = 'https://raw.githubusercontent.com/qvw8mrjzby-arch/edge-lab-replay/main/data/', wait = (ms) => new Promise((r) => setTimeout(r, ms));
  async function get(rel, name) {
    let last = '';
    for (let i = 0; i < 6; i++) {
      const from = i % 2 && base !== RAW ? RAW : base;
      try { const r = await fetch(from + rel); if (r.ok) return await r.arrayBuffer(); last = String(r.status); if (r.status === 404 && i > 1) break; } catch (e) { last = 'keine Verbindung'; }
      await wait(250 * (i + 1) + Math.random() * 300);
    }
    throw new Error('Kurse ' + name + ' konnten nicht geladen werden (' + last + '). Was schon geladen ist, bleibt gespeichert.');
  }
  /* Ein Monat: erst Gerät, dann Netz. e = [Prüfsumme, Bytes, Kerzen] */
  async function month(id, ym, e, onlyStore) {
    const k = id + '/' + ym, hit = await tx('readonly', (s) => s.get(k));
    if (hit && hit.h === e[0]) { stats.disk++; if (onlyStore) return null; try { return LC.decode(await gunzip(hit.b)); } catch (err) { /* beschädigt → neu laden */ } }
    const b = await get('bin/' + k + '.elb?v=' + e[0], k); stats.net++; stats.bytes += b.byteLength;
    const m = LC.decode(await gunzip(b));
    /* laufender Monat: Server kann schon neuer sein als das Verzeichnis – dann benutzen, aber nicht unter der alten Prüfsumme merken */
    if (m.n === e[2]) await tx('readwrite', (s) => s.put({ h: e[0], b }, k));
    return m;
  }
  async function series(id, list, id0, note) {
    const key = id + '|' + list.map((x) => x[1][0]).join('');
    if (S && sKey === key) return S;
    S = P = null; sKey = pKey = ''; const out = new Array(list.length); let nx = 0, done = 0;
    const work = async () => { while (nx < list.length) { const k = nx++; out[k] = await month(id, list[k][0], list[k][1]); done++; post({ id: id0, prog: done / list.length, note: note || 'Lade Kurse' }); } };
    await Promise.all([0, 1, 2, 3, 4, 5].slice(0, list.length).map(work));
    S = LC.concat(out); sKey = key; return S;
  }
  const lab = async (m) => {
    const s = await series(m.market, m.list, m.id), k = sKey + m.sess;
    if (pKey !== k) { P = LC.prep(s, m.sess, m.day); pKey = k; }
    news = new Set(m.news || []); return P;
  };
  const ops = {
    async init(m) { base = m.base; return true; },
    async month(m) { const r = await month(m.market, m.ym, m.e); return { v: r, tr: [r.T.buffer, r.O.buffer, r.H.buffer, r.L.buffer, r.C.buffer, r.V.buffer] }; },
    async keep(m) { let i = 0; const L = m.list.slice(), work = async () => { while (L.length) { const x = L.shift(); await month(m.market, x[0], x[1], true); i++; post({ id: m.id, prog: i / m.list.length }); } }; await Promise.all([work(), work(), work(), work()]); return { ...stats }; },
    async have() { const k = (await tx('readonly', (s) => s.getAllKeys())) || []; return k; },
    async clear() { await tx('readwrite', (s) => s.clear()); return true; },
    async lab(m) { const p = await lab(m), t0 = Date.now(), r = LC.run(p, m.cfg, { news, base: true }); const out = LC.report(p, r, m.split); out.ms = Date.now() - t0; out.bars = p.S.n; out.from = p.S.T[0]; out.to = p.S.T[p.S.n - 1]; return out; },
    async sweep(m) { const p = await lab(m); return LC.sweep(p, m.cfg, m.px, m.xs, m.py, m.ys, m.split, { news }, (x) => post({ id: m.id, prog: x, note: 'Rechne Varianten' })); },
    async rat(m) {
      let src; if (m.rows) src = RC.fromDaily(m.rows); else { const s = await series(m.market, m.list, m.id); src = RC.fromMinutes(s, LC.offsetter(m.day.tz), m.day.hour || 0); }
      post({ id: m.id, stage: 'data', n: src.D.length }); return RC.run(src, m.opt, (x) => post({ id: m.id, calc: x }));
    }
  };
  return async (m) => {
    try { const r = await ops[m.op](m); if (r && r.tr) post({ id: m.id, ok: r.v }, r.tr); else post({ id: m.id, ok: r }); }
    catch (e) { post({ id: m.id, err: e && e.message ? e.message : String(e) }); }
  };
}

const Depot = {
  idx: null, _w: {}, _n: 1, _wait: new Map(), off: false,
  /* zwei Arbeiter: Kurse laden (Chart) und Rechnen (Labor/Rat), damit eine lange Rechnung nie das Laden aufhält */
  worker(kind) {
    if (this._w[kind]) return this._w[kind];
    const got = (m) => { const w = this._wait.get(m.id); if (!w) return; if ('ok' in m) { this._wait.delete(m.id); w.res(m.ok); } else if ('err' in m) { this._wait.delete(m.id); w.rej(new Error(m.err)); } else if (w.on) w.on(m); };
    let send;
    try {
      const src = "'use strict';" + labFactory.toString() + ratFactory.toString() + depotHost.toString() + ';const h=depotHost(labFactory(),ratFactory(),(m,t)=>postMessage(m,t||[]));let q=Promise.resolve();onmessage=(e)=>{const m=e.data;if(m.op==="month"||m.op==="init")h(m);else q=q.then(()=>h(m));};';
      const url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' })), w = new Worker(url);
      w.onmessage = (e) => got(e.data);
      w.onerror = (e) => { e.preventDefault && e.preventDefault(); if (!w._ok) { this._w[kind] = this.local(got); for (const x of [...this._wait.values()]) if (x.kind === kind) this._w[kind](x.msg); } };
      send = (m) => w.postMessage(m); send.kill = () => w.terminate();
    } catch (e) { send = this.local(got); }
    this._w[kind] = send;
    send({ op: 'init', id: 0, base: this.abs() });
    return send;
  },
  local(got) { const h = depotHost(LabCore, RatCore, (m) => got(m)); h({ op: 'init', id: 0, base: this.abs() }); const s = (m) => { setTimeout(() => h(m), 0); }; s.kill = () => {}; return s; },
  abs() { return new URL(Archive.base || 'data/', location.href).href; },
  ask(kind, msg, on) { return new Promise((res, rej) => { const id = this._n++, m = Object.assign({ id }, msg); this._wait.set(id, { res, rej, on, kind, msg: m }); this.worker(kind)(m); }); },
  /* laufende Rechnung abbrechen: Arbeiter beenden, der nächste Auftrag startet einen neuen */
  stop(kind) { const w = this._w[kind]; if (!w) return; w.kill(); delete this._w[kind]; for (const [id, x] of this._wait) if (x.kind === kind) { this._wait.delete(id); const e = new Error('Abgebrochen.'); e.name = 'AbortError'; x.rej(e); } },
  async index() {
    if (this.idx) return this.idx;
    if (this.off) return null;
    await Archive.loadIndex();
    let j = null;
    try { const r = await fetch(Archive.base + 'bin/index.json', { cache: 'no-cache' }); if (r.ok) j = await r.json(); } catch (e) { /* offline */ }
    try { if (j && j.m) localStorage.setItem('elr.binIdx', JSON.stringify(j)); else j = JSON.parse(localStorage.getItem('elr.binIdx') || 'null'); } catch (e) { /* voll */ }
    if (!j || !j.m) { this.off = true; return null; }
    this.idx = j; return j;
  },
  list(id) { return Object.entries((this.idx && this.idx.m[id]) || {}).sort((a, b) => (a[0] < b[0] ? -1 : 1)); },
  /* Monat als Kerzen-Objekte für den Chart; null = Binärformat gibt es (noch) nicht → alter Weg */
  async month(id, ym) {
    const j = await this.index(), e = j && j.m[id] && j.m[id][ym]; if (!e) return null;
    const r = await this.ask('load', { op: 'month', market: id, ym, e }), out = new Array(r.n), m = r.mul, v = r.inv;
    for (let i = 0; i < r.n; i++) out[i] = { t: r.T[i], o: r.O[i] * m / v, h: r.H[i] * m / v, l: r.L[i] * m / v, c: r.C[i] * m / v, v: r.V[i], bv: null };
    return out;
  },
  async saved(id) { const k = await this.ask('load', { op: 'have' }); const all = this.list(id).map((x) => id + '/' + x[0]); return { n: all.filter((x) => k.includes(x)).length, of: all.length, mb: this.list(id).reduce((s, x) => s + x[1][1], 0) / 1e6 }; },
  async keep(id, on) { await this.index(); try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) { /* egal */ } return this.ask('load', { op: 'keep', market: id, list: this.list(id) }, on); }
};
