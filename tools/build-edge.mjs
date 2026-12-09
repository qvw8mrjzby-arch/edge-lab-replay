// Baut aus dem 1-Minuten-Archiv Statistiken für den Bereich „Markt-Statistik“ (src/edge.js):
// data/edge/<ID>.json mit
//   ev    – Kursreaktion auf CPI / NFP / FOMC (Termine aus src/econ.js): Bewegung nach 1/5/15/30/60/120 Min., Hoch/Tief der ersten Stunde
//   tod   – Tageszeit-Profil (Europe/Berlin, 15-Min.-Slots) der letzten 250 Handelstage: Ø Spanne, Ø |Bewegung|, Ø Volumen
//   hl    – Wann im Session-Tag Hoch und Tief entstehen (Stunde Berlin, letzte 250 Tage)
//   wd    – Wochentage (alle Jahre): Ø Spanne, Ø Rendite, Anteil grüner Tage
//   mon   – Monatsrenditen je Jahr (Saisonalität)
//   rng   – Tagesspannen der letzten 250 Tage: Perzentile, ADR 14/50
// Alles nur aus echten Kursen (Dukascopy-Bid, 1 Minute). Läuft in .github/workflows/daten.yml nach build-agg.mjs.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { createRequire } from 'node:module';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const DATA = path.join(ROOT, 'data');
const OUT = path.join(DATA, 'edge');
mkdirSync(OUT, { recursive: true });
const require = createRequire(import.meta.url);
const Econ = require(path.join(ROOT, 'src', 'econ.js'));
const idx = JSON.parse(readFileSync(path.join(DATA, 'index.json'), 'utf8'));
const NOW = Date.now() / 1000;

const offCache = new Map();
function tzOffset(tz, tSec) {
  const h = Math.floor(tSec / 3600), k = tz + '|' + h;
  if (offCache.has(k)) return offCache.get(k);
  const d = new Date(h * 3600000);
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(d).map((x) => [x.type, x.value]));
  const off = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) / 1000 - h * 3600;
  offCache.set(k, off); return off;
}
const r2 = (x, d = 2) => Math.round(x * 10 ** d) / 10 ** d;
const pctl = (a, p) => { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y); const i = (s.length - 1) * p, lo = Math.floor(i); return s[lo] + (s[Math.min(lo + 1, s.length - 1)] - s[lo]) * (i - lo); };
const HZ = [1, 5, 15, 30, 60, 120];

for (const inst of idx.instruments) {
  const t0 = Date.now();
  // 1) alle Minuten laden (typisierte Arrays, sortiert)
  const chunks = [];
  for (const ym of inst.months || []) {
    const f = path.join(DATA, inst.id, ym + '.csv.gz'); if (!existsSync(f)) continue;
    const lines = gunzipSync(readFileSync(f)).toString('utf8').split('\n');
    const a = [];
    for (let i = 1; i < lines.length; i++) { const c = lines[i].split(','); if (c.length < 5) continue; const t = +c[0]; if (!(t > 0)) continue; a.push(t, +c[1], +c[2], +c[3], +c[4], +c[5] || 0); }
    chunks.push(a);
  }
  const n = chunks.reduce((s, a) => s + a.length / 6, 0);
  const T = new Float64Array(n), O = new Float64Array(n), H = new Float64Array(n), L = new Float64Array(n), C = new Float64Array(n), V = new Float64Array(n);
  { let j = 0; for (const a of chunks) for (let i = 0; i < a.length; i += 6, j++) { T[j] = a[i]; O[j] = a[i + 1]; H[j] = a[i + 2]; L[j] = a[i + 3]; C[j] = a[i + 4]; V[j] = a[i + 5]; } }
  // sortiert prüfen (Monatsdateien sind chronologisch); zur Sicherheit Index sortieren, falls nicht
  let sorted = true; for (let i = 1; i < n; i++) if (T[i] < T[i - 1]) { sorted = false; break; }
  if (!sorted) { const ix = Array.from({ length: n }, (_, i) => i).sort((a, b) => T[a] - T[b]); for (const A of [T, O, H, L, C, V]) { const cp = A.slice(); ix.forEach((k, i) => { A[i] = cp[k]; }); } }
  const lower = (x) => { let lo = 0, hi = n; while (lo < hi) { const m = (lo + hi) >> 1; if (T[m] < x) lo = m + 1; else hi = m; } return lo; };

  // 2) Session-Tage
  const tz = inst.sess?.tz || 'UTC', sh = inst.sess?.hour || 0;
  const dayKey = (t) => Math.floor((t + tzOffset(tz, t) + (sh ? (24 - sh) * 3600 : 0)) / 86400);
  const days = []; { let cur = null;
    for (let i = 0; i < n; i++) { const k = dayKey(T[i]);
      if (!cur || cur.k !== k) { if (cur) days.push(cur); cur = { k, a: i, b: i, o: O[i], h: H[i], l: L[i], c: C[i], hi: i, li: i }; }
      else { cur.b = i; if (H[i] > cur.h) { cur.h = H[i]; cur.hi = i; } if (L[i] < cur.l) { cur.l = L[i]; cur.li = i; } cur.c = C[i]; } }
    if (cur) days.push(cur); }
  const D = days.filter((d) => d.b - d.a + 1 >= 300); // volle Handelstage (Stummel am Wochenende/Feiertag raus)
  const adrBefore = (k) => { const i = D.findIndex((d) => d.k >= k); const s = D.slice(Math.max(0, i - 14), i); return s.length >= 5 ? s.reduce((x, d) => x + d.h - d.l, 0) / s.length : null; };

  // 3) Kursreaktion auf Termine
  const ev = [];
  for (const e of Econ.events()) {
    if (e.t > NOW - 3 * 3600 || e.t < T[0] || e.t > T[n - 1]) continue;
    const i0 = lower(e.t); if (i0 >= n || T[i0] - e.t > 120) continue; // Release-Minute fehlt
    const ip = i0 - 1; if (ip < 0 || e.t - T[ip] > 600) continue;
    const p0 = C[ip];
    const mv = HZ.map((h) => { const j = lower(e.t + h * 60) - 1; return j >= i0 && e.t + h * 60 - T[j] <= 300 ? r2(C[j] - p0) : null; });
    const jEnd = lower(e.t + 3600); if (jEnd - i0 < 40) continue; // zu viele Lücken in der ersten Stunde
    let up = -Infinity, dn = Infinity; for (let j = i0; j < jEnd; j++) { if (H[j] > up) up = H[j]; if (L[j] < dn) dn = L[j]; }
    const jp = lower(e.t - 1800); let ph = -Infinity, pl = Infinity; for (let j = jp; j < i0; j++) { if (H[j] > ph) ph = H[j]; if (L[j] < pl) pl = L[j]; }
    const adr = adrBefore(dayKey(e.t));
    ev.push({ t: e.t, k: e.kind, p0: r2(p0), mv, up: r2(up - p0), dn: r2(dn - p0), pre: isFinite(ph) ? r2(ph - pl) : null, adr: adr ? r2(adr) : null });
  }

  // 4) Tageszeit-Profil (Berlin), Hoch/Tief-Zeitpunkt
  const last = D.slice(-250);
  const SL = 96, sumR = new Float64Array(SL), sumA = new Float64Array(SL), sumV = new Float64Array(SL), cntS = new Uint32Array(SL);
  const hiH = new Uint32Array(24), loH = new Uint32Array(24);
  const berl = (t) => { const loc = t + tzOffset('Europe/Berlin', t); return ((loc % 86400) + 86400) % 86400; };
  for (const d of last) {
    let bk = -1, bh = 0, bl = 0, bo = 0, bc = 0, bv = 0;
    const flush = () => { if (bk < 0) return; const s = Math.floor(berl(bk) / 900); sumR[s] += bh - bl; sumA[s] += Math.abs(bc - bo); sumV[s] += bv; cntS[s]++; };
    for (let i = d.a; i <= d.b; i++) { const k = Math.floor(T[i] / 900) * 900; if (k !== bk) { flush(); bk = k; bh = H[i]; bl = L[i]; bo = O[i]; bc = C[i]; bv = V[i]; } else { bh = Math.max(bh, H[i]); bl = Math.min(bl, L[i]); bc = C[i]; bv += V[i]; } }
    flush();
    hiH[Math.floor(berl(T[d.hi]) / 3600)]++; loH[Math.floor(berl(T[d.li]) / 3600)]++;
  }
  const minDays = Math.max(20, last.length * 0.3);
  const tod = Array.from({ length: SL }, (_, s) => cntS[s] >= minDays ? [r2(sumR[s] / cntS[s]), r2(sumA[s] / cntS[s]), Math.round(sumV[s] / cntS[s]), cntS[s]] : null);

  // 5) Wochentage (alle Jahre) und Monate (Saisonalität)
  const wdS = Array.from({ length: 7 }, () => ({ n: 0, r: 0, ret: 0, up: 0 }));
  for (const d of D) { const wd = (new Date(d.k * 86400000).getUTCDay()); const w = wdS[wd]; w.n++; w.r += d.h - d.l; w.ret += (d.c / d.o - 1) * 100; if (d.c > d.o) w.up++; }
  const wd = wdS.map((w) => w.n ? [w.n, r2(w.r / w.n), r2(w.ret / w.n, 3), r2(w.up / w.n * 100, 1)] : null);
  const mon = {}; { const byM = new Map(); for (const d of D) { const dt = new Date(d.k * 86400000); const key = dt.getUTCFullYear() + '-' + (dt.getUTCMonth() + 1); const m = byM.get(key); if (!m) byM.set(key, { o: d.o, c: d.c, n: 1 }); else { m.c = d.c; m.n++; } }
    for (const [k, m] of byM) { const [y, mm] = k.split('-'); (mon[y] = mon[y] || Array(12).fill(null))[+mm - 1] = [r2((m.c / m.o - 1) * 100, 2), m.n]; } }

  // 6) Tagesspannen
  const R = last.map((d) => d.h - d.l);
  const rng = { n: R.length, p10: r2(pctl(R, .1)), p25: r2(pctl(R, .25)), p50: r2(pctl(R, .5)), p75: r2(pctl(R, .75)), p90: r2(pctl(R, .9)), adr14: r2(R.slice(-14).reduce((a, b) => a + b, 0) / Math.min(14, R.length)), adr50: r2(R.slice(-50).reduce((a, b) => a + b, 0) / Math.min(50, R.length)), avgPct: r2(last.reduce((a, d) => a + (d.h - d.l) / d.o * 100, 0) / last.length, 3) };

  const out = { id: inst.id, name: inst.name, built: new Date().toISOString(), src: 'Dukascopy 1-Minuten-Bid, ' + (inst.months[0] || '') + ' bis ' + (inst.months[inst.months.length - 1] || ''), days: D.length, from: T[0], to: T[n - 1], hz: HZ, ev, tod, hl: { hi: [...hiH], lo: [...loH], n: last.length }, wd, mon, rng };
  writeFileSync(path.join(OUT, inst.id + '.json'), JSON.stringify(out));
  console.log(inst.id, 'Minuten', n, 'Tage', D.length, 'Termine', ev.length, ((Date.now() - t0) / 1000).toFixed(1) + ' s');
}
