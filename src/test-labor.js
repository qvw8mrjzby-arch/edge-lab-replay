/* Tests für Strategie-Labor, Trade-Rat und Binärformat: node test-labor.js
   Wichtigste Prüfung: kein Blick in die Zukunft – abgeschnittene oder verfälschte Zukunft ändert keinen früheren Trade. */
'use strict';
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const { LabCore: L } = require('./labor-core.js'), { RatCore: R } = require('./rat-core.js');
let ok = 0, bad = 0; const t = (name, c, info) => { if (c) ok++; else { bad++; console.log('FEHLER', name, info === undefined ? '' : info); } };
const D = path.join(__dirname, '..', 'data'), idx = JSON.parse(fs.readFileSync(path.join(D, 'index.json')));
const load = (id, ms) => L.concat(ms.map((m) => L.decode(zlib.gunzipSync(fs.readFileSync(path.join(D, 'bin', id, m + '.elb'))))));
const months = idx.instruments.find((x) => x.id === 'NAS100').months.filter((m) => m >= '2023-06' && m <= '2024-06'), day = { tz: 'America/New_York', hour: 18 };
const S = load('NAS100', months), P = L.prep(S, 'ny', day);

/* Binärformat gegen die Quelle */
{ const m = '2024-03', a = zlib.gunzipSync(fs.readFileSync(path.join(D, 'NAS100', m + '.csv.gz'))).toString().trim().split('\n').slice(1), b = L.decode(zlib.gunzipSync(fs.readFileSync(path.join(D, 'bin/NAS100', m + '.elb')))); let same = a.length === b.n; for (let i = 0; i < b.n && same; i += 7) { const c = a[i].split(',').map(Number); same = c[0] === b.T[i] && c[1] === b.O[i] * b.mul / b.inv && c[2] === b.H[i] * b.mul / b.inv && c[3] === b.L[i] * b.mul / b.inv && c[4] === b.C[i] * b.mul / b.inv && c[5] === b.V[i]; } t('Binärformat = CSV', same); }

const CF = [{}, { sig: 'orb', tf: 1, orN: 60, stop: 'mid' }, { sig: 'swp', maxT: 2 }, { sig: 'swp', wickOnly: false, tgt: 'liq', maxT: 3 }, { sig: 'brk', maxT: 2 }, { sig: 'vwx', maxT: 3, be: 1 }, { sig: 'vwf', tgt: 'vwap', maxT: 3 }, { sig: 'ema', stop: 'atr' }, { sig: 'fvg', maxT: 3, trend: 'with', vwap: 'with' }, { sig: 'ifvg', sweep: 60, disc: true, tgt: 'liq', maxT: 2 }, { sig: 'gap', tgt: 'pc', exit: 150 }, { sig: 'time', from: 30 }, { sig: 'swp', entry: 'limit', maxT: 3 }, { sig: 'fvg', entry: 'limit', stop: 'adr', adrMax: 120, maxT: 2 }];
const cut = (s, n) => ({ ...s, n, T: s.T.slice(0, n), O: s.O.slice(0, n), H: s.H.slice(0, n), L: s.L.slice(0, n), C: s.C.slice(0, n), V: s.V.slice(0, n) });
const key = (x) => [x.i, x.x, x.dir, x.ent, x.stop, x.tgt, x.px, x.why, x.r.toFixed(9)].join();
/* 1. Schluss abschneiden: Trades davor bleiben gleich */
const nd = P.days[Math.floor(P.days.length * 0.6)], P2 = L.prep(cut(S, nd.i1 + 1), 'ny', day);
for (const c of CF) { const a = L.run(P, c).trades.filter((x) => x.dk <= nd.dk).map(key), b = L.run(P2, c).trades.map(key); t('abgeschnittene Zukunft: ' + JSON.stringify(c), a.length > 0 && a.join('|') === b.join('|'), a.length + ' / ' + b.length); }
/* 2. Mitten im Tag die Zukunft verfälschen: Einstieg, Stop und Ziel eines früheren Signals dürfen sich nicht ändern */
{ let n = 0, same = 0; for (const c of CF) { const T = L.run(P, c).trades; for (let q = 5; q < T.length && q < 200; q += 23) { const x = T[q], from = x.i + 1, F = { ...S, O: S.O.slice(), H: S.H.slice(), L: S.L.slice(), C: S.C.slice() }, e = Math.min(S.n, from + 900); for (let i = from; i < e; i++) { F.O[i] += 400; F.H[i] += 900; F.L[i] -= 500; F.C[i] += 100; } const lo = Math.max(0, x.i - 60000), hi = Math.min(S.n, x.i + 3000), sub = { n: hi - lo, inv: S.inv, mul: S.mul }; for (const k of ['T', 'O', 'H', 'L', 'C', 'V']) sub[k] = F[k].slice(lo, hi); const org = {...sub}; for (const k of ['T', 'O', 'H', 'L', 'C', 'V']) org[k] = S[k].slice(lo, hi); const f = (z) => L.run(L.prep(z, 'ny', day), c).trades.find((y) => y.i === x.i - lo), a = f(org), b = f(sub); if (!a) continue; n++; if (b && a.dir === b.dir && a.ent === b.ent && a.stop === b.stop && a.tgt === b.tgt) same++; } } t('verfälschte Zukunft ändert kein Signal', n > 40 && n === same, same + ' von ' + n); }
/* 3. Jeder Trade einzeln nachgerechnet (unabhängige, einfache Schleife) */
{ let n = 0, good = 0; for (const c of CF.filter((q) => !q.be)) for (const x of L.run(P, { ...c, cost: 1 }).trades) { n++; let px = null, why = 4; for (let j = x.i; j <= x.x; j++) { const hitS = x.dir > 0 ? S.L[j] <= x.stop : S.H[j] >= x.stop, hitT = x.tgt !== null && (x.dir > 0 ? S.H[j] >= x.tgt : S.L[j] <= x.tgt); if (hitS) { px = x.stop; if (j > x.i && (x.dir > 0 ? S.O[j] < x.stop : S.O[j] > x.stop)) px = S.O[j]; why = 1; if (j !== x.x) why = -1; break; } if (hitT) { px = x.tgt; why = 2; if (j !== x.x) why = -1; break; } } if (px === null) px = S.C[x.x]; const r = x.dir * (px - x.ent) / Math.abs(x.ent - x.stop) - 1 / (S.mul / S.inv) / Math.abs(x.ent - x.stop); if (why === x.why && Math.abs(r - x.r) < 1e-9 && x.i > x.sig) good++; } t('Trades nachgerechnet', n > 1000 && n === good, good + ' von ' + n); }
/* 4. Regeln eingehalten */
for (const c of CF) { const T = L.run(P, c).trades, m = {}; T.forEach((x) => { m[x.dk] = (m[x.dk] || 0) + 1; }); t('höchstens maxT je Tag ' + (c.sig || 'orb'), Math.max(...Object.values(m)) <= (c.maxT || 1)); t('nie zwei Trades gleichzeitig ' + (c.sig || 'orb'), T.every((x, i) => !i || x.i > T[i - 1].x)); t('kein Ausstieg nach der Zeitgrenze ' + (c.sig || 'orb'), T.every((x) => P.MD[x.x] - 570 <= (c.exit || 385))); }
/* 5. Kennzahlen */
{ const b = L.basic([1, -1, 2, -1, -1]); t('Kennzahlen', b.n === 5 && b.sum === 0 && b.wr === 40 && b.pf === 1 && b.dd === 2 && b.streak === 2, b); const rep = L.report(P, L.run(P, {}, { base: true }), '2024-01-01'); t('Gegenprobe-Teile ergeben das Ganze', rep.is.n + rep.oos.n === rep.all.n && Math.abs(rep.is.sum + rep.oos.sum - rep.all.sum) < 1e-9); t('Jahre ergeben das Ganze', rep.year.reduce((s, y) => s + y.n, 0) === rep.all.n); const g = L.sweep(P, L.DEF, 'orN', [15, 30], 'rr', [1, 2], '2024-01-01', {}); t('Raster = Einzellauf', g[1][0].is.n + g[1][0].oos.n === rep.all.n && Math.abs(g[1][0].is.avg - rep.is.avg) < 1e-12); }
{ const r = L.run(P, { news: 'only' }, { news: new Set([P.days[3].dk, P.days[9].dk]) }); t('News-Filter', r.days === 2); t('Wochentag-Filter', L.run(P, { wd: [1, 0, 0, 0, 0] }).trades.every((x) => x.wd === 1)); t('Nur Long', L.run(P, { dir: 'long' }).trades.every((x) => x.dir === 1)); }

/* Trade-Rat */
{ const src = R.fromMinutes(S, L.offsetter(day.tz), day.hour), H = 5, a = R.run(src, { H }), F = R.features(src.D);
  t('Rat: 720 Varianten', a.nVar === 720); t('Rat: Fächer geordnet', a.fan.length === H && a.fan.every((f) => f.every((x, i) => !i || x >= f[i - 1])));
  const D2 = src.D.slice(0, 200), F2 = R.features(D2); t('Rat: Merkmale nur aus der Vergangenheit', F2.every((f, i) => !f ? !F[i] : JSON.stringify(f) === JSON.stringify(F[i])));
  t('Rat: Stop und Ziel auf der richtigen Seite', a.top.every((v) => v.d * (v.ent - v.stop) > 0 && v.d * (v.tgt - v.ent) > 0)); t('Rat: Ausgänge ergeben 100 %', a.top.every((v) => Math.abs(v.ends[0] + v.ends[1] + v.ends[2] - 1) < 1e-9));
  t('Rat: Ergebnis zwischen Stop und Ziel', (() => { let g = true; for (const v of R.variants(H).filter((_, i) => i % 37 === 0)) for (let i = 70; i < src.D.length - 7; i += 11) { const r = R.outcome(src.D, src.B, i, F[i].atr, v, 0); if (r === r && r > v.rr + 1e-9) g = false; } return g; })());
  const rows = Array.from({ length: 400 }, (_, i) => { const c = 100 + i; return [1.6e9 + i * 86400, c - 0.5, c + 1, c - 1, c]; }), up = R.run(R.fromDaily(rows), { H: 3, costPct: 0 }); t('Rat: reiner Aufwärtstrend → Long', up.best.d === 1 && up.up.all === 1); t('Rat: Richtung wählbar', R.run(src, { H, dir: -1 }).best.d === -1); }
console.log(`${ok} ok, ${bad} Fehler`); process.exit(bad ? 1 : 0);
