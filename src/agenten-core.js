/* Agenten-Team – Rechenkern (Dez 2026). Läuft im Browser und in Node (test-agenten.js), ohne Oberfläche und ohne Netz.
   Jeder Agent bekommt nur echte Trades aus dem Journal und gibt Befunde mit Anzahl, Größe und Unsicherheit zurück.
   Grundregeln: zu wenig Daten = „zu wenig Daten“; viele Vergleiche auf einmal werden herausgerechnet (Permutation über alle Gruppen);
   was auf älteren Trades ausgesucht wurde, muss auf den neueren bestehen; ein Muster zählt erst, wenn der Gegenredner es nicht umwirft. */
'use strict';
const AgCore = (() => {
  const mean = (a) => { let s = 0; for (const x of a) s += x; return a.length ? s / a.length : 0; };
  const sd = (a) => { const n = a.length; if (n < 2) return 0; const m = mean(a); let s = 0; for (const x of a) s += (x - m) * (x - m); return Math.sqrt(s / (n - 1)); };
  const quant = (s, q) => s[Math.min(s.length - 1, Math.max(0, Math.round(q * (s.length - 1))))];
  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const ok = (v) => v != null && isFinite(v);
  /* Trades mit R-Wert, in der Reihenfolge, in der sie gehandelt wurden (Journal-Reihenfolge) */
  const mitR = (T) => T.filter((t) => ok(t.r));

  function kern(T) {
    const r = mitR(T).map((t) => t.r), n = r.length; if (!n) return { n: 0 };
    const m = mean(r), s = sd(r), se = s / Math.sqrt(n), w = r.filter((x) => x > 0).length;
    return { n, m, s, lo: m - 1.96 * se, hi: m + 1.96 * se, wr: w / n * 100, sum: m * n, brauch: m > 0 && s > 0 ? Math.ceil(Math.pow(1.96 * s / m, 2)) : null };
  }

  /* ---------- Muster-Sucher ---------- */
  function gruppen(T, teile) {
    const G = new Map(), add = (dim, k, i) => { if (k == null || k === '') return; const id = dim + '|' + k; if (!G.has(id)) G.set(id, { dim, k: String(k), i: [] }); G.get(id).i.push(i); };
    const vor = new Map(), nr = new Map();
    T.forEach((t, i) => {
      const z = teile ? teile(t) : null;
      if (z) { if (z.h != null) { const a = Math.floor(z.h / 2) * 2; add('Uhrzeit', String(a).padStart(2, '0') + ' bis ' + String(a + 2).padStart(2, '0') + ' Uhr', i); } if (z.wd != null) add('Wochentag', ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'][z.wd], i); }
      add('Richtung', t.side > 0 ? 'Long' : 'Short', i); add('Markt', t.sym, i); add('Strategie', t.setup, i);
      if (t.exitT > t.entryT) { const d = (t.exitT - t.entryT) / 60; add('Haltedauer', d < 15 ? 'unter 15 Minuten' : d < 60 ? '15 bis 60 Minuten' : d < 240 ? '1 bis 4 Stunden' : 'über 4 Stunden', i); }
      if (t.replay != null) {
        const c = (nr.get(t.replay) || 0) + 1; nr.set(t.replay, c); add('Trade in der Session', c >= 4 ? 'ab dem 4.' : c + '.', i);
        const p = vor.get(t.replay); if (p != null) add('Trade davor', p > 0 ? 'nach einem Gewinn' : 'nach einem Verlust', i); vor.set(t.replay, t.pnl != null ? t.pnl : t.r);
      }
      if (t.rulesTotal) add('Checkliste', t.rulesOk ? 'alle Regeln erfüllt' : 'Regeln offen', i);
    });
    return [...G.values()];
  }
  function muster(T0, teile, N) {
    const T = mitR(T0), n = T.length, MIN = 15; if (n < 40) return { n, zuWenig: 40 - n, L: [] };
    const G = gruppen(T, teile).filter((g) => g.i.length >= MIN && n - g.i.length >= MIN), r = Float64Array.from(T, (t) => t.r);
    let S = 0; for (const x of r) S += x; const s = sd(r) || 1e-9;
    const z = (sum, k) => (sum / k - (S - sum) / (n - k)) / (s * Math.sqrt(1 / k + 1 / (n - k)));
    for (const g of G) { let q = 0; for (const i of g.i) q += r[i]; g.n = g.i.length; g.m = q / g.n; g.rest = (S - q) / (n - g.n); g.z = z(q, g.n); }
    /* Alle Gruppen zusammen mischen: Wie groß wird der auffälligste Unterschied, wenn es gar kein Muster gibt? */
    const R = rng(23), p = r.slice(), mx = []; N = N || 400;
    for (let k = 0; k < N; k++) { for (let i = n - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)), x = p[i]; p[i] = p[j]; p[j] = x; } let b = 0; for (const g of G) { let q = 0; for (const i of g.i) q += p[i]; const v = Math.abs(z(q, g.n)); if (v > b) b = v; } mx.push(b); }
    for (const g of G) { let c = 0; for (const b of mx) if (b >= Math.abs(g.z)) c++; g.p = (1 + c) / (N + 1); g.ids = g.i.map((i) => T[i].id); }
    G.sort((a, b) => Math.abs(b.z) - Math.abs(a.z));
    return { n, geprueft: G.length, L: G, T };
  }

  /* die auffälligsten Gruppen ohne Spiegelbild (gibt es nur Long und Short, sagt die zweite Zeile dasselbe wie die erste) */
  const oben = (m, k) => m.L.filter((g, i) => !m.L.slice(0, i).some((h) => h.dim === g.dim && Math.abs(Math.abs(h.z) - Math.abs(g.z)) < 1e-9 && h.n + g.n === m.n)).slice(0, k);

  /* ---------- Gegenredner: drei Versuche, eine Behauptung umzuwerfen ---------- */
  function kritik(T, g) {
    const n = T.length, inG = new Uint8Array(n); for (const i of g.i) inG[i] = 1;
    const diff = (f) => { let a = 0, na = 0, b = 0, nb = 0; for (let i = 0; i < n; i++) { if (!f(i)) continue; if (inG[i]) { a += T[i].r; na++; } else { b += T[i].r; nb++; } } return na >= 5 && nb >= 5 ? a / na - b / nb : null; };
    const v = Math.sign(g.z), mitte = Math.floor(n / 2);
    const h1 = diff((i) => i < mitte), h2 = diff((i) => i >= mitte);
    const top = new Set(g.i.slice().sort((a, b) => v * (T[b].r - T[a].r)).slice(0, 3)), ohne = diff((i) => !top.has(i));
    const P = [['Zufall', g.p < 0.05, g.p < 0.05 ? 'beim Würfeln käme das nur in ' + Math.max(1, Math.round(g.p * 100)) + ' von 100 Fällen vor' : 'so ein Unterschied entsteht auch beim Würfeln in ' + Math.round(g.p * 100) + ' von 100 Fällen'],
      ['Früher und später', h1 != null && h2 != null && Math.sign(h1) === v && Math.sign(h2) === v, h1 == null || h2 == null ? 'eine Hälfte hat zu wenig Trades' : Math.sign(h1) === v && Math.sign(h2) === v ? 'in beiden Hälften deiner Trades gleich' : 'nur in einer Hälfte deiner Trades da'],
      ['Ohne die 3 extremsten', ohne != null && Math.sign(ohne) === v, ohne != null && Math.sign(ohne) === v ? 'bleibt ohne die 3 stärksten Trades' : 'hängt an 3 einzelnen Trades']];
    const k = P.filter((x) => x[1]).length; return { P, k, urteil: k === 3 ? 'hält' : P[0][1] || k === 2 ? 'wackelt' : 'fällt' };
  }

  /* ---------- Ausstiegs-Prüfer ----------
     MFE ist bis zum Ausstieg gemessen: War die MFE mindestens x R, hätte ein Ziel bei x R sicher gegriffen. Ziele weiter als das eigene kann man daraus nicht ablesen. */
  function ausstieg(T0) {
    const T = mitR(T0).filter((t) => ok(t.mfeR) && !(t.partials && t.partials.length > 1)), n = T.length; if (n < 40) return { n, zuWenig: 40 - n };
    const c = (t) => (ok(t.gross) && ok(t.pnl) && t.risk > 0 ? Math.max(0, (t.gross - t.pnl) / t.risk) : 0);
    const f = (t, x) => (t.mfeR >= x - 1e-9 ? x - c(t) : t.r), cut = Math.floor(n * 0.65), A = T.slice(0, cut), B = T.slice(cut);
    const tp = T.filter((t) => t.reason === 'TP' && ok(t.plannedR)); let L = [];
    for (let x = 0.5; x <= 6.001; x += 0.25) { if (tp.filter((t) => t.plannedR < x - 1e-9).length > n * 0.05) break; L.push({ x, a: mean(A.map((t) => f(t, x) - t.r)), b: B.map((t) => f(t, x) - t.r) }); }
    const win = T.filter((t) => t.r > 0 && ok(t.maeR)).map((t) => t.maeR).sort((a, b) => a - b);
    const o = { n, jetzt: mean(T.map((t) => t.r)), mae90: win.length >= 20 ? quant(win, 0.9) : null, gewinner: win.length, ids: null };
    if (!L.length) return o; L.sort((p, q) => q.a - p.a); const b = L[0], se = sd(b.b) / Math.sqrt(b.b.length || 1);
    o.best = { x: b.x, alt: b.a, neu: mean(b.b), nNeu: b.b.length, sicher: b.a > 0.05 && mean(b.b) > 0 && mean(b.b) > 1.28 * se };
    const lie = T.filter((t) => t.r <= 0 && t.mfeR >= 1); o.verschenkt = { n: lie.length, von: T.filter((t) => t.r <= 0).length, ids: lie.map((t) => t.id) };
    return o;
  }

  /* ---------- Risiko-Prüfer ---------- */
  function risiko(T0) {
    const T = T0.filter((t) => ok(t.pnl)), n = T.length; if (!n) return { n: 0 };
    const ohne = T.filter((t) => t.sl == null), letzte = T.slice(-20), rk = T.map((t) => t.risk).filter((x) => x > 0).sort((a, b) => a - b), med = rk.length ? quant(rk, 0.5) : null;
    const gross = med ? T.filter((t) => t.risk > med * 1.6) : [], ueber = T.filter((t) => ok(t.r) && t.r < -1.25), r = mitR(T).map((t) => t.r), o = { n, ohne: ohne.length, ohneIds: ohne.map((t) => t.id), ohneNeu: letzte.filter((t) => t.sl == null).length, med, gross: gross.length, grossIds: gross.map((t) => t.id), ueber: ueber.length, ueberIds: ueber.map((t) => t.id) };
    if (r.length >= 30) { const R = rng(5), D = [], S = []; for (let k = 0; k < 1500; k++) { let e = 0, p = 0, d = 0, s = 0, ms = 0; for (let i = 0; i < 100; i++) { const x = r[Math.floor(R() * r.length)]; e += x; if (e > p) p = e; if (p - e > d) d = p - e; if (x <= 0) { s++; if (s > ms) ms = s; } else s = 0; } D.push(d); S.push(ms); } D.sort((a, b) => a - b); S.sort((a, b) => a - b); o.dd50 = quant(D, 0.5); o.dd95 = quant(D, 0.95); o.serie50 = quant(S, 0.5); o.serie95 = quant(S, 0.95); }
    return o;
  }

  /* ---------- Disziplin ---------- */
  function disziplin(T) {
    const n = T.length, L = T.filter((t) => t.rulesTotal), ja = kern(L.filter((t) => t.rulesOk)), nein = kern(L.filter((t) => !t.rulesOk)), neu = T.slice(-20), oN = neu.filter((t) => !String(t.note || '').trim());
    return { n, mitListe: L.length, ja, nein, unterschied: ja.n >= 10 && nein.n >= 10 ? ja.m - nein.m : null, neinIds: L.filter((t) => !t.rulesOk).map((t) => t.id), ohneNotiz: oN.length, von: neu.length, ohneNotizIds: oN.map((t) => t.id), ohneStrategie: neu.filter((t) => !t.setup).length, ohneStrategieIds: neu.filter((t) => !t.setup).map((t) => t.id) };
  }

  /* ---------- Strategie-Vergleich und Trainer ---------- */
  function strategien(T) {
    const M = new Map(); for (const t of mitR(T)) { if (!t.setup) continue; if (!M.has(t.setup)) M.set(t.setup, []); M.get(t.setup).push(t); }
    return [...M.entries()].map(([name, L]) => { const k = kern(L), h = Math.floor(L.length / 2), a = kern(L.slice(0, h)), b = kern(L.slice(h)); let u = 'offen', fehlt = null;
      if (k.n < 30) { u = 'zu wenig'; fehlt = 30 - k.n; } else if (k.lo > 0) u = 'Vorteil'; else if (k.hi < 0) u = 'Nachteil'; else if (k.brauch) fehlt = Math.max(0, k.brauch - k.n);
      const mk = new Map(); for (const t of L) mk.set(t.sym, (mk.get(t.sym) || 0) + 1);
      return Object.assign({ name, urteil: u, fehlt, haelften: k.n >= 20 ? [a.m, b.m] : null, markt: [...mk.entries()].sort((x, y) => y[1] - x[1])[0][0], ids: L.map((t) => t.id) }, k); }).sort((a, b) => b.lo - a.lo);
  }
  /* Was bringt als Nächstes am meisten Wissen? Zuerst die Strategie im Plus, der am wenigsten Trades bis zum klaren Urteil fehlen. */
  function trainer(S) {
    const a = S.filter((s) => s.m > 0 && s.fehlt > 0 && s.fehlt <= 400).sort((x, y) => x.fehlt - y.fehlt); if (a.length) return { art: 'weiter', s: a[0] };
    const c = S.filter((s) => s.urteil === 'zu wenig').sort((x, y) => x.fehlt - y.fehlt); if (c.length) return { art: 'weiter', s: c[0] };
    const d = S.filter((s) => s.urteil === 'Nachteil')[0]; if (d) return { art: 'weg', s: d };
    const e = S.filter((s) => s.urteil === 'Vorteil')[0]; if (e) return { art: 'halten', s: e };
    return S.length ? { art: 'labor', s: S[0] } : { art: 'start' };
  }

  /* ---------- Aufpasser im laufenden Replay: nur der jetzige Stand, keine Zukunft ---------- */
  function wache(x) {
    const W = [], L = x.zu || [], g = x.grenzen || {}, r2 = (v) => Math.round(v * 100) / 100;
    for (const o of x.offen || []) {
      const n = o.side > 0 ? 'Long' : 'Short';
      if (o.sl == null) W.push({ id: 'sl' + o.id, k: 'warn', t: n + ' läuft ohne Stop-Loss.' });
      else if (o.slInit != null && (o.side > 0 ? o.sl < o.slInit : o.sl > o.slInit)) W.push({ id: 'weit' + o.id, k: 'warn', t: 'Stop bei ' + n + ' weiter weg geschoben als geplant.' });
      if (g.risiko > 0 && x.konto > 0 && o.risk > 0 && o.risk / x.konto * 100 > g.risiko * 1.02) W.push({ id: 'gr' + o.id, k: 'warn', t: n + ' riskiert ' + String(r2(o.risk / x.konto * 100)).replace('.', ',') + ' % vom Konto, deine Grenze ist ' + String(g.risiko).replace('.', ',') + ' %.' });
      const l = L[L.length - 1]; if (l && l.pnl < 0 && o.entryT >= l.exitT && o.entryT - l.exitT < 300) W.push({ id: 'rev' + o.id, k: 'warn', t: 'Einstieg weniger als 5 Minuten nach einem Verlust. War das ein geplantes Setup?' });
    }
    let s = 0; for (let i = L.length - 1; i >= 0 && L[i].pnl < 0; i--) s++;
    if (g.serie > 0 && s >= g.serie) W.push({ id: 'serie' + s, k: 'warn', t: s + ' Verluste in Folge. Deine Regel sagt: Pause.' });
    if (g.trades > 0 && L.length + (x.offen || []).length > g.trades) W.push({ id: 'viele' + L.length, k: 'warn', t: (L.length + (x.offen || []).length) + ' Trades in dieser Session, dein Limit ist ' + g.trades + '.' });
    return W;
  }

  /* ---------- Strategie-Jäger: Auswahl nur auf dem älteren Zeitraum, der neuere entscheidet ---------- */
  function jagdWahl(Z, K) {
    const best = new Map(); for (const z of Z) { if (!(z.is.n >= 100 && z.is.avg > 0)) continue; const k = z.markt + '|' + z.vorlage; if (!best.has(k) || best.get(k).is.t < z.is.t) best.set(k, z); }
    const W = [...best.values()].sort((a, b) => b.is.t - a.is.t).slice(0, K || 10); for (const z of W) z.haelt = z.oos.n >= 30 && z.oos.avg > 0 && z.oos.t > 1.645;
    return { geprueft: Z.length, W, zufall: W.length * 0.05, haelt: W.filter((z) => z.haelt).length };
  }
  return { kern, muster, oben, kritik, ausstieg, risiko, disziplin, strategien, trainer, wache, jagdWahl, mitR, rng, mean, sd };
})();
if (typeof module !== 'undefined') module.exports = { AgCore };
