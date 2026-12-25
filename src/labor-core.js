/* Strategie-Labor – Rechenkern (Dez 2026). Läuft im Web Worker, im Browser und in Node (test-labor.js).
   Testet Regel-Strategien auf 1-Minuten-Kerzen seit 2020. Grundregeln:
   · Signal erst auf dem Schlusskurs der Signalkerze, Einstieg frühestens zur nächsten Minute (kein Blick in die Zukunft)
   · Liegen Stop und Ziel in derselben Minute, zählt der Stop; Kurslücken über den Stop werden zum schlechteren Kurs ausgeführt
   · Alle Levels (Vortag, Overnight, VWAP, ADR, Trend) nur aus Kerzen vor dem Signal
   Preise laufen intern als Ganzzahlen (Einheit = mul/inv aus der Datei). */
'use strict';
function labFactory() {
  const CH = 2048;
  /* ---------- Binärformat lesen (siehe tools/build-bin.mjs) ---------- */
  function decode(u8) {
    if (u8[0] !== 69 || u8[1] !== 76 || u8[2] !== 66 || u8[3] !== 49) throw new Error('Unbekanntes Kursformat.');
    const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
    const n = dv.getUint32(4, true), inv = dv.getUint32(8, true), mul = dv.getUint32(12, true);
    const T = new Uint32Array(n), O = new Int32Array(n), H = new Int32Array(n), L = new Int32Array(n), C = new Int32Array(n), V = new Uint32Array(n);
    let p = 16, pt = 0, pc = 0;
    const vi = () => { let b = u8[p++]; if (b < 128) return b; let x = b & 127, m = 128; do { b = u8[p++]; x += (b & 127) * m; m *= 128; } while (b > 127); return x; };
    const zz = () => { const v = vi(); return v & 1 ? -(v + 1) / 2 : v / 2; };
    for (let a = 0; a < n; a += CH) {
      const e = Math.min(n, a + CH); let i;
      for (i = a; i < e; i++) T[i] = pt = pt + (zz() + 1) * 60;
      for (i = a; i < e; i++) O[i] = zz();
      for (i = a; i < e; i++) H[i] = zz();
      for (i = a; i < e; i++) L[i] = zz();
      for (i = a; i < e; i++) { const o = pc + O[i], c = o + zz(); O[i] = o; C[i] = pc = c; H[i] += o > c ? o : c; L[i] = (o < c ? o : c) - L[i]; }
      for (i = a; i < e; i++) V[i] = vi();
    }
    if (p !== u8.length) throw new Error('Kursdatei unvollständig.');
    return { n, inv, mul, T, O, H, L, C, V };
  }
  function concat(parts) {
    let n = 0; for (const p of parts) n += p.n;
    const inv = Math.max(...parts.map((p) => p.inv));
    /* gemeinsame Einheit: kleinster Schritt über alle Monate */
    const g = (a, b) => (b ? g(b, a % b) : a); let mul = 0; for (const p of parts) mul = g(mul, p.mul * (inv / p.inv));
    const S = { n, inv, mul, T: new Uint32Array(n), O: new Int32Array(n), H: new Int32Array(n), L: new Int32Array(n), C: new Int32Array(n), V: new Uint32Array(n) };
    let at = 0;
    for (const p of parts) {
      const f = p.mul * (inv / p.inv) / mul;
      S.T.set(p.T, at); S.V.set(p.V, at);
      for (const k of ['O', 'H', 'L', 'C']) { if (f === 1) S[k].set(p[k], at); else { const s = p[k], d = S[k]; for (let i = 0; i < p.n; i++) d[at + i] = s[i] * f; } }
      at += p.n;
    }
    return S;
  }

  /* ---------- Zeitzonen ohne Date-Objekte je Kerze ---------- */
  const DTF = {};
  function rawOff(tz, t) {
    const f = DTF[tz] || (DTF[tz] = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }));
    const p = {}; for (const x of f.formatToParts(new Date(t * 1000))) p[x.type] = +x.value;
    return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) / 1000 - Math.floor(t / 60) * 60;
  }
  function offsetter(tz) {
    const days = new Map(), hours = new Map();
    return (t) => {
      const d = Math.floor(t / 86400); let o = days.get(d);
      if (o === undefined) { const a = rawOff(tz, d * 86400), b = rawOff(tz, d * 86400 + 86399); o = a === b ? a : null; days.set(d, o); }
      if (o !== null) return o;
      const h = Math.floor(t / 3600); let x = hours.get(h); if (x === undefined) { x = rawOff(tz, h * 3600); hours.set(h, x); }
      return x;
    };
  }

  /* Handelsfenster (Ortszeit der Börse, Minuten seit Mitternacht) */
  const SESS = {
    ny: { name: 'New York', tz: 'America/New_York', open: 570, close: 960 },
    ldn: { name: 'London', tz: 'Europe/London', open: 480, close: 990 },
    xetra: { name: 'Xetra', tz: 'Europe/Berlin', open: 540, close: 1050 }
  };

  /* ---------- Vorbereitung: Tage, Levels, VWAP ---------- */
  function prep(S, sessKey, dayCfg) {
    const { n, T, O, H, L, C, V } = S, W = SESS[sessKey];
    const same = dayCfg.tz === W.tz, offW = offsetter(W.tz), offD = same ? offW : offsetter(dayCfg.tz), dh = (dayCfg.hour || 0) * 3600;
    const MD = new Int16Array(n), VW = new Float32Array(n), SD = new Float32Array(n);
    const sess = [], days = [];
    let sk = null, s = null, cur = null, sv = 0, sp = 0, sq = 0, ref = 0;
    for (let i = 0; i < n; i++) {
      const t = T[i], ow = offW(t), lt = t + ow, md = Math.floor((lt % 86400) / 60), od = same ? ow : offD(t), k = Math.floor((t + od - dh) / 86400);
      MD[i] = md;
      if (k !== sk) { sk = k; s = { i0: i, i1: i, h: H[i], l: L[i], c: C[i] }; sess.push(s); sv = sp = sq = 0; ref = C[i]; }
      s.i1 = i; if (H[i] > s.h) s.h = H[i]; if (L[i] < s.l) s.l = L[i]; s.c = C[i];
      const tp = (H[i] + L[i] + C[i]) / 3 - ref, v = V[i]; sv += v; sp += tp * v; sq += tp * tp * v;
      if (sv > 0) { const m = sp / sv; VW[i] = ref + m; SD[i] = Math.sqrt(Math.max(0, sq / sv - m * m)); } else { VW[i] = C[i]; SD[i] = 0; }
      if (md >= W.open && md < W.close) {
        const dk = Math.floor(lt / 86400);
        if (!cur || cur.dk !== dk) { cur = { dk, wd: ((dk + 4) % 7 + 7) % 7, i0: i, i1: i, si: sess.length - 1, cnt: 0 }; days.push(cur); }
        cur.i1 = i; cur.cnt++;
      }
    }
    /* Tageswerte nur aus der Vergangenheit */
    const full = (x) => x.i1 - x.i0 >= 299;
    const need = (W.close - W.open) * 0.6, out = [], cl = [];
    let last = null;
    for (const d of days) {
      if (d.cnt < need || MD[d.i0] > W.open + 5) continue; /* verkürzte Tage/Feiertage auslassen */
      let q = d.si - 1; while (q >= 0 && !full(sess[q])) q--;
      const rng = []; for (let j = q; j >= 0 && rng.length < 14; j--) if (full(sess[j])) rng.push(sess[j].h - sess[j].l);
      d.s0 = sess[d.si].i0; d.pd = q >= 0 ? sess[q] : null;
      d.adr = rng.length >= 10 ? rng.reduce((a, b) => a + b, 0) / rng.length : 0;
      d.pc = last ? C[last.i1] : null; d.gapDays = last ? d.dk - last.dk : 99;
      d.sma = cl.length >= 20 ? cl.slice(-20).reduce((a, b) => a + b, 0) / 20 : null;
      let onh = -Infinity, onl = Infinity; for (let i = d.s0; i < d.i0; i++) { if (H[i] > onh) onh = H[i]; if (L[i] < onl) onl = L[i]; }
      d.onh = d.i0 - d.s0 >= 30 ? onh : null; d.onl = d.i0 - d.s0 >= 30 ? onl : null;
      cl.push(C[d.i1]); last = d;
      if (d.pd && d.adr > 0) out.push(d);
    }
    return { S, W, sessKey, MD, VW, SD, days: out, agg: new Map(), ema: new Map() };
  }
  /* Kerzen eines Timeframes über die ganze Reihe (Raster in UTC-Minuten; 9:30 und 9:00 liegen bei 1–30 Min. immer auf dem Raster) */
  function aggOf(P, tf) {
    if (P.agg.has(tf)) return P.agg.get(tf);
    const { n, T, O, H, L, C } = P.S, st = tf * 60, m = Math.ceil(n / tf) + 5000;
    let a = { I0: new Uint32Array(n), I1: new Uint32Array(n), O: new Int32Array(n), H: new Int32Array(n), L: new Int32Array(n), C: new Int32Array(n), of: new Uint32Array(n) }, k = -1, key = -1;
    for (let i = 0; i < n; i++) {
      const b = Math.floor(T[i] / st);
      if (b !== key) { key = b; k++; a.I0[k] = i; a.O[k] = O[i]; a.H[k] = H[i]; a.L[k] = L[i]; }
      else { if (H[i] > a.H[k]) a.H[k] = H[i]; if (L[i] < a.L[k]) a.L[k] = L[i]; }
      a.C[k] = C[i]; a.I1[k] = i; a.of[i] = k;
    }
    const cnt = k + 1; void m;
    a = { n: cnt, tf, I0: a.I0.slice(0, cnt), I1: a.I1.slice(0, cnt), O: a.O.slice(0, cnt), H: a.H.slice(0, cnt), L: a.L.slice(0, cnt), C: a.C.slice(0, cnt), of: a.of };
    const atr = new Float32Array(cnt); let v = a.H[0] - a.L[0]; atr[0] = v;
    for (let j = 1; j < cnt; j++) { const tr = Math.max(a.H[j] - a.L[j], Math.abs(a.H[j] - a.C[j - 1]), Math.abs(a.L[j] - a.C[j - 1])); v += (tr - v) / 14; atr[j] = v; }
    a.atr = atr;
    if (P.agg.size >= 3) { const f = P.agg.keys().next().value; P.agg.delete(f); for (const q of [...P.ema.keys()]) if (q.startsWith(f + '|')) P.ema.delete(q); }
    P.agg.set(tf, a); return a;
  }
  function emaOf(P, tf, per) {
    const key = tf + '|' + per; if (P.ema.has(key)) return P.ema.get(key);
    const a = aggOf(P, tf), e = new Float32Array(a.n), f = 2 / (per + 1); let v = a.C[0];
    for (let j = 0; j < a.n; j++) { v += (a.C[j] - v) * f; e[j] = v; }
    if (P.ema.size > 40) P.ema.clear();
    P.ema.set(key, e); return e;
  }

  const DEF = {
    sig: 'orb', tf: 5, dir: 'both', from: 0, to: 150, exit: 385, maxT: 1,
    orN: 15, lvl: 'both', wickOnly: true, sigma: 2, emaF: 9, emaS: 21, fvgMin: 2, fvgAge: 24, gapMin: 0.15, gapMax: 0.8, gapDir: 'fade', timeDir: 'with',
    entry: 'market', retr: 50, ttl: 30,
    stop: 'struct', stopAtr: 1.5, stopAdr: 15, swingN: 5, minStop: 3, maxStop: 80,
    tgt: 'r', rr: 2, be: 0,
    wd: [1, 1, 1, 1, 1], vwap: 'off', trend: 'off', news: 'all', sweep: 0, disc: false, adrMax: 0,
    cost: 1, y0: 0, y1: 0
  };

  /* Ein Trade Minute für Minute. Liefert [Ergebnis in R brutto, Ausstiegs-Index, Ausstiegskurs, Grund, MAE in R, MFE in R] */
  const SIM = { r: 0, i: 0, px: 0, why: 0, mae: 0, mfe: 0 };
  function sim(S, i, dir, ent, stop, tgt, iEnd, be) {
    const { O, H, L, C } = S, risk = Math.abs(ent - stop); let st = stop, moved = false, best = 0, worst = 0;
    for (let j = i; j <= iEnd; j++) {
      const hi = H[j], lo = L[j], op = O[j];
      const adv = dir > 0 ? lo : hi, fav = dir > 0 ? hi : lo;
      if (dir > 0 ? adv <= st : adv >= st) {
        const px = j > i && (dir > 0 ? op < st : op > st) ? op : st; /* Lücke über den Stop: schlechterer Kurs */
        worst = Math.min(worst, dir * (px - ent));
        SIM.r = dir * (px - ent) / risk; SIM.i = j; SIM.px = px; SIM.why = moved ? 3 : 1; SIM.mae = worst / risk; SIM.mfe = best / risk; return SIM;
      }
      if (dir * (adv - ent) < worst) worst = dir * (adv - ent);
      if (dir * (fav - ent) > best) best = dir * (fav - ent);
      if (tgt !== null && (dir > 0 ? fav >= tgt : fav <= tgt)) { SIM.r = dir * (tgt - ent) / risk; SIM.i = j; SIM.px = tgt; SIM.why = 2; SIM.mae = worst / risk; SIM.mfe = dir * (tgt - ent) / risk; return SIM; }
      if (be > 0 && !moved && best >= be * risk) { moved = true; st = ent; } /* gilt ab der nächsten Minute */
    }
    SIM.r = dir * (C[iEnd] - ent) / risk; SIM.i = iEnd; SIM.px = C[iEnd]; SIM.why = 4; SIM.mae = worst / risk; SIM.mfe = best / risk; return SIM;
  }

  /* ---------- Testlauf ---------- */
  function run(P, cfgIn, opt) {
    const c = Object.assign({}, DEF, cfgIn), S = P.S, { T, O, H, L, C } = S, unit = S.mul / S.inv, open = P.W.open, len = P.W.close - open;
    opt = opt || {};
    const A = aggOf(P, c.tf), eF = c.sig === 'ema' ? emaOf(P, c.tf, c.emaF) : null, eS = c.sig === 'ema' ? emaOf(P, c.tf, c.emaS) : null;
    const cost = c.cost / unit, exitMin = Math.min(len - 1, c.exit), news = opt.news || null, out = [];
    const y0 = c.y0 ? Date.UTC(c.y0, 0, 1) / 86400000 : -Infinity, y1 = c.y1 ? Date.UTC(c.y1, 11, 31) / 86400000 : Infinity;
    const L4 = new Float64Array(4), up4 = [1, 0, 1, 0]; /* PDH, PDL, ONH, ONL */
    let used = 0;
    for (const d of P.days) {
      if (d.dk < y0 || d.dk > y1) continue;
      if (d.wd < 1 || d.wd > 5 || !c.wd[d.wd - 1]) continue;
      if (c.news !== 'all' && news) { const is = news.has(d.dk); if (c.news === 'only' ? !is : is) continue; }
      used++;
      /* letzter Index mit Minute ≤ Ausstiegszeit */
      let iEnd = d.i1; while (iEnd > d.i0 && P.MD[iEnd] - open > exitMin) iEnd--;
      const adr = d.adr, minR = adr * c.minStop / 100, maxR = adr * c.maxStop / 100, buf = Math.max(1, adr * 0.002);
      L4[0] = d.pd.h; L4[1] = d.pd.l; L4[2] = d.onh === null ? NaN : d.onh; L4[3] = d.onl === null ? NaN : d.onl;
      const usePd = c.lvl !== 'on', useOn = c.lvl !== 'pd';
      /* schon vor der Eröffnung genommene Vortages-Levels sind verbraucht */
      const st4 = [0, 0, 0, 0], ex4 = [0, 0, 0, 0], since = [0, 0, 0, 0];
      if (d.onh !== null) { if (d.onh > L4[0]) st4[0] = 9; if (d.onl < L4[1]) st4[1] = 9; }
      let swLo = -1e9, swHi = -1e9; /* Minute des letzten Sweeps unten/oben (Filter) */
      const fl = [st4[0], st4[1], 0, 0];
      let orH = -Infinity, orL = Infinity, dayH = d.onh === null ? H[d.i0] : Math.max(d.onh, H[d.i0]), dayL = d.onl === null ? L[d.i0] : Math.min(d.onl, L[d.i0]);
      const gaps = []; let nT = 0, busy = -1, pend = null;
      const k0 = A.of[d.i0];

      const enter = (i, dir, ref, sigI) => {
        /* i = Index der Einstiegsminute, ref = Struktur-Stop */
        if (i > iEnd - 1) return false;
        const ent = O[i]; return place(i, dir, ent, ref, sigI, true);
      };
      const place = (i, dir, ent, ref, sigI, mkt) => {
        let dist;
        if (c.stop === 'atr') dist = c.stopAtr * A.atr[A.of[sigI]];
        else if (c.stop === 'adr') dist = adr * c.stopAdr / 100;
        else {
          let r0 = ref;
          if (c.stop === 'swing') { const k = A.of[sigI]; r0 = dir > 0 ? Infinity : -Infinity; for (let q = Math.max(0, k - c.swingN + 1); q <= k; q++) r0 = dir > 0 ? Math.min(r0, A.L[q]) : Math.max(r0, A.H[q]); }
          dist = dir * (ent - r0) + buf;
        }
        if (!(dist > 0)) return false; /* Kurs ist schon hinter dem Stop */
        if (dist < minR) dist = minR;
        if (dist > maxR) return false;
        dist = Math.max(1, Math.round(dist));
        const stop = ent - dir * dist; let tgt = null;
        if (c.tgt === 'r') tgt = ent + dir * Math.round(dist * c.rr);
        else if (c.tgt === 'vwap') { const v = Math.round(P.VW[sigI]); if (dir * (v - ent) < dist * 0.3) return false; tgt = v; }
        else if (c.tgt === 'pc') { if (d.pc === null || dir * (d.pc - ent) < dist * 0.2) return false; tgt = d.pc; }
        else if (c.tgt === 'liq') {
          /* nächste Liquidität in Richtung des Trades, mindestens 0,5R entfernt */
          let b = null; for (const x of [L4[0], L4[1], L4[2], L4[3], dayH, dayL]) if (x === x && dir * (x - ent) >= dist * 0.5 && (b === null || dir * (x - b) < 0)) b = x;
          tgt = b === null ? ent + dir * Math.round(dist * c.rr) : b;
        }
        const x = sim(S, i, dir, ent, stop, tgt, iEnd, c.be);
        const t = { i, x: x.i, dir, ent, stop, tgt, px: x.px, why: x.why, r: x.r - cost / dist, mae: x.mae, mfe: x.mfe, dist, m: P.MD[i] - open, wd: d.wd, dk: d.dk, opp: 0, sig: sigI };
        if (opt.base) { const y = sim(S, i, -dir, ent, ent + dir * dist, tgt === null ? null : 2 * ent - tgt, iEnd, c.be); t.opp = y.r - cost / dist; }
        void mkt; out.push(t); nT++; busy = t.x; return true;
      };
      const filters = (dir, i) => {
        if (c.dir === 'long' && dir < 0 || c.dir === 'short' && dir > 0) return false;
        const px = C[i];
        if (c.vwap !== 'off') { const on = dir * (px - P.VW[i]) > 0; if (c.vwap === 'with' ? !on : on) return false; }
        if (c.trend !== 'off') { if (d.sma === null) return false; const on = dir * (d.pd.c - d.sma) > 0; if (c.trend === 'with' ? !on : on) return false; }
        if (c.sweep > 0) { const m = P.MD[i] - open; if (m - (dir > 0 ? swLo : swHi) > c.sweep) return false; }
        if (c.disc) { const mid = (dayH + dayL) / 2; if (dir * (mid - px) < 0) return false; }
        if (c.adrMax > 0 && dayH - dayL > adr * c.adrMax / 100) return false;
        return true;
      };

      if (c.sig === 'gap') {
        const g = d.pc === null || d.gapDays > 4 ? 0 : O[d.i0] - d.pc, pct = d.pc ? Math.abs(g) / d.pc * 100 : 0;
        if (g !== 0 && pct >= c.gapMin && pct <= c.gapMax) { const dir = (c.gapDir === 'fade' ? -1 : 1) * Math.sign(g); if (filters(dir, d.i0)) enter(d.i0 + 1, dir, O[d.i0] - dir * Math.abs(g), d.i0); }
        continue;
      }
      for (let k = k0; k < A.n; k++) {
        const i0 = A.I0[k], i1 = A.I1[k]; if (i0 > iEnd || i0 > d.i1) break;
        const m0 = P.MD[i0] - open, m1 = P.MD[i1] - open, h = A.H[k], l = A.L[k], cl = A.C[k], pcl = k > 0 ? A.C[k - 1] : cl;
        let sd = 0, ref = 0;
        /* 1. wartende Limit-Order (Rücklauf) in dieser Kerze? Minute für Minute, erst ab der Minute nach dem Signal */
        if (pend) {
          for (let j = Math.max(i0, pend.from); j <= i1 && pend; j++) {
            const mj = P.MD[j] - open;
            if (mj > pend.till || j > iEnd - 1) { pend = null; break; }
            if (pend.dir > 0 ? L[j] < pend.px : H[j] > pend.px) { /* erst wenn der Kurs durch das Limit läuft */
              const px = pend.dir > 0 ? Math.min(pend.px, O[j]) : Math.max(pend.px, O[j]), q = pend; pend = null;
              place(j, q.dir, px, q.ref, q.sigI, false);
            }
          }
        }
        /* 2. Zustände fortschreiben (mit der fertigen Kerze) */
        for (let q = 0; q < 4; q++) {
          const lv = L4[q]; if (lv !== lv) continue;
          const isUp = up4[q];
          if (fl[q] === 0 && (isUp ? h > lv : l < lv)) { fl[q] = 1; if (isUp) swHi = m1; else swLo = m1; }
        }
        const inOr = m0 < c.orN;
        if (c.sig === 'orb' && inOr) { if (h > orH) orH = h; if (l < orL) orL = l; }
        const live = m1 >= c.from && m1 <= c.to && nT < c.maxT && i1 > busy && !pend;

        /* 3. Auslöser */
        if (c.sig === 'orb') {
          if (!inOr && orH > orL) { if (cl > orH && (pcl <= orH || m0 - c.tf < c.orN)) { sd = 1; ref = orL; } else if (cl < orL && (pcl >= orL || m0 - c.tf < c.orN)) { sd = -1; ref = orH; } if (sd && c.stop === 'mid') ref = (orH + orL) / 2; }
        } else if (c.sig === 'brk') {
          for (let q = 0; q < 4 && !sd; q++) {
            const lv = L4[q]; if (lv !== lv || (q < 2 ? !usePd : !useOn) || st4[q]) continue;
            if (up4[q] ? cl > lv : cl < lv) { st4[q] = 1; sd = up4[q] ? 1 : -1; ref = up4[q] ? Math.min(l, A.L[Math.max(0, k - 1)]) : Math.max(h, A.H[Math.max(0, k - 1)]); }
          }
        } else if (c.sig === 'swp') {
          for (let q = 0; q < 4; q++) {
            const lv = L4[q]; if (lv !== lv || (q < 2 ? !usePd : !useOn) || st4[q] > 1) continue;
            const isUp = up4[q];
            if (st4[q] === 0 && (isUp ? h > lv : l < lv)) { st4[q] = 1; ex4[q] = isUp ? h : l; since[q] = k; }
            if (st4[q] === 1) {
              ex4[q] = isUp ? Math.max(ex4[q], h) : Math.min(ex4[q], l);
              const back = isUp ? cl < lv : cl > lv;
              if (back) { st4[q] = 2; if (!sd) { sd = isUp ? -1 : 1; ref = ex4[q]; } }
              else if (c.wickOnly || k - since[q] >= 6) st4[q] = 3; /* Schlusskurs jenseits: kein Sweep, sondern Ausbruch */
            }
          }
        } else if (c.sig === 'vwx' || c.sig === 'vwf') {
          if (k > k0) {
            const v1 = P.VW[i1], v0 = P.VW[A.I1[k - 1]];
            if (c.sig === 'vwx') { if (pcl <= v0 && cl > v1) sd = 1; else if (pcl >= v0 && cl < v1) sd = -1; }
            else { const s1 = P.SD[i1] * c.sigma, s0 = P.SD[A.I1[k - 1]] * c.sigma; if (pcl < v0 - s0 && cl >= v1 - s1) sd = 1; else if (pcl > v0 + s0 && cl <= v1 + s1) sd = -1; }
            ref = sd > 0 ? Math.min(l, A.L[k - 1]) : Math.max(h, A.H[k - 1]);
          }
        } else if (c.sig === 'ema') {
          if (k > 0) { if (eF[k - 1] <= eS[k - 1] && eF[k] > eS[k]) sd = 1; else if (eF[k - 1] >= eS[k - 1] && eF[k] < eS[k]) sd = -1; ref = sd > 0 ? Math.min(l, A.L[k - 1]) : Math.max(h, A.H[k - 1]); }
        } else if (c.sig === 'fvg' || c.sig === 'ifvg') {
          for (let q = gaps.length - 1; q >= 0; q--) {
            const g = gaps[q]; if (k - g.k > c.fvgAge) { gaps.splice(q, 1); continue; }
            if (c.sig === 'ifvg') {
              if (g.d < 0 ? cl > g.top : cl < g.bot) { gaps.splice(q, 1); if (!sd) { sd = -g.d; ref = 0; for (let z = Math.max(0, k - c.swingN + 1), f = 1; z <= k; z++, f = 0) ref = f ? (sd > 0 ? A.L[z] : A.H[z]) : sd > 0 ? Math.min(ref, A.L[z]) : Math.max(ref, A.H[z]); } }
            } else {
              const thru = g.d > 0 ? cl < g.bot : cl > g.top; if (thru) { gaps.splice(q, 1); continue; }
              const touch = g.d > 0 ? l <= g.top && cl > g.top : h >= g.bot && cl < g.bot;
              if (touch) { gaps.splice(q, 1); if (!sd) { sd = g.d; ref = sd > 0 ? Math.min(l, g.bot) : Math.max(h, g.top); } }
            }
          }
          if (k >= 2 && A.I0[k - 2] >= d.s0) {
            const mn = adr * c.fvgMin / 100;
            if (l - A.H[k - 2] >= mn && l > A.H[k - 2]) gaps.push({ d: 1, k, bot: A.H[k - 2], top: l });
            else if (A.L[k - 2] - h >= mn && A.L[k - 2] > h) gaps.push({ d: -1, k, bot: h, top: A.L[k - 2] });
          }
        } else if (c.sig === 'time') {
          if (m1 >= c.from && nT === 0 && !pend) { const mv = Math.sign(cl - O[d.i0]); sd = c.timeDir === 'long' ? 1 : c.timeDir === 'short' ? -1 : c.timeDir === 'with' ? mv : -mv; ref = 0; let hh = -Infinity, ll = Infinity; for (let z = k0; z <= k; z++) { hh = Math.max(hh, A.H[z]); ll = Math.min(ll, A.L[z]); } ref = sd > 0 ? ll : hh; }
        }
        if (h > dayH) dayH = h; if (l < dayL) dayL = l;

        /* 4. Filter und Einstieg zur nächsten Minute */
        if (sd && live && filters(sd, i1)) {
          if (c.entry === 'limit') {
            const back = Math.abs(cl - ref) * c.retr / 100;
            if (back >= 1) pend = { dir: sd, px: Math.round(cl - sd * back), ref, sigI: i1, from: i1 + 1, till: m1 + c.ttl };
          } else enter(i1 + 1, sd, ref, i1);
        }
        if (nT >= c.maxT) break;
      }
    }
    return { trades: out, days: used, cfg: c, unit };
  }

  /* ---------- Auswertung ---------- */
  function basic(rs) {
    const n = rs.length; if (!n) return { n: 0, sum: 0, avg: 0, wr: 0, pf: null, dd: 0, streak: 0, sd: 0, t: 0, lo: 0, hi: 0, aw: 0, al: 0 };
    let sum = 0, w = 0, gp = 0, gl = 0, eq = 0, pk = 0, dd = 0, st = 0, ms = 0, sq = 0;
    for (const r of rs) { sum += r; sq += r * r; if (r > 0) { w++; gp += r; st = 0; } else { gl -= r; st++; if (st > ms) ms = st; } eq += r; if (eq > pk) pk = eq; if (pk - eq > dd) dd = pk - eq; }
    const avg = sum / n, sd = n > 1 ? Math.sqrt(Math.max(0, (sq - n * avg * avg) / (n - 1))) : 0, se = sd / Math.sqrt(n);
    return { n, sum, avg, wr: w / n * 100, pf: gl > 0 ? gp / gl : null, dd, streak: ms, sd, t: se > 0 ? avg / se : 0, lo: avg - 1.96 * se, hi: avg + 1.96 * se, aw: w ? gp / w : 0, al: n - w ? gl / (n - w) : 0 };
  }
  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const quant = (a, q) => a[Math.min(a.length - 1, Math.max(0, Math.round(q * (a.length - 1))))];
  /* Reihenfolge der Trades 1000-mal mischen → welcher Rückschlag ist normal? */
  function mcDD(rs, N) {
    const n = rs.length; if (n < 10) return null; const R = rng(7), a = Float64Array.from(rs), dds = [];
    for (let k = 0; k < (N || 1000); k++) { for (let i = n - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)), x = a[i]; a[i] = a[j]; a[j] = x; } let eq = 0, pk = 0, dd = 0; for (let i = 0; i < n; i++) { eq += a[i]; if (eq > pk) pk = eq; if (pk - eq > dd) dd = pk - eq; } dds.push(dd); }
    dds.sort((x, y) => x - y); return { p50: quant(dds, 0.5), p95: quant(dds, 0.95) };
  }
  /* Gleiche Einstiege, gleiche Stops – aber die Richtung wird gewürfelt. Wie oft ist Würfeln besser? */
  function vsRandom(tr, N) {
    const n = tr.length; if (n < 10) return null; const R = rng(11), sum = tr.reduce((s, t) => s + t.r, 0), all = []; let below = 0; N = N || 1000;
    for (let k = 0; k < N; k++) { let s = 0; for (let i = 0; i < n; i++) s += R() < 0.5 ? tr[i].r : tr[i].opp; all.push(s); if (s < sum) below++; }
    all.sort((x, y) => x - y); return { better: below / N * 100, p5: quant(all, 0.05), p50: quant(all, 0.5), p95: quant(all, 0.95) };
  }
  const isoOf = (dk) => new Date(dk * 86400000).toISOString().slice(0, 10);
  function report(P, res, split) {
    const tr = res.trades, sp = Date.parse(split + 'T00:00:00Z') / 86400000, rs = tr.map((t) => t.r), u = res.unit, T = P.S.T;
    const grp = (f) => { const m = new Map(); for (const t of tr) { const k = f(t); if (!m.has(k)) m.set(k, []); m.get(k).push(t.r); } return [...m.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([k, v]) => { const b = basic(v); return { k, n: b.n, avg: b.avg, sum: b.sum, wr: b.wr }; }); };
    const A = tr.filter((t) => t.dk < sp).map((t) => t.r), B = tr.filter((t) => t.dk >= sp).map((t) => t.r);
    const why = [0, 0, 0, 0, 0]; for (const t of tr) why[t.why]++;
    const dists = tr.map((t) => t.dist * u).sort((a, b) => a - b);
    return {
      all: basic(rs), is: basic(A), oos: basic(B), days: res.days, split,
      mc: mcDD(rs), rnd: vsRandom(tr),
      year: grp((t) => isoOf(t.dk).slice(0, 4)), month: grp((t) => isoOf(t.dk).slice(0, 7)), wd: grp((t) => t.wd), half: grp((t) => Math.floor(t.m / 30) * 30), dir: grp((t) => (t.dir > 0 ? 'Long' : 'Short')),
      why, stopMed: dists.length ? quant(dists, 0.5) : null, costR: dists.length ? res.cfg.cost / quant(dists, 0.5) : null,
      /* MAE der Gewinner: wie weit liefen Gewinner vorher gegen dich (Anteil der Gewinner mit MAE besser als −x R) */
      maeWin: (() => { const w = tr.filter((t) => t.r > 0).map((t) => -t.mae).sort((a, b) => a - b); return w.length ? [quant(w, 0.5), quant(w, 0.8), quant(w, 0.95)] : null; })(),
      mfeLoss: (() => { const l = tr.filter((t) => t.r <= 0); return l.length ? l.filter((t) => t.mfe >= 1).length / l.length * 100 : null; })(),
      trades: tr.map((t) => ({ t: T[t.i], x: T[t.x], st: T[t.sig], dir: t.dir, ent: t.ent * u, stop: t.stop * u, tgt: t.tgt === null ? null : t.tgt * u, px: t.px * u, why: t.why, r: t.r, mae: t.mae, mfe: t.mfe, d: isoOf(t.dk) }))
    };
  }
  /* Raster über zwei Einstellungen; IS und OOS getrennt */
  function sweep(P, cfg, px, xs, py, ys, split, opt, onProg) {
    const sp = Date.parse(split + 'T00:00:00Z') / 86400000, g = []; let done = 0;
    for (const y of ys) { const row = []; for (const x of xs) {
      const c = Object.assign({}, cfg, { [px]: x }); if (py) c[py] = y;
      const tr = run(P, c, { news: opt && opt.news }).trades, a = basic(tr.filter((t) => t.dk < sp).map((t) => t.r)), b = basic(tr.filter((t) => t.dk >= sp).map((t) => t.r));
      row.push({ x, y, is: { n: a.n, avg: a.avg, pf: a.pf, t: a.t }, oos: { n: b.n, avg: b.avg, pf: b.pf, t: b.t } });
      if (onProg) onProg(++done / (xs.length * ys.length));
    } g.push(row); }
    return g;
  }
  return { decode, concat, prep, run, report, sweep, basic, mcDD, vsRandom, SESS, DEF, offsetter, isoOf };
}
const LabCore = labFactory();
if (typeof module !== 'undefined') module.exports = { LabCore, labFactory };
