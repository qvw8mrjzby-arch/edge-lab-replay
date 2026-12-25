/* Trade-Rat – Rechenkern (Dez 2026). Reine Rechnung, keine Meinung: rechnet Hunderte Varianten (Richtung × Einstieg × Stop × Ziel × Haltedauer)
   für jeden Tag der Historie durch und schaut, was an den Tagen funktioniert hat, die dem heutigen am ähnlichsten waren.
   Schutz vor Selbstbetrug: Auswahl nur auf den älteren ähnlichen Tagen, Gegenprobe auf den neueren, dazu ein Zufalls-Test
   (wie gut wäre die beste Variante auf zufällig gezogenen Tagen gewesen?). Merkmale eines Tages nutzen nur Kurse bis zu dessen Schluss. */
'use strict';
function ratFactory() {
  const ENT = [['mkt', 0], ['pull', 0.25], ['pull', 0.5], ['pull', 1], ['brk', 0.25], ['brk', 0.5]];
  const STP = [0.5, 0.75, 1, 1.5, 2, 3], TGT = [0.75, 1, 1.5, 2, 3], HOLD = [0.5, 1];
  const mean = (a) => a.reduce((s, x) => s + x, 0) / (a.length || 1);
  const rng = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const quant = (s, q) => { if (!s.length) return null; const p = q * (s.length - 1), i = Math.floor(p), f = p - i; return s[i] + (s[Math.min(s.length - 1, i + 1)] - s[i]) * f; };

  /* Aus 1-Minuten-Kerzen: Handelstage und 15-Minuten-Kerzen. S = { n,T,O,H,L,C,inv,mul }, off(t) = Zeitzonen-Versatz, hour = Tagesbeginn */
  function fromMinutes(S, off, hour) {
    const u = S.mul / S.inv, D = [], b = { h: [], l: [], c: [], o: [] }; let k0 = null, d = null, q0 = null;
    for (let i = 0; i < S.n; i++) {
      const t = S.T[i], k = Math.floor((t + off(t) - hour * 3600) / 86400), q = Math.floor(t / 900);
      if (k !== k0) { k0 = k; d = { t, k, o: S.O[i] * u, h: S.H[i] * u, l: S.L[i] * u, c: S.C[i] * u, b0: b.c.length, b1: 0, n: 0 }; D.push(d); q0 = null; }
      const h = S.H[i] * u, l = S.L[i] * u, c = S.C[i] * u;
      if (q !== q0) { q0 = q; b.o.push(S.O[i] * u); b.h.push(h); b.l.push(l); b.c.push(c); }
      else { const z = b.c.length - 1; if (h > b.h[z]) b.h[z] = h; if (l < b.l[z]) b.l[z] = l; b.c[z] = c; }
      if (h > d.h) d.h = h; if (l < d.l) d.l = l; d.c = c; d.n++; d.b1 = b.c.length - 1; d.t1 = t;
    }
    /* Rumpftage (Sonntagabend, Feiertage) nicht als eigener Handelstag: an den Vortag anhängen */
    const R = []; for (const x of D) { const p = R[R.length - 1]; if (x.n < 240 && p) { p.h = Math.max(p.h, x.h); p.l = Math.min(p.l, x.l); p.c = x.c; p.b1 = x.b1; p.t1 = x.t1; p.n += x.n; } else R.push(x); }
    return { D: R, B: { o: Float64Array.from(b.o), h: Float64Array.from(b.h), l: Float64Array.from(b.l), c: Float64Array.from(b.c) }, res: '15 Minuten' };
  }
  /* Aus Tageskerzen [t,o,h,l,c]: jeder Tag ist genau eine Kerze */
  function fromDaily(rows) {
    const D = rows.map((r, i) => ({ t: r[0], t1: r[0], k: i, o: r[1], h: r[2], l: r[3], c: r[4], b0: i, b1: i, n: 1 }));
    return { D, B: { o: Float64Array.from(rows, (r) => r[1]), h: Float64Array.from(rows, (r) => r[2]), l: Float64Array.from(rows, (r) => r[3]), c: Float64Array.from(rows, (r) => r[4]) }, res: 'Tageskerzen' };
  }

  function features(D) {
    const n = D.length, c = D.map((d) => d.c), sma = (i, p) => { if (i < p - 1) return NaN; let s = 0; for (let j = i - p + 1; j <= i; j++) s += c[j]; return s / p; };
    const atr = new Array(n).fill(NaN); let a = 0;
    for (let i = 0; i < n; i++) { const tr = i ? Math.max(D[i].h - D[i].l, Math.abs(D[i].h - c[i - 1]), Math.abs(D[i].l - c[i - 1])) : D[i].h - D[i].l; if (i < 14) { a += tr; if (i === 13) { a /= 14; atr[i] = a; } } else { a = (a * 13 + tr) / 14; atr[i] = a; } }
    const rsi = new Array(n).fill(NaN); let g = 0, l = 0;
    for (let i = 1; i < n; i++) { const d = c[i] - c[i - 1], u = Math.max(d, 0), w = Math.max(-d, 0); if (i <= 14) { g += u / 14; l += w / 14; if (i === 14) rsi[i] = l ? 100 - 100 / (1 + g / l) : 100; } else { g = (g * 13 + u) / 14; l = (l * 13 + w) / 14; rsi[i] = l ? 100 - 100 / (1 + g / l) : 100; } }
    const F = [];
    for (let i = 0; i < n; i++) {
      if (i < 60) { F.push(null); continue; }
      let hh = -Infinity, ll = Infinity; for (let j = i - 19; j <= i; j++) { hh = Math.max(hh, D[j].h); ll = Math.min(ll, D[j].l); }
      const s20 = sma(i, 20), s50 = sma(i, 50), A = atr[i]; let below = 0, cnt = 0; for (let j = Math.max(14, i - 250); j < i; j++) { cnt++; if (atr[j] / c[j] < A / c[i]) below++; }
      F.push({ s20, s50, s200: sma(i, 200), atr: A, rsi: rsi[i], hh, ll, vol: cnt ? below / cnt : 0.5,
        v: [(c[i] - s20) / A, (s20 - s50) / A, (c[i] - c[i - 5]) / A, (rsi[i] - 50) / 15, hh > ll ? (c[i] - ll) / (hh - ll) * 2 - 1 : 0, (cnt ? below / cnt : 0.5) * 2 - 1, (c[i] - c[i - 1]) / A] });
    }
    return F;
  }
  const WGT = [1, 1, 1, 0.8, 1, 0.9, 0.6];

  function variants(H, dir) {
    const V = [], holds = [...new Set(HOLD.map((x) => Math.max(1, Math.round(H * x))))];
    for (const d of [1, -1]) { if (dir && d !== dir) continue; for (const e of ENT) for (const s of STP) for (const t of TGT) for (const h of holds) V.push({ d, e: e[0], ex: e[1], s, rr: t, h }); }
    return V;
  }
  let WHY = 0; /* letzter Ausstieg: 1 Stop, 2 Ziel, 3 Zeit */
  /* Ergebnis einer Variante ab Tag i (Signal = Schluss Tag i). NaN = Einstieg nicht ausgelöst. */
  function outcome(D, B, i, atr, v, cost) {
    const c = D[i].c, d = v.d, b0 = D[i].b1 + 1, endDay = Math.min(D.length - 1, i + v.h), bE = D[endDay].b1;
    let ent = c, j = b0;
    if (v.e === 'mkt') { ent = B.o[b0]; }
    else {
      const px = v.e === 'pull' ? c - d * v.ex * atr : c + d * v.ex * atr, last = D[Math.min(D.length - 1, i + Math.max(1, Math.ceil(v.h / 2)))].b1; let ok = false;
      for (; j <= last; j++) {
        if (v.e === 'pull' ? (d > 0 ? B.l[j] < px : B.h[j] > px) : (d > 0 ? B.h[j] >= px : B.l[j] <= px)) {
          /* Kurslücke: Rücklauf-Order wird besser, Ausbruch-Order schlechter gefüllt */
          ent = v.e === 'pull' ? (d > 0 ? Math.min(px, B.o[j]) : Math.max(px, B.o[j])) : (d > 0 ? Math.max(px, B.o[j]) : Math.min(px, B.o[j])); ok = true; break;
        }
      }
      if (!ok) return NaN;
    }
    const risk = v.s * atr, st = ent - d * risk, tg = ent + d * risk * v.rr, k = cost / risk;
    for (let q = j; q <= bE; q++) {
      const lo = B.l[q], hi = B.h[q];
      if (d > 0 ? lo <= st : hi >= st) { const x = q > j && (d > 0 ? B.o[q] < st : B.o[q] > st) ? B.o[q] : st; WHY = 1; return d * (x - ent) / risk - k; }
      /* In der Einstiegskerze zählt das Ziel bei Limit-/Stop-Einstiegen nicht: die Reihenfolge ist unbekannt */
      if ((q > j || v.e === 'mkt') && (d > 0 ? hi >= tg : lo <= tg)) { WHY = 2; return v.rr - k; }
    }
    WHY = 3; return d * (B.c[bE] - ent) / risk - k;
  }

  function stat(row, idx) { let n = 0, w = 0, s = 0, q = 0, m = 0; for (const i of idx) { const r = row[i]; m++; if (r !== r) continue; n++; s += r; q += r * r; if (r > 0) w++; } const a = n ? s / n : 0, sd = n > 1 ? Math.sqrt(Math.max(0, (q - n * a * a) / (n - 1))) : 0; return { n, wr: n ? w / n : 0, avg: a, se: n > 1 ? sd / Math.sqrt(n) : 9, fill: m ? n / m : 0 }; }

  function run(src, o, onProg) {
    const { D, B } = src, H = o.H, N = D.length, F = features(D), costPct = o.costPct == null ? 0.0002 : o.costPct;
    const now = N - 1, f0 = F[now]; if (!f0) throw new Error('Zu wenig Historie für diesen Markt.');
    /* auswertbare Tage: Ergebnis muss vollständig in der Vergangenheit liegen */
    const pool = []; for (let i = 60; i < N - H - 1; i++) if (F[i] && F[i].atr > 0) pool.push(i);
    if (pool.length < 120) throw new Error('Zu wenig Historie (mindestens 180 Handelstage).');
    const V = variants(H, o.dir || 0), M = V.map(() => new Float32Array(N).fill(NaN));
    for (let v = 0; v < V.length; v++) { const row = M[v]; for (const i of pool) row[i] = outcome(D, B, i, F[i].atr, V[v], D[i].c * costPct); if (onProg && v % 24 === 0) onProg(v / V.length); }

    /* Zwillings-Tage: ähnlichste Tage, mit Mindestabstand, damit nicht dieselbe Bewegung mehrfach zählt */
    const gap = Math.max(1, Math.round(H / 2)), K = Math.max(40, Math.min(140, Math.round(pool.length * 0.12)));
    const dist = pool.map((i) => { let s = 0; for (let k = 0; k < WGT.length; k++) { const x = F[i].v[k] - f0.v[k]; s += WGT[k] * x * x; } return [s, i]; }).sort((a, b) => a[0] - b[0]);
    const pick = (order, k) => { const T = new Uint8Array(N), out = []; for (const i of order) { let ok = true; for (let q = Math.max(0, i - gap + 1); q < Math.min(N, i + gap); q++) if (T[q]) { ok = false; break; } if (ok) { T[i] = 1; out.push(i); if (out.length >= k) break; } } return out; };
    const near = pick(dist.map((x) => x[1]), K).sort((a, b) => a - b), cut = Math.floor(near.length * 0.65), A = near.slice(0, cut), Z = near.slice(cut);

    /* Bewertung: Ø R auf den ähnlichen Tagen, zur Mitte aller Tage hin gedämpft, minus eine Unsicherheit */
    const m0 = 40, base = M.map((r) => stat(r, pool));
    const score = (s, b) => { if (s.n < 12) return -9; const w = s.n / (s.n + m0); return s.avg * w + b.avg * (1 - w) - 0.7 * s.se; };
    const best = (idx) => { let bi = -1, bs = -Infinity; for (let v = 0; v < V.length; v++) { const s = score(stat(M[v], idx), base[v]); if (s > bs) { bs = s; bi = v; } } return [bi, bs]; };
    const list = V.map((v, i) => { const a = stat(M[i], A), z = stat(M[i], Z), all = stat(M[i], near), b = base[i], w = all.n / (all.n + m0); return { ...v, i, a, z, all, b, sc: score(a, b), p: all.wr * w + b.wr * (1 - w), ev: all.avg * w + b.avg * (1 - w) }; });
    const top = list.slice().sort((x, y) => y.sc - x.sc);
    const pickBest = top[0], safe = list.filter((x) => x.rr >= 0.75 && x.a.n >= 12 && x.a.avg > 0).sort((x, y) => (y.a.wr - y.a.se * 0.2) - (x.a.wr - x.a.se * 0.2))[0] || null;
    if (onProg) onProg(0.92);

    /* Zufalls-Test: gleich viele zufällige Tage ziehen, dort die beste Variante suchen */
    const R = rng(20261225), rounds = 120; let better = 0;
    for (let k = 0; k < rounds; k++) { const sh = pool.slice(); for (let i = sh.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); const x = sh[i]; sh[i] = sh[j]; sh[j] = x; } if (best(pick(sh, cut))[1] >= pickBest.sc) better++; if (onProg && k % 20 === 0) onProg(0.92 + 0.07 * k / rounds); }

    /* Fächer: wie liefen die Kurse nach den Zwillings-Tagen weiter (in ATR, auf heute übertragen) */
    const fan = []; for (let h = 1; h <= H; h++) { const x = near.map((i) => (D[i + h].c - D[i].c) / F[i].atr).sort((a, b) => a - b); fan.push([0.1, 0.25, 0.5, 0.75, 0.9].map((q) => D[now].c + quant(x, q) * f0.atr)); }
    const up = (idx) => idx.filter((i) => D[i + H].c > D[i].c).length / idx.length;
    const fwd = (idx) => mean(idx.map((i) => (D[i + H].c - D[i].c) / F[i].atr));
    /* Teil-Auswertungen für einzelne Agenten */
    const z0 = f0.v[0], ext = pool.filter((i) => Math.abs(F[i].v[0] - z0) < 0.35), hi0 = f0.v[4], brk = pool.filter((i) => Math.abs(F[i].v[4] - hi0) < 0.15);
    const mon = new Date(D[now].t1 * 1000).getUTCMonth(), seas = pool.filter((i) => new Date(D[i].t1 * 1000).getUTCMonth() === mon);
    const yrs = new Set(seas.map((i) => new Date(D[i].t1 * 1000).getUTCFullYear())).size;
    const px = (v) => { const c = D[now].c, e = v.e === 'mkt' ? c : v.e === 'pull' ? c - v.d * v.ex * f0.atr : c + v.d * v.ex * f0.atr, r = v.s * f0.atr; return { ent: e, stop: e - v.d * r, tgt: e + v.d * r * v.rr }; };
    /* Ausgänge an den Zwillings-Tagen: Ziel / Stop / Zeit */
    const ends = (v) => { const e = [0, 0, 0, 0]; let n = 0; for (const i of near) { const r = outcome(D, B, i, F[i].atr, v, D[i].c * costPct); if (r !== r) continue; e[WHY]++; n++; } return n ? [e[2] / n, e[1] / n, e[3] / n] : [0, 0, 0]; };
    const slim = (x) => ({ ends: ends(x), d: x.d, e: x.e, ex: x.ex, s: x.s, rr: x.rr, h: x.h, i: x.i, sc: x.sc, p: x.p, ev: x.ev, a: x.a, z: x.z, all: x.all, b: x.b, ...px(x) });
    if (onProg) onProg(1);
    return {
      res: src.res, days: N, from: D[0].t, now: { t: D[now].t1, c: D[now].c, o: D[now].o, h: D[now].h, l: D[now].l }, H, nVar: V.length, nSim: V.length * pool.length, pool: pool.length, near: near.length,
      f: { s20: f0.s20, s50: f0.s50, s200: f0.s200, atr: f0.atr, rsi: f0.rsi, hh: f0.hh, ll: f0.ll, vol: f0.vol, v: f0.v },
      best: slim(pickBest), safe: safe && slim(safe), top: top.slice(0, 12).map(slim), cloud: list.map((x) => [+x.all.wr.toFixed(3), +x.all.avg.toFixed(3), x.d, x.all.n]),
      chance: better / rounds, fan, twins: near.slice(-6).map((i) => ({ t: D[i].t1, r: (D[i + H].c - D[i].c) / D[i].c * 100 })),
      up: { near: up(near), all: up(pool), fwd: fwd(near), fwdAll: fwd(pool) },
      ext: { n: ext.length, up: ext.length ? up(ext) : null, z: z0 }, brk: { n: brk.length, up: brk.length ? up(brk) : null, pos: (hi0 + 1) / 2 }, seas: { n: seas.length, up: seas.length ? up(seas) : null, yrs, mon },
      c: D.slice(-90).map((d) => [d.t1, d.o, d.h, d.l, d.c]), wk: (() => { const w = D.slice(-6, -1); return { h: Math.max(...w.map((d) => d.h)), l: Math.min(...w.map((d) => d.l)) }; })(), pd: { h: D[now - 1].h, l: D[now - 1].l, c: D[now - 1].c }
    };
  }
  return { fromMinutes, fromDaily, features, variants, outcome, run };
}
const RatCore = ratFactory();
if (typeof module !== 'undefined') module.exports = Object.assign(module.exports || {}, { RatCore, ratFactory });
