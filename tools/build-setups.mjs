// Setup-Statistik (Dez 2026): ein kompakter Datensatz je Handelstag (Kassa-Session) aus dem 1-Minuten-Archiv,
// damit der Bereich „Markt-Statistik → Setups“ Gap-Schließung, Vortages-Tests, Overnight-Levels, Initial Balance,
// Opening-Range-Breakout und Zeitpunkte von Hoch/Tief live filtern kann (Zeitraum, Wochentag, Gap-Richtung).
// Ausgabe: data/edge/<ID>-setups.json. Nur echte Kurse (Dukascopy-Bid, 1 Minute), nichts geschätzt.
// Läuft in .github/workflows/daten.yml nach build-edge.mjs; einzeln: node tools/build-setups.mjs [ID …]
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const DATA = path.join(ROOT, 'data'), OUT = path.join(DATA, 'edge');
mkdirSync(OUT, { recursive: true });
const idx = JSON.parse(readFileSync(path.join(DATA, 'index.json'), 'utf8'));
// Kassa-Handelszeiten (lokale Börsenzeit): US-Indizes 9:30–16:00 New York, DAX (Xetra) 9:00–17:30 Frankfurt
const RTH = { NAS100: ['America/New_York', 570, 960], US500: ['America/New_York', 570, 960], US30: ['America/New_York', 570, 960], GER40: ['Europe/Berlin', 540, 1050] };
const only = process.argv.slice(2);

const offCache = new Map();
function tzOffset(tz, tSec) {
  const h = Math.floor(tSec / 3600), k = tz + '|' + h;
  if (offCache.has(k)) return offCache.get(k);
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(new Date(h * 3600000)).map(x => [x.type, x.value]));
  const off = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) / 1000 - h * 3600;
  offCache.set(k, off); return off;
}
const r = (x, d = 2) => x == null || !isFinite(x) ? null : Math.round(x * 10 ** d) / 10 ** d;

for (const inst of idx.instruments) {
  const cfg = RTH[inst.id]; if (!cfg || (only.length && !only.includes(inst.id))) continue;
  const [tz, OPEN, CLOSE] = cfg, t0 = Date.now();
  // Minuten laden
  const T = [], O = [], H = [], L = [], C = [];
  for (const m of inst.months) {
    const f = path.join(DATA, inst.id, m + '.csv.gz'); if (!existsSync(f)) continue;
    const lines = gunzipSync(readFileSync(f)).toString('utf8').split('\n');
    for (let i = 1; i < lines.length; i++) { const s = lines[i]; if (!s) continue; const a = s.split(','); T.push(+a[0]); O.push(+a[1]); H.push(+a[2]); L.push(+a[3]); C.push(+a[4]); }
  }
  const n = T.length; if (!n) { console.log(inst.id, 'keine Daten'); continue; }
  // Minuten → Kassa-Tage (lokales Datum) + Overnight (zwischen Kassa-Schluss und nächster Eröffnung)
  const days = []; let cur = null, on = { h: -Infinity, l: Infinity, n: 0 };
  for (let i = 0; i < n; i++) {
    const loc = T[i] + tzOffset(tz, T[i]), md = Math.floor((loc % 86400) / 60), dk = Math.floor(loc / 86400);
    if (md >= OPEN && md < CLOSE) {
      if (!cur || cur.dk !== dk) { cur = { dk, b: [], on }; days.push(cur); on = { h: -Infinity, l: Infinity, n: 0 }; }
      cur.b.push(i);
    } else if (md >= CLOSE || md < OPEN) { on.h = Math.max(on.h, H[i]); on.l = Math.min(on.l, L[i]); on.n++; }
  }
  const nowLoc = Date.now() / 1000 + tzOffset(tz, Date.now() / 1000), todayK = Math.floor(nowLoc / 86400), nowMin = Math.floor((nowLoc % 86400) / 60);
  const rows = [];
  for (let k = 1; k < days.length; k++) {
    const D = days[k], P = days[k - 1], b = D.b, pb = P.b;
    if (b.length < (CLOSE - OPEN) * 0.6 || pb.length < (CLOSE - OPEN) * 0.6) continue; // verkürzte Handelstage auslassen
    if (D.dk === todayK && nowMin < CLOSE + 5) continue; // laufende Session noch nicht fertig
    if (D.dk - P.dk > 4) continue; // lange Feiertagslücke: kein sauberer Vortag
    const mi = i => Math.floor(((T[i] + tzOffset(tz, T[i])) % 86400) / 60) - OPEN; // Minute seit Eröffnung
    const ph = Math.max(...pb.map(i => H[i])), pl = Math.min(...pb.map(i => L[i])), pc = C[pb[pb.length - 1]];
    const o = O[b[0]], c = C[b[b.length - 1]];
    let h = -Infinity, l = Infinity, th = 0, tl = 0;
    const win = (mins) => { let hh = -Infinity, ll = Infinity; for (const i of b) { if (mi(i) >= mins) break; hh = Math.max(hh, H[i]); ll = Math.min(ll, L[i]); } return [hh, ll]; };
    for (const i of b) { if (H[i] > h) { h = H[i]; th = mi(i); } if (L[i] < l) { l = L[i]; tl = mi(i); } }
    const [ib_h, ib_l] = win(60), [o15h, o15l] = win(15), [o5h, o5l] = win(5), [o30h, o30l] = win(30);
    // Gap-Schließung: erste Minute, in der der Vortagesschluss erreicht wird
    let gf = -1; if (o !== pc) for (const i of b) { if ((o > pc && L[i] <= pc) || (o < pc && H[i] >= pc)) { gf = mi(i); break; } }
    // Erste Berührung von Vortageshoch/-tief, Overnight-Hoch/-Tief
    const first = (test) => { for (const i of b) if (test(i)) return mi(i); return -1; };
    const tph = first(i => H[i] >= ph), tpl = first(i => L[i] <= pl);
    const onh = D.on.n ? D.on.h : null, onl = D.on.n ? D.on.l : null;
    const tonh = onh == null ? -1 : first(i => H[i] >= onh), tonl = onl == null ? -1 : first(i => L[i] <= onl);
    // Opening-Range-Breakout (15 Min.): Einstieg beim ersten Schluss außerhalb, Stop = andere Seite, Ziele 1R/2R, sonst Schluss
    const orb = (oh, ol, mins) => {
      const R = oh - ol; if (!(R > 0)) return null;
      let dir = 0, ent = null, k0 = -1;
      for (let j = 0; j < b.length; j++) { const i = b[j]; if (mi(i) < mins) continue; if (C[i] > oh) { dir = 1; ent = C[i]; k0 = j; break; } if (C[i] < ol) { dir = -1; ent = C[i]; k0 = j; break; } }
      if (!dir) return { d: 0 };
      const stop = dir > 0 ? ol : oh, risk = Math.abs(ent - stop); if (!(risk > 0)) return { d: dir };
      const res = (mult) => { const tgt = ent + dir * risk * mult; for (let j = k0 + 1; j < b.length; j++) { const i = b[j]; const hitS = dir > 0 ? L[i] <= stop : H[i] >= stop, hitT = dir > 0 ? H[i] >= tgt : L[i] <= tgt; if (hitS) return -1; if (hitT) return mult; } return r((C[b[b.length - 1]] - ent) * dir / risk, 2); };
      return { d: dir, m: mi(b[k0]), r1: res(1), r2: res(2), rk: r(risk / R, 2) };
    };
    const ob15 = orb(o15h, o15l, 15), ob5 = orb(o5h, o5l, 5);
    const date = new Date(D.dk * 86400000);
    rows.push([+date.toISOString().slice(0, 10).replace(/-/g, ''), date.getUTCDay(), r(pc), r(ph), r(pl), r(o), r(h), r(l), r(c), r(onh), r(onl), r(ib_h), r(ib_l), r(o15h), r(o15l), r(o30h), r(o30l), th, tl, gf, tph, tpl, tonh, tonl,
      ob15 ? ob15.d : null, ob15?.m ?? null, ob15?.r1 ?? null, ob15?.r2 ?? null, ob5 ? ob5.d : null, ob5?.r1 ?? null, ob5?.r2 ?? null]);
  }
  const out = { id: inst.id, name: inst.name, built: new Date().toISOString(), tz, open: OPEN, close: CLOSE, src: idx.source,
    cols: ['d', 'wd', 'pc', 'ph', 'pl', 'o', 'h', 'l', 'c', 'onh', 'onl', 'ibh', 'ibl', 'o15h', 'o15l', 'o30h', 'o30l', 'th', 'tl', 'gf', 'tph', 'tpl', 'tonh', 'tonl', 'b15', 'b15m', 'b15r1', 'b15r2', 'b5', 'b5r1', 'b5r2'], rows };
  writeFileSync(path.join(OUT, inst.id + '-setups.json'), JSON.stringify(out));
  console.log(inst.id, rows.length, 'Tage', ((Date.now() - t0) / 1000).toFixed(1) + ' s');
}
