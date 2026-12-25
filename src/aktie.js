/* Aktien-Analyse (Dez 2026) — fundamentale Prüfung einer Aktie für eine Kaufentscheidung.
   Zahlen: data/fund/<SYM>.json (tools/fetch-fund.mjs: Yahoo-Fundamentals bzw. SEC-10-K, Monatskurse 10 J.).
   Alles wird aus gemeldeten Jahreswerten berechnet; fehlt ein Wert, wird der Punkt nicht bewertet (nie geschätzt).
   Qualitative Punkte: deine eigene Checkliste + optional Jarvis-Websuche (als KI-Recherche gekennzeichnet). */
'use strict';
{
  const { $, $$, esc, num } = J;
  const cache = {};
  const load = sym => cache[sym] || (cache[sym] = J.getJSON(`fund/${sym.replace(/[^A-Z0-9.\-]/gi, '_')}.json`, 6).catch(e => { delete cache[sym]; throw e; }));
  const idx = () => cache._i || (cache._i = J.getJSON('fund/index.json', 6).catch(e => { delete cache._i; throw e; }));
  const ok = v => v != null && isFinite(v);
  const med = a => { const s = a.filter(ok).sort((x, y) => x - y); if (!s.length) return null; const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
  const cagr = (a, b, n) => ok(a) && ok(b) && a > 0 && b > 0 && n > 0 ? (Math.pow(b / a, 1 / n) - 1) * 100 : null;
  const pc = (v, d = 1) => ok(v) ? num(v, d) + ' %' : '–';
  const big = (v, c = '') => { if (!ok(v)) return '–'; const a = Math.abs(v), s = v < 0 ? '−' : ''; const f = a >= 1e12 ? num(a / 1e12, 2) + ' Bio.' : a >= 1e9 ? num(a / 1e9, a >= 1e11 ? 0 : 1) + ' Mrd.' : a >= 1e6 ? num(a / 1e6, 0) + ' Mio.' : num(a, 0); return s + f + (c ? ' ' + c : ''); };
  const p100 = (v, d = 1) => ok(v) ? pc(v * 100, d) : '–';
  const x = (v, d = 1) => ok(v) ? num(v, d) + '×' : '–';

  /* ---------- Kennzahlen ---------- */
  const analyse = (D, o) => {
    const Y = D.y.filter(r => r.rev != null || r.ni != null), n = Y.length, L = Y[n - 1] || {};
    const at = (k, back) => { const r = Y[n - 1 - back]; return r ? r[k] : null; };
    const span = (k, want) => { for (let b = Math.min(want, n - 1); b >= 2; b--) if (ok(at(k, b)) && at(k, b) > 0 && ok(L[k]) && L[k] > 0) return [at(k, b), L[k], b]; return null; };
    const gr = (k, want) => { const s = span(k, want); return s ? { v: cagr(s[0], s[1], s[2]), yrs: s[2] } : null; };
    const div = (a, b) => ok(a) && ok(b) && b !== 0 ? a / b : null;
    const m = (k, r = L) => div(r[k], r.rev);
    const sameCur = !D.fcur || !D.cur || D.fcur === D.cur;
    const price = D.price, sh = L.sh;
    const mcap = sameCur && ok(price) && ok(sh) ? price * sh : null;
    const netDebt = ok(L.debt) || ok(L.cash) ? (L.debt || 0) - (L.cash || 0) : null;
    const ev = ok(mcap) && ok(netDebt) ? mcap + netDebt : mcap;
    const tax = ok(L.tax) && L.tax > 0 && L.tax < .5 ? L.tax : .21;
    const icap = ok(L.ic) && L.ic > 0 ? L.ic : ok(L.eq) ? L.eq + (L.debt || 0) - (L.cash || 0) : null;
    const fcf3 = Y.slice(-3).map(r => r.fcf).filter(ok);
    // Historisches KGV: Jahresend-Kurs aus Monatskursen / EPS des Jahres
    const pxAt = d => { const t = Date.parse(d) / 1000; let best = null; for (const [ts, c] of D.px) if (ts <= t + 20 * 86400) best = c; return best; };
    const histPE = sameCur ? Y.slice(-6, -1).map(r => ok(r.eps) && r.eps > 0 ? div(pxAt(r.d), r.eps) : null).filter(v => ok(v) && v > 0 && v < 400) : [];
    const pe = mcap && ok(L.ni) && L.ni > 0 ? mcap / L.ni : null;
    const dv12 = D.dv.filter(d => d[0] > Date.now() / 1000 - 365 * 86400).reduce((s, d) => s + d[1], 0);
    const shCh = span('sh', 5) ? (span('sh', 5)[1] / span('sh', 5)[0] - 1) * 100 : null;
    const fcfPos = Y.slice(-5).filter(r => ok(r.fcf)); const revUp = Y.slice(-6).map((r, i, a) => i && ok(r.rev) && ok(a[i - 1].rev) ? r.rev > a[i - 1].rev : null).filter(v => v != null);
    const K = {
      revG: gr('rev', 5), epsG: gr('eps', 5), fcfG: gr('fcf', 5), revG1: gr('rev', 1) || (ok(at('rev', 1)) && ok(L.rev) && at('rev', 1) > 0 ? { v: (L.rev / at('rev', 1) - 1) * 100, yrs: 1 } : null),
      gm: m('gp'), om: m('ebit'), nm: m('ni'), fm: m('fcf'), om3: Y[n - 4] ? m('ebit', Y[n - 4]) : null,
      roe: div(L.ni, L.eq), roic: ok(L.ebit) && icap ? L.ebit * (1 - tax) / icap : null,
      ndEbitda: ok(netDebt) && ok(L.ebitda) && L.ebitda > 0 ? netDebt / L.ebitda : null, netDebt,
      cr: div(L.ca, L.cl), eqr: div(L.eq, L.ta), cov: ok(L.ebit) && ok(L.int) && L.int !== 0 ? L.ebit / Math.abs(L.int) : null,
      fcfConv: ok(L.fcf) && ok(L.ni) && L.ni > 0 ? L.fcf / L.ni : null, fcfAllPos: fcfPos.length >= 3 ? fcfPos.every(r => r.fcf > 0) : null, revUpN: revUp.length ? revUp.filter(Boolean).length + '/' + revUp.length : null, revUpR: revUp.length ? revUp.filter(Boolean).length / revUp.length : null,
      mcap, ev, pe, ps: div(mcap, L.rev), pfcf: mcap && ok(L.fcf) && L.fcf > 0 ? mcap / L.fcf : null, fcfY: mcap && ok(L.fcf) ? L.fcf / mcap * 100 : null, evEbit: ev && ok(L.ebit) && L.ebit > 0 ? ev / L.ebit : null, pb: mcap && ok(L.eq) && L.eq > 0 ? mcap / L.eq : null,
      peHist: med(histPE), histN: histPE.length,
      dy: ok(price) && price > 0 && dv12 ? dv12 / price * 100 : 0, payout: ok(L.div) && ok(L.ni) && L.ni > 0 ? Math.abs(L.div) / L.ni * 100 : null,
      shy: mcap ? ((Math.abs(L.div || 0) + Math.abs(L.buy || 0)) / mcap) * 100 : null, shCh,
      fcfBase: fcf3.length ? fcf3.reduce((a, b) => a + b, 0) / fcf3.length : null, sameCur, L, Y, n
    };
    K.peg = ok(K.pe) && K.epsG && K.epsG.v > 0 ? K.pe / K.epsG.v : null;
    // Kursentwicklung
    const px = D.px; const lastPx = price || (px.length ? px[px.length - 1][1] : null);
    const back = mo => px.length > mo ? px[px.length - 1 - mo][1] : null;
    K.p1 = ok(back(12)) && lastPx ? (lastPx / back(12) - 1) * 100 : null; K.p5 = ok(back(60)) && lastPx ? (lastPx / back(60) - 1) * 100 : null;
    K.fromHi = ok(D.hi52) && lastPx ? (lastPx / D.hi52 - 1) * 100 : null;
    // DCF (2 Stufen) + Rückwärts-DCF
    const dcf = g => { if (!ok(K.fcfBase) || K.fcfBase <= 0 || !ok(sh) || !sameCur) return null; let f = K.fcfBase, pv = 0; const r = o.wacc / 100; for (let t = 1; t <= 10; t++) { f *= 1 + (t <= 5 ? g : g / 2) / 100; pv += f / Math.pow(1 + r, t); } const tv = f * (1 + o.tg / 100) / (r - o.tg / 100); pv += tv / Math.pow(1 + r, 10); return (pv - (netDebt || 0)) / sh; };
    K.fair = dcf(o.g); K.mos = ok(K.fair) && ok(price) ? (K.fair / price - 1) * 100 : null;
    if (ok(price) && dcf(0) != null) { let lo = -30, hi = 80; for (let i = 0; i < 60; i++) { const mid = (lo + hi) / 2; (dcf(mid) < price ? lo = mid : hi = mid); } K.impl = (lo + hi) / 2 > 79 ? null : (lo + hi) / 2; }
    return K;
  };

  /* ---------- Prüfpunkte (Faustregeln, offen gelegt) ---------- */
  const checks = (K) => {
    const C = (t, v, pass, val, rule) => ({ t, v: v == null ? null : !!pass, val, rule });
    return [
      ['wachstum', 'Wachstum', [
        C('Umsatzwachstum p. a.', K.revG?.v, K.revG?.v > 5, K.revG ? pc(K.revG.v) + ` (${K.revG.yrs} J.)` : '–', '> 5 % pro Jahr'),
        C('Gewinn je Aktie p. a.', K.epsG?.v, K.epsG?.v > 5, K.epsG ? pc(K.epsG.v) + ` (${K.epsG.yrs} J.)` : '–', '> 5 % pro Jahr'),
        C('Free Cashflow p. a.', K.fcfG?.v, K.fcfG?.v > 0, K.fcfG ? pc(K.fcfG.v) + ` (${K.fcfG.yrs} J.)` : '–', 'wächst'),
        C('Umsatz-Jahre im Plus', K.revUpR, K.revUpR >= .75, K.revUpN || '–', 'mind. 3 von 4'),
      ]],
      ['qualitaet', 'Profitabilität', [
        C('Bruttomarge', K.gm, K.gm > .4, p100(K.gm), '> 40 % (Preissetzungsmacht)'),
        C('Operative Marge (EBIT)', K.om, K.om > .15, p100(K.om), '> 15 %'),
        C('Marge vs. vor 3 Jahren', ok(K.om) && ok(K.om3) ? 1 : null, K.om >= K.om3 - .01, ok(K.om3) ? `${p100(K.om3)} → ${p100(K.om)}` : '–', 'stabil oder steigend'),
        C('Eigenkapitalrendite (ROE)', K.roe, K.roe > .15, p100(K.roe), '> 15 %'),
        C('Kapitalrendite (ROIC)', K.roic, K.roic > .1, p100(K.roic), '> 10 % (über Kapitalkosten)'),
      ]],
      ['bilanz', 'Bilanz', [
        C('Nettoverschuldung / EBITDA', ok(K.netDebt) && K.netDebt <= 0 ? 0 : K.ndEbitda, (ok(K.netDebt) && K.netDebt <= 0) || K.ndEbitda < 2, ok(K.netDebt) && K.netDebt <= 0 ? 'Netto-Cash' : x(K.ndEbitda), '< 2×'),
        C('Liquidität (Current Ratio)', K.cr, K.cr > 1, x(K.cr, 2), '> 1'),
        C('Zinsdeckung (EBIT / Zinsen)', K.cov, K.cov > 5, x(K.cov), '> 5×'),
        C('Eigenkapitalquote', K.eqr, K.eqr > .3, p100(K.eqr), '> 30 %'),
      ]],
      ['cash', 'Cashflow', [
        C('Free Cashflow positiv (5 J.)', K.fcfAllPos, K.fcfAllPos, K.fcfAllPos == null ? '–' : K.fcfAllPos ? 'jedes Jahr' : 'nicht jedes Jahr', 'jedes Jahr'),
        C('FCF-Marge', K.fm, K.fm > .1, p100(K.fm), '> 10 %'),
        C('Gewinn wird zu Cash', K.fcfConv, K.fcfConv > .8, p100(K.fcfConv, 0), 'FCF > 80 % vom Gewinn'),
      ]],
      ['bewertung', 'Bewertung', [
        C('KGV vs. eigener Schnitt', ok(K.pe) && ok(K.peHist) ? 1 : null, K.pe <= K.peHist * 1.1, ok(K.pe) ? `${x(K.pe)} vs. ${x(K.peHist)}` : '–', 'nicht teurer als sonst'),
        C('Free-Cashflow-Rendite', K.fcfY, K.fcfY > 4, pc(K.fcfY), '> 4 %'),
        C('PEG (KGV / Wachstum)', K.peg, K.peg < 1.5, x(K.peg, 2), '< 1,5'),
        C('DCF-Sicherheitsmarge', K.mos, K.mos > 0, ok(K.mos) ? (K.mos > 0 ? '+' : '') + pc(K.mos, 0) : '–', 'fairer Wert über Kurs'),
      ]],
      ['aktionaere', 'Aktionäre', [
        C('Aktienanzahl (5 J.)', K.shCh, K.shCh <= 2, ok(K.shCh) ? (K.shCh > 0 ? '+' : '') + pc(K.shCh) : '–', 'keine Verwässerung'),
        C('Ausschüttungsquote', K.payout, K.payout < 75, pc(K.payout, 0), '< 75 % (falls Dividende)'),
        C('Aktionärsrendite', K.shy, K.shy > 2, pc(K.shy), 'Dividende + Rückkauf > 2 %'),
      ]],
    ].map(([id, name, L]) => { const v = L.filter(c => c.v != null); return { id, name, L, score: v.length ? Math.round(v.filter(c => c.v).length / v.length * 100) : null, n: v.length }; });
  };

  /* ---------- kleine SVG-Diagramme ---------- */
  const bars = (Y, keys, cur) => {
    const R = Y.slice(-10), W = 520, H = 170, pad = 28, all = R.flatMap(r => keys.map(([k]) => r[k])).filter(ok); if (!all.length) return '';
    const mx = Math.max(0, ...all), mn = Math.min(0, ...all), sc = v => H - pad - (v - mn) / (mx - mn || 1) * (H - pad - 10);
    const gw = (W - 20) / R.length, bw = Math.min(16, (gw - 8) / keys.length);
    return `<svg viewBox="0 0 ${W} ${H}" class="ak-bars"><line x1="10" x2="${W - 10}" y1="${sc(0)}" y2="${sc(0)}" class="z"/>${R.map((r, i) => keys.map(([k, , col], j) => ok(r[k]) ? `<rect x="${14 + i * gw + j * (bw + 2)}" y="${Math.min(sc(r[k]), sc(0))}" width="${bw}" height="${Math.max(1, Math.abs(sc(r[k]) - sc(0)))}" rx="2" fill="${col}"><title>${r.d.slice(0, 4)} ${keys[j][1]}: ${big(r[k], cur)}</title></rect>` : '').join('') + `<text x="${14 + i * gw + keys.length * (bw + 2) / 2}" y="${H - 8}">${r.d.slice(2, 4)}</text>`).join('')}</svg>
      <div class="ak-leg">${keys.map(([, n, c]) => `<span><i style="background:${c}"></i>${n}</span>`).join('')}</div>`;
  };
  const line = (px) => { if (px.length < 3) return ''; const W = 520, H = 120, v = px.map(p => p[1]), mx = Math.max(...v), mn = Math.min(...v); const P = px.map((p, i) => `${(i / (px.length - 1) * (W - 10) + 5).toFixed(1)},${(H - 8 - (p[1] - mn) / (mx - mn || 1) * (H - 16)).toFixed(1)}`).join(' '); const up = v[v.length - 1] >= v[0]; return `<svg viewBox="0 0 ${W} ${H}" class="ak-line" preserveAspectRatio="none"><polyline points="${P}" fill="none" stroke="${up ? 'var(--bull)' : 'var(--bear)'}" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>`; };
  const ring = (s, big) => { if (s == null) return `<div class="ak-ring na">–</div>`; const c = 2 * Math.PI * 22, col = s >= 67 ? 'var(--bull)' : s >= 40 ? 'var(--warn)' : 'var(--bear)'; return `<svg class="ak-ring${big ? ' big' : ''}" viewBox="0 0 54 54"><circle cx="27" cy="27" r="22" class="t"/><circle cx="27" cy="27" r="22" stroke="${col}" stroke-dasharray="${c * s / 100} ${c}" transform="rotate(-90 27 27)"/><text x="27" y="31">${s}</text></svg>`; };

  /* ---------- Zusatz-Kennzahlen (v41): Piotroski, Kursrisiko, Dividenden, Szenarien ---------- */
  // Piotroski F-Score: 9 Ja/Nein-Tests aus zwei Geschäftsjahren. Fehlt ein Wert, zählt der Test nicht (nie geraten).
  const fscore = (Y) => {
    const n = Y.length, L = Y[n - 1] || {}, P = Y[n - 2] || {};
    const d = (a, b) => ok(a) && ok(b) && b !== 0 ? a / b : null;
    const T = (t, v, rule) => ({ t, v: v == null ? null : !!v, rule });
    const roaL = d(L.ni, L.ta), roaP = d(P.ni, P.ta), levL = d(L.debt, L.ta), levP = d(P.debt, P.ta), crL = d(L.ca, L.cl), crP = d(P.ca, P.cl);
    const gmL = d(L.gp, L.rev), gmP = d(P.gp, P.rev), atL = d(L.rev, L.ta), atP = d(P.rev, P.ta);
    const both = (a, b, f) => ok(a) && ok(b) ? f(a, b) : null;
    const L9 = [
      T('Gewinn positiv (ROA > 0)', ok(roaL) ? roaL > 0 : null, 'Nettogewinn / Bilanzsumme > 0'),
      T('Operativer Cashflow positiv', ok(L.ocf) ? L.ocf > 0 : null, 'OCF > 0'),
      T('Rendite steigt (ROA)', both(roaL, roaP, (a, b) => a > b), 'ROA höher als im Vorjahr'),
      T('Cashflow über Gewinn', both(L.ocf, L.ni, (a, b) => a > b), 'OCF > Nettogewinn (Gewinnqualität)'),
      T('Verschuldung sinkt', both(levL, levP, (a, b) => a <= b), 'Schulden / Bilanzsumme nicht höher'),
      T('Liquidität steigt', both(crL, crP, (a, b) => a > b), 'Current Ratio höher'),
      T('Keine neuen Aktien', both(L.sh, P.sh, (a, b) => a <= b * 1.005), 'Aktienanzahl nicht gestiegen'),
      T('Bruttomarge steigt', both(gmL, gmP, (a, b) => a > b), 'Bruttomarge höher'),
      T('Kapitalumschlag steigt', both(atL, atP, (a, b) => a > b), 'Umsatz / Bilanzsumme höher'),
    ];
    const v = L9.filter(c => c.v != null);
    return { L: L9, n: v.length, s: v.filter(c => c.v).length, y: L.d ? L.d.slice(0, 4) : '' };
  };
  // Kursrisiko aus Monatskursen
  const risk = (px, price) => {
    if (!px || px.length < 13) return null;
    const c = px.map(p => p[1]); if (ok(price)) c[c.length - 1] = price;
    const ret = c.slice(1).map((v, i) => v / c[i] - 1), r5 = ret.slice(-60);
    const mean = r5.reduce((a, b) => a + b, 0) / r5.length, sd = Math.sqrt(r5.reduce((a, b) => a + (b - mean) ** 2, 0) / Math.max(1, r5.length - 1));
    let pk = c[0], mdd = 0; for (const v of c) { pk = Math.max(pk, v); mdd = Math.min(mdd, v / pk - 1); }
    const yrs = (px[px.length - 1][0] - px[0][0]) / (365.25 * 86400), last = c[c.length - 1];
    const sma = c.slice(-10).reduce((a, b) => a + b, 0) / Math.min(10, c.length);
    let worst12 = null, best12 = null; for (let i = 12; i < c.length; i++) { const r = c[i] / c[i - 12] - 1; worst12 = worst12 == null ? r : Math.min(worst12, r); best12 = best12 == null ? r : Math.max(best12, r); }
    const vol = sd * Math.sqrt(12) * 100, cagr = yrs > 1 ? (Math.pow(last / c[0], 1 / yrs) - 1) * 100 : null;
    return { vol, mdd: mdd * 100, dd: (last / Math.max(...c) - 1) * 100, cagr, yrs, sma, trend: (last / sma - 1) * 100, worst12: worst12 * 100, best12: best12 * 100, posM: r5.filter(r => r > 0).length / r5.length * 100, rr: ok(cagr) && vol > 0 ? cagr / vol : null };
  };
  // Dividenden je Kalenderjahr
  const divs = (dv) => {
    const by = {}; for (const [t, a] of dv || []) { const y = new Date(t * 1000).getUTCFullYear(); by[y] = (by[y] || 0) + a; }
    const nowY = new Date().getFullYear(), ys = Object.keys(by).map(Number).filter(y => y < nowY).sort();
    let streak = 0; for (let i = ys.length - 1; i > 0; i--) { if (ys[i] - ys[i - 1] === 1 && by[ys[i]] >= by[ys[i - 1]] * 0.995) streak++; else break; }
    const g5 = ys.length >= 6 ? cagr(by[ys[ys.length - 6]], by[ys[ys.length - 1]], 5) : null;
    return { by, ys, streak, g5, cur: by[nowY] || 0 };
  };
  // Drei DCF-Szenarien um deine Annahme herum
  const scen = (D, o) => {
    const S = [['Bär', Math.max(-5, o.g - 6), o.wacc + 1.5], ['Basis', o.g, o.wacc], ['Bulle', o.g + 5, Math.max(5, o.wacc - 1)]];
    return S.map(([n, g, w]) => { const K = analyse(D, { g, wacc: w, tg: Math.min(o.tg, w - 1) }); return { n, g, w, fair: K.fair, mos: K.mos }; });
  };
  // Eine Zeile für Screener / Wochen-Kandidaten (wird auch von tools/fetch-fund.mjs benutzt)
  const row = (D, sym) => {
    const K0 = analyse(D, { g: 0, wacc: 9, tg: 2.5 }); const g = Math.round(Math.max(0, Math.min(20, K0.revG?.v ?? K0.fcfG?.v ?? 6)));
    const K = analyse(D, { g, wacc: 9, tg: 2.5 }), S = checks(K), sc = S.filter(s => s.score != null), n = sc.reduce((a, s) => a + s.n, 0);
    if (n < 12) return null;
    const r = v => v == null || !isFinite(v) ? null : +v.toFixed(2), F = fscore(K.Y), R = risk(D.px, D.price);
    const score = Math.round(sc.reduce((a, s) => a + s.score * s.n, 0) / n), bew = S.find(s => s.id === 'bewertung');
    return { sym: sym || D.sym, name: D.name, ex: D.ex, score, bew: bew?.score ?? null, cats: Object.fromEntries(S.map(s => [s.id, s.score])), pe: r(K.pe), peHist: r(K.peHist), fcfY: r(K.fcfY), mos: r(K.mos), impl: r(K.impl), revG: r(K.revG?.v), epsG: r(K.epsG?.v), p1: r(K.p1), p5: r(K.p5), fromHi: r(K.fromHi), price: D.price, cur: D.cur, mcap: K.mcap ? Math.round(K.mcap) : null, dy: r(K.dy), om: r(ok(K.om) ? K.om * 100 : null), roic: r(ok(K.roic) ? K.roic * 100 : null), evEbit: r(K.evEbit), f: F.n >= 6 ? F.s : null, fN: F.n, vol: R ? r(R.vol) : null, fair: r(K.fair) };
  };

  /* ---------- SVG: Kurs mit 10-Monats-Linie, Margen, Dividenden, Vergleich ---------- */
  const pxChart = (px, months) => {
    const P = months ? px.slice(-months - 1) : px; if (P.length < 3) return '';
    const W = 640, H = 170, v = P.map(p => p[1]);
    const sm = P.map((p, i) => { const k = px.indexOf(p); if (k < 9) return null; let s = 0; for (let j = k - 9; j <= k; j++) s += px[j][1]; return s / 10; });
    const all = v.concat(sm.filter(ok)), mx = Math.max(...all), mn = Math.min(...all);
    const X = i => (i / (P.length - 1) * (W - 70) + 4).toFixed(1), Yp = y => (H - 18 - (y - mn) / (mx - mn || 1) * (H - 30)).toFixed(1);
    const pl = v.map((y, i) => `${X(i)},${Yp(y)}`).join(' '), sl = sm.map((y, i) => ok(y) ? `${X(i)},${Yp(y)}` : null).filter(Boolean).join(' ');
    const up = v[v.length - 1] >= v[0], col = up ? 'var(--bull)' : 'var(--bear)';
    const yr = t => new Date(t * 1000).getUTCFullYear(); const ticks = []; let ly = null; P.forEach((p, i) => { const y = yr(p[0]); if (y !== ly && i) ticks.push([i, y]); ly = y; });
    const step = Math.ceil(ticks.length / 8) || 1;
    return `<svg viewBox="0 0 ${W} ${H}" class="ak-pxc"><defs><linearGradient id="akg" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${up ? 'var(--bull)' : 'var(--bear)'}" stop-opacity=".22"/><stop offset="1" stop-color="${up ? 'var(--bull)' : 'var(--bear)'}" stop-opacity="0"/></linearGradient></defs>
      <polygon points="${X(0)},${H - 18} ${pl} ${X(P.length - 1)},${H - 18}" fill="url(#akg)"/>${sl ? `<polyline points="${sl}" class="sma"/>` : ''}<polyline points="${pl}" fill="none" stroke="${col}" stroke-width="2" vector-effect="non-scaling-stroke"/>
      ${ticks.filter((_, i) => i % step === 0).map(([i, y]) => `<text x="${X(i)}" y="${H - 4}">${y}</text>`).join('')}<text x="${W - 4}" y="${+Yp(mx) + 4}" class="r">${num(mx, mx >= 100 ? 0 : 2)}</text><text x="${W - 4}" y="${+Yp(mn) + 4}" class="r">${num(mn, mn >= 100 ? 0 : 2)}</text></svg>`;
  };
  const lines = (Y, keys, fmt = v => num(v * 100, 0) + '%') => {
    const R = Y.slice(-10), W = 520, H = 160, all = R.flatMap(r => keys.map(k => k.f(r))).filter(ok); if (all.length < 2) return '<p class="note">Zu wenig Daten.</p>';
    const mx = Math.max(0, ...all), mn = Math.min(0, ...all), X = i => (i / Math.max(1, R.length - 1) * (W - 60) + 30).toFixed(1), Yp = v => (H - 20 - (v - mn) / (mx - mn || 1) * (H - 34)).toFixed(1);
    return `<svg viewBox="0 0 ${W} ${H}" class="ak-bars"><line x1="26" x2="${W - 26}" y1="${Yp(0)}" y2="${Yp(0)}" class="z"/>${keys.map(k => { const pts = R.map((r, i) => ok(k.f(r)) ? `${X(i)},${Yp(k.f(r))}` : null).filter(Boolean); return `<polyline points="${pts.join(' ')}" fill="none" stroke="${k.c}" stroke-width="2.2" stroke-linejoin="round"/>${R.map((r, i) => ok(k.f(r)) ? `<circle cx="${X(i)}" cy="${Yp(k.f(r))}" r="3" fill="${k.c}"><title>${r.d.slice(0, 4)} ${k.n}: ${fmt(k.f(r))}</title></circle>` : '').join('')}`; }).join('')}${R.map((r, i) => `<text x="${X(i)}" y="${H - 5}">${r.d.slice(2, 4)}</text>`).join('')}</svg><div class="ak-leg">${keys.map(k => `<span><i style="background:${k.c}"></i>${k.n}${ok(k.f(R[R.length - 1])) ? ' ' + fmt(k.f(R[R.length - 1])) : ''}</span>`).join('')}</div>`;
  };
  const divBars = (Dv, cur) => {
    const ys = Dv.ys.slice(-12); if (!ys.length) return '';
    const W = 520, H = 130, mx = Math.max(...ys.map(y => Dv.by[y])), gw = (W - 20) / ys.length;
    return `<svg viewBox="0 0 ${W} ${H}" class="ak-bars">${ys.map((y, i) => { const h = Dv.by[y] / mx * (H - 34); return `<rect x="${12 + i * gw + gw * .2}" y="${H - 18 - h}" width="${gw * .6}" height="${Math.max(1, h)}" rx="3" fill="var(--acc)" opacity="${.45 + .55 * (i + 1) / ys.length}"><title>${y}: ${num(Dv.by[y], 2)} ${cur}</title></rect><text x="${12 + i * gw + gw / 2}" y="${H - 5}">${String(y).slice(2)}</text>`; }).join('')}</svg>`;
  };
  const COLS = ['#6f8dff', '#2fcf9f', '#f5a524', '#ef5d78'];
  const perfChart = (Ds, months = 60) => {
    const W = 640, H = 190, S = Ds.map(D => { const P = D.px.slice(-months - 1); return P.length > 2 ? P.map(p => [p[0], p[1] / P[0][1] * 100]) : null; });
    const all = S.filter(Boolean).flat().map(p => p[1]); if (!all.length) return '';
    const mx = Math.max(...all), mn = Math.min(...all), t0 = Math.min(...S.filter(Boolean).map(s => s[0][0])), t1 = Math.max(...S.filter(Boolean).map(s => s[s.length - 1][0]));
    const X = t => ((t - t0) / (t1 - t0 || 1) * (W - 60) + 6).toFixed(1), Yp = v => (H - 18 - (v - mn) / (mx - mn || 1) * (H - 30)).toFixed(1);
    return `<svg viewBox="0 0 ${W} ${H}" class="ak-pxc"><line x1="6" x2="${W - 54}" y1="${Yp(100)}" y2="${Yp(100)}" class="z"/>${S.map((s, i) => s ? `<polyline points="${s.map(p => `${X(p[0])},${Yp(p[1])}`).join(' ')}" fill="none" stroke="${COLS[i]}" stroke-width="2" vector-effect="non-scaling-stroke"/><text x="${W - 50}" y="${+Yp(s[s.length - 1][1]) + 4}" fill="${COLS[i]}" class="l">${s[s.length - 1][1] >= 100 ? '+' : ''}${num(s[s.length - 1][1] - 100, 0)}%</text>` : '').join('')}</svg>`;
  };

  const QUAL = [['verstehe', 'Ich verstehe, wie das Unternehmen Geld verdient'], ['moat', 'Klarer Burggraben (Marke, Netzwerk, Wechselkosten, Kostenvorteil, Patente)'], ['markt', 'Der Markt wächst langfristig'], ['mgmt', 'Management glaubwürdig, hält selbst Aktien, gute Kapitalverteilung'], ['konk', 'Konkurrenz kann das Geschäft nicht leicht kopieren'], ['risiko', 'Größte Risiken bekannt (Kunden, Regulierung, Schulden, Zyklik)'], ['kat', 'Ich kenne die nächsten Termine (Quartalszahlen, Produkt, Zinsen)'], ['plan', 'Ich weiß, wann ich verkaufe (These falsch, Ziel erreicht, Positionsgröße)']];
  const totalOf = S => { const sc = S.filter(s => s.score != null); return sc.length ? Math.round(sc.reduce((a, s) => a + s.score * s.n, 0) / sc.reduce((a, s) => a + s.n, 0)) : null; };
  const region = sym => /\.DE$/.test(sym) ? 'DE' : /\.[A-Z]{1,3}$/.test(sym) ? 'EU' : 'US';
  const sgn = (v, d = 1) => ok(v) ? (v > 0 ? '+' : '') + num(v, d) + ' %' : '–';
  const cl = v => ok(v) ? (v >= 0 ? 'up' : 'dn') : '';

  J.V.aktie = el => { const { $, $$ } = J.im(el);
    const st = J.S.aktie = J.S.aktie || {}; st.q = st.q || {}; st.wl = st.wl || []; st.cmp = st.cmp || [];
    const o = { g: st.g ?? null, wacc: st.wacc ?? 9, tg: st.tg ?? 2.5 };
    let sym = st.sym || 'AAPL', D = null, list = [], top = null, tab = st.tab || 'an';
    const save = () => J.store.save('aktie');
    const topLoad = () => cache._t || (cache._t = J.getJSON('fund/top.json', 6).catch(e => { delete cache._t; throw e; }));
    const TABS = [['an', 'Analyse'], ['sc', 'Screener'], ['vg', 'Vergleich'], ['wl', 'Watchlist']];
    const shell = () => {
      el.innerHTML = `<div class="page-hd"><div><h1>Aktien-Analyse</h1><p class="mut">Fundamentaler Check vor dem Kauf – aus echten Geschäftsberichten berechnet</p></div><div class="seg" id="aktab">${TABS.map(([k, n]) => `<button data-t="${k}" class="${k === tab ? 'on' : ''}">${n}${k === 'wl' && st.wl.length ? ` <small>${st.wl.length}</small>` : ''}</button>`).join('')}</div></div>
      <div class="card ak-search"><div class="row nw"><input id="aks" list="akl" placeholder="Aktie suchen: Name oder Symbol (z. B. Apple, NVDA, SAP.DE)" autocomplete="off"><datalist id="akl"></datalist><button class="btn pri" id="akgo">Analysieren</button></div><div class="ak-quick" id="akq"></div></div><div id="akout"><div class="card empty"><b>Lade Daten …</b></div></div>`;
      $('#akgo', el).onclick = pick; $('#aks', el).onkeydown = e => { if (e.key === 'Enter') pick(); };
      $$('[data-t]', el).forEach(b => b.onclick = () => setTab(b.dataset.t));
      fillList();
    };
    const setTab = t => { tab = st.tab = t; save(); $$('#aktab [data-t]', el).forEach(b => b.classList.toggle('on', b.dataset.t === t)); $('.ak-search', el).hidden = t === 'sc' || t === 'wl'; view(); };
    const view = () => { if (tab === 'sc') return screener(); if (tab === 'vg') return compare(); if (tab === 'wl') return watch(); if (D && D.sym === sym) render(); else go(sym); };
    const fillList = () => { const dl = $('#akl', el); if (dl && list.length) dl.innerHTML = list.map(r => `<option value="${esc(r[0])}">${esc(r[1])}</option>`).join(''); const q = $('#akq', el); if (q && list.length) { q.innerHTML = ['AAPL', 'MSFT', 'NVDA', 'GOOGL', 'AMZN', 'SAP.DE', 'ALV.DE', 'RHM.DE'].filter(s => list.some(r => r[0] === s)).map(s => `<button class="chip" data-s="${s}">${s}</button>`).join('') + st.wl.slice(0, 6).filter(w => !['AAPL', 'MSFT', 'NVDA', 'GOOGL', 'AMZN', 'SAP.DE', 'ALV.DE', 'RHM.DE'].includes(w.sym)).map(w => `<button class="chip" data-s="${esc(w.sym)}">★ ${esc(w.sym)}</button>`).join(''); $$('[data-s]', q).forEach(b => b.onclick = () => { if (tab !== 'an') setTab('an'); go(b.dataset.s); }); } };
    const find = v => { const lo = v.trim().toLowerCase(); if (!lo) return null; return list.find(r => r[0].toLowerCase() === lo) || list.find(r => (r[0] + ' ' + r[1]).toLowerCase().includes(lo)) || list.find(r => lo.includes(r[0].toLowerCase())); };
    const pick = () => {
      const v = $('#aks', el).value.trim(); if (!v) return; const hit = find(v);
      if (hit && tab === 'vg') { if (!st.cmp.includes(hit[0])) { st.cmp = st.cmp.concat(hit[0]).slice(-4); save(); } $('#aks', el).value = ''; return compare(); }
      if (tab !== 'an') setTab('an');
      if (hit) go(hit[0]); else $('#akout', el).innerHTML = `<div class="card empty"><b>„${esc(v)}“ ist noch nicht im Datenbestand</b><span>Aktuell sind ${list.length} Aktien (große US-Werte und DAX 40) mit Geschäftszahlen hinterlegt. Weitere Aktien: Yahoo-Symbol in <code>data/fund/wunsch.txt</code> im Repository eintragen (z. B. <code>ASML.AS</code>, <code>NESN.SW</code>) – beim nächsten Daten-Lauf (Di/Fr früh oder sofort nach dem Speichern) ist sie da.</span></div>`;
    };
    const go = async s => {
      if (!s) return; sym = st.sym = s; save(); const out = $('#akout', el); out.innerHTML = `<div class="card empty"><b>Lade ${esc(s)} …</b></div>`;
      try { D = await load(s); D.sym = s; if (tab === 'an') render(); } catch (e) { out.innerHTML = `<div class="card empty"><b>Keine Daten für ${esc(s)}</b><span>${esc(e.message || '')}</span></div>`; }
    };
    const inWl = s => st.wl.find(w => w.sym === s);
    const toggleWl = (s, price, name) => { const w = inWl(s); if (w) st.wl = st.wl.filter(x => x !== w); else st.wl.unshift({ sym: s, name, px0: price, t: Date.now(), lim: null }); save(); J.toast(w ? `${s} von der Watchlist entfernt` : `${s} auf der Watchlist`); const b = $('#aktab [data-t="wl"]', el); if (b) b.innerHTML = 'Watchlist' + (st.wl.length ? ` <small>${st.wl.length}</small>` : ''); };

    /* ===== Tab Analyse ===== */
    const render = () => {
      if (!el.isConnected || !D || tab !== 'an') return;
      const K0 = analyse(D, { ...o, g: 0 }); if (o.g == null) o.g = Math.round(J.clamp(K0.revG?.v ?? K0.fcfG?.v ?? 6, 0, 20));
      const K = analyse(D, o), S = checks(K), cur = D.fcur || D.cur || '', pcur = D.cur || '';
      const F = fscore(K.Y), R = risk(D.px, D.price), Dv = divs(D.dv), SC = scen(D, o);
      const qs = st.q[sym] = st.q[sym] || {}; const qN = QUAL.filter(([k]) => qs[k]).length;
      const tot = totalOf(S), nPts = S.reduce((a, s) => a + s.n, 0);
      const verdict = tot == null ? '' : tot >= 70 ? ['up', 'Starke Zahlen'] : tot >= 50 ? ['warn', 'Gemischtes Bild'] : ['dn', 'Schwache Zahlen'];
      const bank = !ok(K.L.gp) && !ok(K.L.ca);
      const rng = st.rng || 60;
      const pros = S.flatMap(s => s.L.filter(c => c.v === true).map(c => [s.name, c])), cons = S.flatMap(s => s.L.filter(c => c.v === false).map(c => [s.name, c]));
      const buyZone = ok(K.fair) ? K.fair * .75 : null;
      const zone = !ok(K.fair) || !ok(D.price) ? null : D.price <= buyZone ? ['up', 'In der Kaufzone (≥ 25 % unter fairem Wert)'] : D.price <= K.fair ? ['warn', 'Unter fairem Wert, aber wenig Puffer'] : ['dn', 'Über dem fairen Wert'];
      const wl = inWl(sym);
      $('#akout', el).innerHTML = `
      <div class="ak-hero card glass"><div class="ak-hd"><div><small>${esc(D.ex || '')} · ${esc(sym)}</small><h2>${esc(D.name)}</h2>
        <div class="ak-px"><b>${ok(D.price) ? num(D.price, 2) + ' ' + esc(pcur) : '–'}</b>${ok(K.p1) ? `<span class="${cl(K.p1)}">${sgn(K.p1)} 1 J.</span>` : ''}${ok(K.p5) ? `<span class="${cl(K.p5)}">${sgn(K.p5, 0)} 5 J.</span>` : ''}${ok(K.fromHi) ? `<span class="mut">${num(K.fromHi, 1)} % vom 52-W-Hoch</span>` : ''}</div>
        <div class="row ak-acts"><button class="btn sm ${wl ? 'pri' : ''}" id="akwl">${wl ? '★ Auf Watchlist' : '☆ Merken'}</button><button class="btn sm ghost" id="akcmp">+ Vergleichen</button><button class="btn sm ghost" id="akrep">Bericht kopieren</button><button class="btn sm ghost" id="aknote">Als Notiz</button></div></div>
        <div class="ak-tot">${ring(tot, 1)}<div><b class="${verdict[0] || ''}">${verdict[1] || 'Zu wenig Daten'}</b><span>${nPts} Prüfpunkte aus Zahlen · F-Score ${F.n >= 6 ? `${F.s}/9` : '–'} · ${qN}/${QUAL.length} eigene Punkte</span></div></div></div>
        <div class="row ak-rng"><div class="seg">${[[12, '1J'], [36, '3J'], [60, '5J'], [0, 'Max']].map(([m, n]) => `<button data-r="${m}" class="${m === rng ? 'on' : ''}">${n}</button>`).join('')}</div><span class="note"><i class="ak-sw"></i>Kurs <i class="ak-sw d"></i>10-Monats-Linie</span></div>
        ${pxChart(D.px, rng)}
        <div class="kpis ak-k"><div class="kpi"><span>Börsenwert</span><b>${big(K.mcap)}</b><small>${esc(pcur)}</small></div><div class="kpi"><span>KGV</span><b>${x(K.pe)}</b><small>eigener Schnitt ${x(K.peHist)}</small></div><div class="kpi"><span>FCF-Rendite</span><b>${pc(K.fcfY)}</b></div><div class="kpi"><span>EV / EBIT</span><b>${x(K.evEbit)}</b></div><div class="kpi"><span>KUV</span><b>${x(K.ps)}</b></div><div class="kpi"><span>Dividende</span><b>${K.dy ? pc(K.dy, 2) : 'keine'}</b></div></div>
        ${!K.sameCur ? `<p class="note">Bericht in ${esc(D.fcur)}, Kurs in ${esc(D.cur)} – Bewertungskennzahlen werden deshalb nicht berechnet (keine Währungsumrechnung geraten).</p>` : ''}
        ${bank ? `<p class="note">Bank/Versicherung: Bruttomarge, Liquidität und Verschuldung sind bei Finanzwerten kaum aussagekräftig – diese Punkte fallen weg.</p>` : ''}</div>
      <div class="split ak-two"><div class="card ak-pc"><h3>Stärken <small>${pros.length}</small></h3><ul>${pros.slice(0, 7).map(([c, p]) => `<li class="ok"><i></i><span>${p.t}<small>${c}</small></span><b>${p.val}</b></li>`).join('') || '<li class="na"><span>Keine erfüllten Prüfpunkte</span></li>'}</ul></div>
        <div class="card ak-pc"><h3>Schwächen <small>${cons.length}</small></h3><ul>${cons.slice(0, 7).map(([c, p]) => `<li class="no"><i></i><span>${p.t}<small>${c} · Regel ${p.rule}</small></span><b>${p.val}</b></li>`).join('') || '<li class="ok"><i></i><span>Kein Prüfpunkt verfehlt</span></li>'}</ul></div></div>
      <div class="ak-grid">${S.map(s => `<div class="card ak-cat"><div class="ak-ch">${ring(s.score)}<div><b>${s.name}</b><span>${s.n ? s.L.filter(c => c.v).length + ' von ' + s.n + ' erfüllt' : 'keine Daten'}</span></div></div>
        <ul>${s.L.map(c => `<li class="${c.v == null ? 'na' : c.v ? 'ok' : 'no'}"><i></i><span>${c.t}<small>${c.rule}</small></span><b>${c.val}</b></li>`).join('')}</ul></div>`).join('')}
        <div class="card ak-cat"><div class="ak-ch">${ring(F.n >= 6 ? Math.round(F.s / 9 * 100) : null)}<div><b>Piotroski F-Score ${F.n >= 6 ? `${F.s}/9` : ''}</b><span>Geschäftsjahr ${esc(F.y)} vs. Vorjahr · ${F.n} von 9 prüfbar</span></div></div>
        <ul>${F.L.map(c => `<li class="${c.v == null ? 'na' : c.v ? 'ok' : 'no'}"><i></i><span>${c.t}<small>${c.rule}</small></span><b>${c.v == null ? '–' : c.v ? 'Ja' : 'Nein'}</b></li>`).join('')}</ul><p class="note">7–9 = Fundamentaldaten verbessern sich, 0–3 = verschlechtern sich.</p></div></div>
      <div class="split ak-two"><div class="card"><h3>Umsatz, Gewinn, Free Cashflow <small>${esc(cur)}</small></h3>${bars(K.Y, [['rev', 'Umsatz', 'rgba(120,140,255,.75)'], ['ni', 'Gewinn', 'var(--bull)'], ['fcf', 'Free Cashflow', 'var(--warn)']], cur)}</div>
        <div class="card"><h3>Margen im Verlauf</h3>${lines(K.Y, [{ n: 'Brutto', c: '#6f8dff', f: r => ok(r.gp) && ok(r.rev) && r.rev ? r.gp / r.rev : null }, { n: 'EBIT', c: '#2fcf9f', f: r => ok(r.ebit) && ok(r.rev) && r.rev ? r.ebit / r.rev : null }, { n: 'FCF', c: '#f5a524', f: r => ok(r.fcf) && ok(r.rev) && r.rev ? r.fcf / r.rev : null }])}</div></div>
      <div class="split ak-two"><div class="card"><h3>Fairer Wert (DCF) <small>Free Cashflow, 10 Jahre</small></h3>
          <div class="form ak-dcf"><label class="f">Wachstum J. 1–5 %<input id="dg" inputmode="decimal" value="${o.g}"></label><label class="f">Abzinsung %<input id="dw" inputmode="decimal" value="${o.wacc}"></label><label class="f">Ewiges Wachstum %<input id="dt" inputmode="decimal" value="${o.tg}"></label></div>
          ${ok(K.fair) ? `<div class="ak-fair"><div><span>Fairer Wert je Aktie</span><b>${num(K.fair, 2)} ${esc(pcur)}</b></div><div><span>Kurs</span><b>${num(D.price, 2)}</b></div><div><span>Sicherheitsmarge</span><b class="${K.mos >= 0 ? 'up' : 'dn'}">${K.mos >= 0 ? '+' : ''}${num(K.mos, 0)} %</b></div></div>
          <div class="ak-scen">${SC.map(s => `<div><span>${s.n}<small>${num(s.g, 0)} % Wachstum · ${num(s.w, 1)} % Abzinsung</small></span><b>${ok(s.fair) ? num(s.fair, 2) : '–'}</b><em class="${cl(s.mos)}">${ok(s.mos) ? sgn(s.mos, 0) : '–'}</em></div>`).join('')}</div>
          ${zone ? `<p class="ak-zone ${zone[0]}"><b>${zone[1]}</b><span>Kaufzone bis ${num(buyZone, 2)} ${esc(pcur)} (fairer Wert − 25 %)</span></p>` : ''}
          <p class="note">Der aktuelle Kurs ist nur gerechtfertigt, wenn der Free Cashflow ${ok(K.impl) ? `etwa <b>${num(K.impl, 1)} % pro Jahr</b>` : '<b>sehr stark</b>'} wächst (Rückwärts-DCF). Bisher: ${K.fcfG ? pc(K.fcfG.v) : '–'} FCF-, ${K.revG ? pc(K.revG.v) : '–'} Umsatzwachstum p. a.</p>` : '<p class="note">DCF nicht möglich (Free Cashflow negativ, fehlend oder Währungen verschieden).</p>'}
          <p class="note">Basis: Ø Free Cashflow der letzten 3 Jahre (${big(K.fcfBase, cur)}), Jahre 6–10 halbes Wachstum, Nettoschulden abgezogen. Bär/Bulle = ±5–6 Prozentpunkte Wachstum und andere Abzinsung. Ein DCF ist nur so gut wie die Annahmen.</p></div>
        <div class="card"><h3>Kurs & Risiko <small>Monatskurse${R ? ` · ${num(R.yrs, 0)} J.` : ''}</small></h3>${R ? `<div class="ak-rk">
          <div><span>Rendite p. a.</span><b class="${cl(R.cagr)}">${sgn(R.cagr)}</b></div><div><span>Schwankung p. a.</span><b>${num(R.vol, 1)} %</b><small>${R.vol < 22 ? 'ruhig' : R.vol < 35 ? 'normal' : 'wild'}</small></div>
          <div><span>Größter Absturz</span><b class="dn">${num(R.mdd, 0)} %</b></div><div><span>Abstand zum Hoch</span><b class="${R.dd > -5 ? 'up' : 'dn'}">${num(R.dd, 1)} %</b></div>
          <div><span>Trend (10-Monats-Linie)</span><b class="${cl(R.trend)}">${R.trend >= 0 ? 'darüber' : 'darunter'}</b><small>${sgn(R.trend)}</small></div><div><span>Rendite / Schwankung</span><b>${ok(R.rr) ? num(R.rr, 2) : '–'}</b></div>
          <div><span>Schlechteste 12 Mon.</span><b class="dn">${sgn(R.worst12, 0)}</b></div><div><span>Beste 12 Mon.</span><b class="up">${sgn(R.best12, 0)}</b></div></div>
          <p class="note">Plane deine Positionsgröße so, dass du einen Absturz wie den größten bisher (${num(R.mdd, 0)} %) aushältst, ohne verkaufen zu müssen. Über der 10-Monats-Linie = langfristiger Aufwärtstrend.</p>` : '<p class="note">Zu wenig Kursdaten.</p>'}</div></div>
      ${Dv.ys.length ? `<div class="split ak-two"><div class="card"><h3>Dividende je Aktie <small>pro Jahr · ${esc(pcur)}</small></h3>${divBars(Dv, pcur)}</div><div class="card"><h3>Dividenden-Check</h3><div class="ak-rk"><div><span>Rendite (12 Mon.)</span><b>${pc(K.dy, 2)}</b></div><div><span>Wachstum 5 J. p. a.</span><b class="${cl(Dv.g5)}">${sgn(Dv.g5)}</b></div><div><span>Jahre ohne Kürzung</span><b>${Dv.streak}</b><small>in Folge erhöht/gehalten</small></div><div><span>Ausschüttungsquote</span><b class="${K.payout > 75 ? 'dn' : ''}">${pc(K.payout, 0)}</b></div></div><p class="note">Sicher wirkt eine Dividende, wenn sie aus dem Free Cashflow bezahlt wird (Quote unter 75 %) und seit Jahren steigt.</p></div></div>` : ''}
      <div class="split ak-two"><div class="card"><h3>Deine Prüfung <small>${qN}/${QUAL.length}</small></h3><div class="ak-q">${QUAL.map(([k, t]) => `<label><input type="checkbox" data-q="${k}" ${qs[k] ? 'checked' : ''}><span>${t}</span></label>`).join('')}</div>
        <label class="f full" style="margin-top:10px">Deine Kaufthese (warum diese Aktie, warum jetzt?)<textarea id="akth" placeholder="z. B. Marktführer in …, Marge steigt durch …, Bewertung unter Schnitt weil …">${esc(qs.these || '')}</textarea></label>
        <label class="f full">Verkaufen, wenn … (These falsch)<textarea id="akex" placeholder="z. B. Umsatzwachstum unter 5 %, Marge fällt 2 Quartale, Kurs unter …">${esc(qs.exit || '')}</textarea></label></div>
        <div class="card"><h3>Jarvis-Recherche <small>Websuche · KI</small></h3><p class="note">Jarvis sucht aktuelle Infos zu Burggraben, Management, Konkurrenz, Risiken und Nachrichten – mit Quellen. KI kann sich irren: Quellen prüfen.</p><div class="row"><button class="btn" id="akai">${J.icon('spark') || ''}Qualitativ recherchieren</button><button class="btn ghost" id="akai2">Bär vs. Bulle</button></div><div id="akaio" class="md ak-ai">${qs.ai ? J.md(qs.ai) : ''}</div></div></div>
      <div class="card"><h3>Jahreszahlen <small>${esc(D.src || '')} · ${esc(cur)}</small></h3><div class="ak-tbl"><table><thead><tr><th></th>${K.Y.slice(-8).map(r => `<th class="r">${r.d.slice(0, 4)}</th>`).join('')}</tr></thead><tbody>${[['rev', 'Umsatz'], ['gp', 'Bruttogewinn'], ['ebit', 'EBIT'], ['ni', 'Gewinn'], ['eps', 'Gewinn/Aktie', 1], ['ocf', 'Operativer Cashflow'], ['fcf', 'Free Cashflow'], ['rd', 'Forschung'], ['debt', 'Schulden'], ['cash', 'Cash'], ['eq', 'Eigenkapital'], ['sh', 'Aktien (verwässert)']].map(([k, n, e]) => K.Y.some(r => ok(r[k])) ? `<tr><td>${n}</td>${K.Y.slice(-8).map(r => `<td class="r">${e ? (ok(r[k]) ? num(r[k], 2) : '–') : big(r[k])}</td>`).join('')}</tr>` : '').join('')}</tbody></table></div>
        <p class="note">Stand der Zahlen: ${D.built ? J.date(D.built.slice(0, 10)) : '–'}. Faustregeln sind Orientierung, kein Urteil – Branchen unterscheiden sich stark (z. B. Software vs. Handel). Keine Anlageberatung.</p></div>`;
      $$('[data-q]', el).forEach(c => c.onchange = () => { qs[c.dataset.q] = c.checked; save(); render(); });
      $('#akth', el).onchange = e => { qs.these = e.target.value; save(); };
      $('#akex', el).onchange = e => { qs.exit = e.target.value; save(); };
      $$('[data-r]', el).forEach(b => b.onclick = () => { st.rng = +b.dataset.r; save(); render(); });
      ['dg', 'dw', 'dt'].forEach((id, i) => $('#' + id, el).onchange = e => { const v = parseFloat(String(e.target.value).replace(',', '.')); if (!isFinite(v)) return; if (i === 0) o.g = J.clamp(v, -20, 60); if (i === 1) o.wacc = J.clamp(v, 4, 20); if (i === 2) o.tg = J.clamp(v, 0, Math.min(4, o.wacc - 1)); st.wacc = o.wacc; st.tg = o.tg; save(); render(); });
      $('#akwl', el).onclick = () => { toggleWl(sym, D.price, D.name); render(); };
      $('#akcmp', el).onclick = () => { if (!st.cmp.includes(sym)) st.cmp = st.cmp.concat(sym).slice(-4); save(); setTab('vg'); };
      const report = () => `# ${D.name} (${sym}) – Aktien-Check ${J.date(Date.now())}\n\nKurs ${num(D.price, 2)} ${pcur} · Score ${tot ?? '–'}/100 (${verdict[1] || '–'}) · F-Score ${F.n >= 6 ? F.s + '/9' : '–'}\n\n` +
        S.map(s => `## ${s.name} ${s.score ?? '–'}/100\n` + s.L.map(c => `- ${c.v == null ? '○' : c.v ? '✓' : '✗'} ${c.t}: ${c.val} (Regel ${c.rule})`).join('\n')).join('\n\n') +
        `\n\n## Bewertung\n- KGV ${x(K.pe)} (eigener Schnitt ${x(K.peHist)}), FCF-Rendite ${pc(K.fcfY)}, EV/EBIT ${x(K.evEbit)}\n- DCF (${o.g} % / ${o.wacc} %): fairer Wert ${ok(K.fair) ? num(K.fair, 2) : '–'} ${pcur}, Sicherheitsmarge ${ok(K.mos) ? sgn(K.mos, 0) : '–'}\n` + SC.map(s => `- ${s.n}: ${ok(s.fair) ? num(s.fair, 2) : '–'} (${ok(s.mos) ? sgn(s.mos, 0) : '–'})`).join('\n') +
        (R ? `\n\n## Risiko\n- Rendite p. a. ${sgn(R.cagr)}, Schwankung ${num(R.vol, 1)} %, größter Absturz ${num(R.mdd, 0)} %, Trend ${R.trend >= 0 ? 'über' : 'unter'} 10-Monats-Linie` : '') +
        (qs.these ? `\n\n## Kaufthese\n${qs.these}` : '') + (qs.exit ? `\n\n## Verkaufen, wenn\n${qs.exit}` : '') + `\n\n_Faustregeln aus Geschäftsberichten (${D.src || ''}), keine Anlageberatung._`;
      $('#akrep', el).onclick = async () => { try { await navigator.clipboard.writeText(report()); J.toast('Bericht kopiert'); } catch { J.modal('Bericht', `<textarea style="width:100%;height:50vh">${esc(report())}</textarea>`); } };
      $('#aknote', el).onclick = () => { J.S.notes = J.S.notes || []; J.S.notes.unshift({ id: J.uid(), t: Date.now(), title: `Aktien-Check ${D.name} (${sym})`, tags: 'Aktie, ' + sym, body: report() }); J.store.save('notes'); J.toast('Im Research Desk als Notiz gespeichert'); };
      const facts = () => ({ umsatzwachstum: K.revG?.v, opMarge: K.om, roic: K.roic, kgv: K.pe, kgvSchnitt: K.peHist, fcfRendite: K.fcfY, score: tot, fScore: F.s, impliziertesWachstum: K.impl, schwankung: R?.vol });
      const ask = async (prompt) => {
        const out = $('#akaio', el); out.innerHTML = '<p class="note">Jarvis recherchiert …</p>';
        try { const t = await Jarvis.think(`${Jarvis.persona ? Jarvis.persona() : ''}\n\n${prompt}\nMeine berechneten Kennzahlen (JSON): ${JSON.stringify(facts())}`, { search: true, onText: ({ text }) => { out.innerHTML = J.md(text); } }); qs.ai = t; save(); out.innerHTML = J.md(t); }
        catch (e) { out.innerHTML = `<p class="note">Jarvis nicht erreichbar: ${esc(e.message || e)}. KI-Schlüssel in den Einstellungen prüfen.</p>`; }
      };
      $('#akai', el).onclick = () => ask(`Recherchiere im Web zur Aktie ${D.name} (${sym}) für eine langfristige Kaufentscheidung. Struktur: ### Geschäftsmodell (2 Sätze), ### Burggraben, ### Management & Kapitalverteilung, ### Konkurrenz, ### Größte Risiken, ### Aktuelle Nachrichten (letzte 3 Monate), ### Nächste Termine, ### Quellen (als [Titel](URL)). Nur belegbare Fakten, keine Kursziele, keine Kaufempfehlung. Max. 350 Wörter.`);
      $('#akai2', el).onclick = () => ask(`Recherchiere im Web zur Aktie ${D.name} (${sym}) und stelle die stärksten Argumente gegenüber: ### Bullen-These (3–4 Punkte), ### Bären-These (3–4 Punkte), ### Was müsste passieren, damit das implizierte FCF-Wachstum (${ok(K.impl) ? num(K.impl, 1) + ' %' : 'sehr hoch'}) erreicht wird?, ### Woran ich in den nächsten Quartalszahlen erkenne, wer recht hat, ### Quellen (als [Titel](URL)). Nur belegbare Fakten, keine Kaufempfehlung. Max. 350 Wörter.`);
    };

    /* ===== Tab Screener ===== */
    const PRESETS = [['alle', 'Alle', () => true], ['qual', 'Qualität & fair', r => r.score >= 65 && (r.bew ?? 0) >= 50], ['fair', 'Unter fairem Wert', r => r.mos > 0], ['grow', 'Wachstum', r => r.revG >= 10], ['div', 'Dividende', r => r.dy >= 2.5], ['dip', 'Rücksetzer', r => r.fromHi <= -20 && r.score >= 55], ['pio', 'F-Score ≥ 7', r => r.f >= 7]];
    const SCOLS = [['sym', 'Aktie'], ['score', 'Score', 1], ['bew', 'Bewertung', 1], ['f', 'F', 1], ['pe', 'KGV', 1], ['peHist', 'Ø KGV', 1], ['fcfY', 'FCF-Rend.', 1], ['mos', 'DCF-Marge', 1], ['revG', 'Umsatz p.a.', 1], ['dy', 'Div.', 1], ['p1', '1 J.', 1], ['fromHi', 'vom Hoch', 1], ['mcap', 'Börsenwert', 1]];
    const screener = async () => {
      const out = $('#akout', el); out.innerHTML = '<div class="card empty"><b>Lade Screener …</b></div>';
      try { top = await topLoad(); } catch { out.innerHTML = '<div class="card empty"><b>Screener-Daten fehlen noch</b><span>Der Fundamentaldaten-Lauf erstellt sie (data/fund/top.json).</span></div>'; return; }
      const sc = st.sc = st.sc || { p: 'alle', reg: 'Alle', min: 0, sort: 'score', dir: -1, q: '' };
      const draw = () => {
        if (tab !== 'sc' || !el.isConnected) return;
        const pf = (PRESETS.find(p => p[0] === sc.p) || PRESETS[0])[2], lo = (sc.q || '').toLowerCase();
        let R = (top.alle || []).filter(r => pf(r) && (sc.reg === 'Alle' || region(r.sym) === sc.reg) && r.score >= (sc.min || 0) && (!lo || (r.sym + ' ' + r.name).toLowerCase().includes(lo)));
        const k = sc.sort; R = R.slice().sort((a, b) => { const va = a[k], vb = b[k]; if (k === 'sym') return String(va).localeCompare(vb) * -sc.dir; if (!ok(va)) return 1; if (!ok(vb)) return -1; return (va - vb) * sc.dir; });
        const fmt = (c, r) => { const v = r[c]; if (c === 'sym') return `<b>${esc(r.sym)}</b><small>${esc(r.name)}</small>`; if (c === 'score' || c === 'bew') return ok(v) ? `<span class="ak-sc ${v >= 67 ? 'up' : v >= 40 ? 'warn' : 'dn'}">${v}</span>` : '–'; if (c === 'f') return ok(v) ? v : '–'; if (c === 'pe' || c === 'peHist') return ok(v) ? num(v, 1) : '–'; if (c === 'mcap') return big(v); if (c === 'fcfY' || c === 'dy') return ok(v) && (c !== 'dy' || v > 0) ? num(v, 1) + ' %' : '–'; return `<span class="${cl(v)}">${sgn(v, 0)}</span>`; };
        out.innerHTML = `<div class="card"><div class="row ak-scf"><div class="seg">${PRESETS.map(([k, n]) => `<button data-p="${k}" class="${k === sc.p ? 'on' : ''}">${n}</button>`).join('')}</div></div>
          <div class="row ak-scf"><div class="seg">${['Alle', 'US', 'DE'].map(g => `<button data-g="${g}" class="${g === sc.reg ? 'on' : ''}">${g === 'US' ? 'USA' : g === 'DE' ? 'Deutschland' : 'Alle'}</button>`).join('')}</div><label class="note ak-min">Score ab <input type="range" id="scmin" min="0" max="90" step="5" value="${sc.min || 0}"> <b id="scminv">${sc.min || 0}</b></label><input id="scq" placeholder="Filtern …" value="${esc(sc.q || '')}"><div class="sp"></div><span class="note">${R.length} von ${(top.alle || []).length} · Stand ${top.built ? J.date(top.built.slice(0, 10)) : '–'}</span></div>
          <div class="ak-tbl ak-sct"><table><thead><tr><th></th>${SCOLS.map(([c, n, r]) => `<th class="${r ? 'r' : ''} srt${sc.sort === c ? ' on' : ''}" data-c="${c}">${n}${sc.sort === c ? (sc.dir < 0 ? ' ↓' : ' ↑') : ''}</th>`).join('')}</tr></thead><tbody>${R.map(r => `<tr data-s="${esc(r.sym)}"><td><input type="checkbox" data-cmp="${esc(r.sym)}" ${st.cmp.includes(r.sym) ? 'checked' : ''} title="Zum Vergleich"></td>${SCOLS.map(([c, , rr]) => `<td class="${rr ? 'r' : 'ak-nm'}">${fmt(c, r)}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${SCOLS.length + 1}" class="note">Keine Aktie erfüllt diese Filter.</td></tr>`}</tbody></table></div>
          <p class="note">Score = Anteil erfüllter Faustregeln (Wachstum, Profitabilität, Bilanz, Cashflow, Bewertung, Aktionäre). DCF-Marge mit Standard-Annahmen (Wachstum = bisheriges Umsatzwachstum, 9 % Abzinsung). Klick auf eine Zeile = volle Analyse, Häkchen = Vergleich (max. 4). Keine Anlageberatung.</p>
          ${st.cmp.length ? `<div class="row"><button class="btn pri" id="scgo">${st.cmp.length} vergleichen</button></div>` : ''}</div>`;
        $$('[data-p]', out).forEach(b => b.onclick = () => { sc.p = b.dataset.p; save(); draw(); });
        $$('[data-g]', out).forEach(b => b.onclick = () => { sc.reg = b.dataset.g; save(); draw(); });
        const mi = $('#scmin', out); mi.oninput = () => { $('#scminv', out).textContent = mi.value; }; mi.onchange = () => { sc.min = +mi.value; save(); draw(); };
        const q = $('#scq', out); q.oninput = J.debounce ? J.debounce(() => { sc.q = q.value; draw(); const n = $('#scq', out); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 250) : () => { };
        $$('th[data-c]', out).forEach(h => h.onclick = () => { const c = h.dataset.c; if (sc.sort === c) sc.dir *= -1; else { sc.sort = c; sc.dir = c === 'sym' ? 1 : -1; } save(); draw(); });
        $$('[data-cmp]', out).forEach(c => { c.onclick = e => e.stopPropagation(); c.onchange = () => { const s = c.dataset.cmp; st.cmp = c.checked ? st.cmp.concat(s).slice(-4) : st.cmp.filter(x => x !== s); save(); draw(); }; });
        $$('tr[data-s]', out).forEach(tr => tr.onclick = () => { setTab('an'); go(tr.dataset.s); });
        const g = $('#scgo', out); if (g) g.onclick = () => setTab('vg');
      };
      draw();
    };

    /* ===== Tab Vergleich ===== */
    const compare = async () => {
      const out = $('#akout', el);
      if (!st.cmp.length) { out.innerHTML = '<div class="card empty"><b>Noch nichts zum Vergleichen</b><span>Oben eine Aktie suchen und „Analysieren“ drücken – sie landet hier. Oder im Screener Häkchen setzen. Bis zu 4 Aktien.</span></div>'; return; }
      out.innerHTML = '<div class="card empty"><b>Lade Vergleich …</b></div>';
      const Ds = (await Promise.all(st.cmp.map(s => load(s).then(d => (d.sym = s, d)).catch(() => null)))).filter(Boolean);
      if (tab !== 'vg' || !el.isConnected) return;
      const A = Ds.map(Dd => { const K0 = analyse(Dd, { g: 0, wacc: 9, tg: 2.5 }); const g = Math.round(J.clamp(K0.revG?.v ?? K0.fcfG?.v ?? 6, 0, 20)); const K = analyse(Dd, { g, wacc: 9, tg: 2.5 }), S = checks(K); return { D: Dd, K, S, tot: totalOf(S), F: fscore(K.Y), R: risk(Dd.px, Dd.price), Dv: divs(Dd.dv) }; });
      // [Name, Wert, Format, besser: 1 = höher, -1 = niedriger, 0 = neutral]
      const ROWS = [
        ['Score', a => a.tot, v => ok(v) ? v + '/100' : '–', 1], ...['wachstum', 'qualitaet', 'bilanz', 'cash', 'bewertung', 'aktionaere'].map(id => [A[0].S.find(s => s.id === id).name, a => a.S.find(s => s.id === id).score, v => ok(v) ? String(v) : '–', 1]),
        ['F-Score', a => a.F.n >= 6 ? a.F.s : null, v => ok(v) ? v + '/9' : '–', 1], ['—Wachstum'], ['Umsatz p. a.', a => a.K.revG?.v, v => pc(v), 1], ['Gewinn/Aktie p. a.', a => a.K.epsG?.v, v => pc(v), 1], ['FCF p. a.', a => a.K.fcfG?.v, v => pc(v), 1],
        ['—Profitabilität'], ['Bruttomarge', a => a.K.gm, v => p100(v), 1], ['EBIT-Marge', a => a.K.om, v => p100(v), 1], ['ROIC', a => a.K.roic, v => p100(v), 1], ['ROE', a => a.K.roe, v => p100(v), 1],
        ['—Bilanz'], ['Nettoschulden / EBITDA', a => ok(a.K.netDebt) && a.K.netDebt <= 0 ? -1 : a.K.ndEbitda, v => v === -1 ? 'Netto-Cash' : x(v), -1], ['Zinsdeckung', a => a.K.cov, v => x(v), 1],
        ['—Bewertung'], ['Börsenwert', a => a.K.mcap, v => big(v), 0], ['KGV', a => a.K.pe, v => x(v), -1], ['KGV vs. eigener Schnitt', a => ok(a.K.pe) && ok(a.K.peHist) ? (a.K.pe / a.K.peHist - 1) * 100 : null, v => sgn(v, 0), -1], ['EV / EBIT', a => a.K.evEbit, v => x(v), -1], ['FCF-Rendite', a => a.K.fcfY, v => pc(v), 1], ['PEG', a => a.K.peg, v => x(v, 2), -1], ['DCF-Sicherheitsmarge', a => a.K.mos, v => sgn(v, 0), 1], ['Impliziertes FCF-Wachstum', a => a.K.impl, v => pc(v), -1],
        ['—Aktionäre & Kurs'], ['Dividendenrendite', a => a.K.dy || null, v => pc(v, 2), 1], ['Aktionärsrendite', a => a.K.shy, v => pc(v), 1], ['Aktien 5 J.', a => a.K.shCh, v => sgn(v), -1], ['Kurs 1 J.', a => a.K.p1, v => sgn(v, 0), 0], ['Kurs 5 J.', a => a.K.p5, v => sgn(v, 0), 0], ['Schwankung p. a.', a => a.R?.vol, v => pc(v), -1], ['Größter Absturz', a => a.R?.mdd, v => pc(v, 0), 1],
      ];
      out.innerHTML = `<div class="card"><h3>Kursentwicklung 5 Jahre <small>auf 100 normiert</small></h3>${perfChart(A.map(a => a.D))}<div class="ak-leg">${A.map((a, i) => `<span><i style="background:${COLS[i]}"></i>${esc(a.D.sym)}</span>`).join('')}</div></div>
        <div class="card"><div class="ak-tbl"><table class="ak-cmp"><thead><tr><th></th>${A.map((a, i) => `<th class="r"><span class="ak-cdot" style="background:${COLS[i]}"></span><b>${esc(a.D.sym)}</b><small>${esc(a.D.name)}</small><button class="ak-x" data-rm="${esc(a.D.sym)}" title="Entfernen">×</button></th>`).join('')}</tr></thead><tbody>
        ${ROWS.map(rw => { if (rw.length === 1) return `<tr class="ak-sec"><td colspan="${A.length + 1}">${rw[0].slice(1)}</td></tr>`; const [n, f, fm, b] = rw; const vs = A.map(f); const val = vs.filter(ok); const best = b && val.length > 1 ? (b > 0 ? Math.max(...val) : Math.min(...val)) : null; return `<tr><td>${n}</td>${vs.map(v => `<td class="r${ok(v) && v === best ? ' ak-best' : ''}">${fm(v)}</td>`).join('')}</tr>`; }).join('')}</tbody></table></div>
        <p class="note">Grün hinterlegt = bester Wert der Zeile. Standard-Annahmen für den DCF (Wachstum = bisheriges Umsatzwachstum, 9 % Abzinsung). Aktie hinzufügen: oben suchen + „Analysieren“.</p></div>`;
      $$('[data-rm]', out).forEach(b => b.onclick = () => { st.cmp = st.cmp.filter(s => s !== b.dataset.rm); save(); compare(); });
    };

    /* ===== Tab Watchlist ===== */
    const watch = async () => {
      const out = $('#akout', el);
      if (!st.wl.length) { out.innerHTML = '<div class="card empty"><b>Deine Watchlist ist leer</b><span>In der Analyse auf „☆ Merken“ tippen. Hier siehst du dann, ob eine Aktie in deine Kaufzone fällt (Kurs mind. 25 % unter dem fairen Wert oder unter deinem eigenen Limit).</span></div>'; return; }
      out.innerHTML = '<div class="card empty"><b>Lade Watchlist …</b></div>';
      const Ds = await Promise.all(st.wl.map(w => load(w.sym).then(d => (d.sym = w.sym, d)).catch(() => null)));
      if (tab !== 'wl' || !el.isConnected) return;
      const rows = st.wl.map((w, i) => { const Dd = Ds[i]; if (!Dd) return { w }; const r = row(Dd, w.sym) || {}; const qs = st.q[w.sym] || {}; return { w, D: Dd, r, these: qs.these }; });
      const status = x => { const p = x.D?.price, f = x.r?.fair, lim = x.w.lim; if (ok(lim) && ok(p) && p <= lim) return ['up', 'Limit erreicht']; if (!ok(f) || !ok(p)) return ['', '–']; if (p <= f * .75) return ['up', 'Kaufzone']; if (p <= f) return ['warn', 'Unter fair']; return ['dn', 'Über fair']; };
      const hits = rows.filter(x => status(x)[0] === 'up');
      out.innerHTML = `${hits.length ? `<div class="card ak-hit"><b>${hits.length} Aktie${hits.length > 1 ? 'n' : ''} in deiner Kaufzone:</b> ${hits.map(x => esc(x.w.sym)).join(', ')}<span class="note">Jetzt prüfen: hat sich an der These etwas geändert? Nächste Quartalszahlen?</span></div>` : ''}
        <div class="card"><div class="ak-tbl"><table class="ak-wl"><thead><tr><th>Aktie</th><th class="r">Kurs</th><th class="r">seit gemerkt</th><th class="r">Score</th><th class="r">Fairer Wert</th><th class="r">Kaufzone bis</th><th class="r">Dein Limit</th><th>Status</th><th></th></tr></thead><tbody>
        ${rows.map(x => { const s = status(x), p = x.D?.price; return `<tr data-s="${esc(x.w.sym)}"><td class="ak-nm"><b>${esc(x.w.sym)}</b><small>${esc(x.D?.name || x.w.name || '')}${x.these ? ' · ' + esc(x.these.slice(0, 50)) + (x.these.length > 50 ? '…' : '') : ''}</small></td><td class="r">${ok(p) ? num(p, 2) + ' ' + esc(x.D.cur || '') : '–'}</td><td class="r ${cl(ok(p) && x.w.px0 ? p / x.w.px0 - 1 : null)}">${ok(p) && x.w.px0 ? sgn((p / x.w.px0 - 1) * 100) : '–'}<small>${J.date(x.w.t)}</small></td><td class="r">${ok(x.r?.score) ? `<span class="ak-sc ${x.r.score >= 67 ? 'up' : x.r.score >= 40 ? 'warn' : 'dn'}">${x.r.score}</span>` : '–'}</td><td class="r">${ok(x.r?.fair) ? num(x.r.fair, 2) : '–'}</td><td class="r">${ok(x.r?.fair) ? num(x.r.fair * .75, 2) : '–'}</td><td class="r"><input class="ak-lim" data-lim="${esc(x.w.sym)}" inputmode="decimal" value="${ok(x.w.lim) ? x.w.lim : ''}" placeholder="–"></td><td><span class="ak-st ${s[0]}">${s[1]}</span></td><td><button class="ak-x" data-del="${esc(x.w.sym)}" title="Entfernen">×</button></td></tr>`; }).join('')}</tbody></table></div>
        <p class="note">Fairer Wert mit Standard-Annahmen (siehe Screener). Kaufzone = fairer Wert − 25 % Sicherheitsmarge. Dein Limit = eigener Kaufkurs, ab dem du handelst. Kurse aus dem letzten Daten-Lauf.</p></div>`;
      $$('tr[data-s]', out).forEach(tr => tr.onclick = e => { if (e.target.closest('input,button')) return; setTab('an'); go(tr.dataset.s); });
      $$('[data-lim]', out).forEach(i => i.onchange = () => { const w = inWl(i.dataset.lim); const v = parseFloat(String(i.value).replace(',', '.')); w.lim = isFinite(v) && v > 0 ? v : null; save(); watch(); });
      $$('[data-del]', out).forEach(b => b.onclick = () => { st.wl = st.wl.filter(w => w.sym !== b.dataset.del); save(); shell(); setTab('wl'); });
    };

    shell(); $('.ak-search', el).hidden = tab === 'sc' || tab === 'wl';
    idx().then(I => { list = I.list || []; fillList(); if (!list.some(r => r[0] === sym)) sym = (list[0] || [])[0]; view(); })
      .catch(() => { $('#akout', el).innerHTML = `<div class="card empty"><b>Fundamentaldaten werden gerade erstellt</b><span>Der Daten-Lauf auf GitHub holt die Geschäftszahlen. In ein paar Minuten neu laden.</span></div>`; });
  };
  // Für Jarvis: Watchlist + Kaufzonen als Kontext
  J.aktieCtx = async () => {
    const st = J.S.aktie || {}; const wl = st.wl || []; if (!wl.length) return 'Aktien-Watchlist ist leer.';
    const L = await Promise.all(wl.slice(0, 12).map(w => load(w.sym).then(D => { const r = row(D, w.sym) || {}; return `${w.sym} (${D.name}): Kurs ${num(D.price, 2)} ${D.cur}, Score ${r.score ?? '–'}, fairer Wert ${ok(r.fair) ? num(r.fair, 2) : '–'}, KGV ${ok(r.pe) ? num(r.pe, 1) : '–'}${w.lim ? `, Limit ${w.lim}` : ''}${st.q?.[w.sym]?.these ? `, These: ${st.q[w.sym].these.slice(0, 120)}` : ''}`; }).catch(() => w.sym)));
    return 'Aktien-Watchlist:\n' + L.join('\n');
  };
  window.AktienAnalyse = { analyse, checks, fscore, risk, divs, scen, row };
}
