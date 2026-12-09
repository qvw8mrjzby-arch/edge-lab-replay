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

  const QUAL = [['verstehe', 'Ich verstehe, wie das Unternehmen Geld verdient'], ['moat', 'Klarer Burggraben (Marke, Netzwerk, Wechselkosten, Kostenvorteil, Patente)'], ['markt', 'Der Markt wächst langfristig'], ['mgmt', 'Management glaubwürdig, hält selbst Aktien, gute Kapitalverteilung'], ['konk', 'Konkurrenz kann das Geschäft nicht leicht kopieren'], ['risiko', 'Größte Risiken bekannt (Kunden, Regulierung, Schulden, Zyklik)'], ['kat', 'Ich kenne die nächsten Termine (Quartalszahlen, Produkt, Zinsen)'], ['plan', 'Ich weiß, wann ich verkaufe (These falsch, Ziel erreicht, Positionsgröße)']];

  J.V.aktie = el => {
    const st = J.S.aktie = J.S.aktie || {}; st.q = st.q || {};
    const o = { g: st.g ?? null, wacc: st.wacc ?? 9, tg: st.tg ?? 2.5 };
    let sym = st.sym || 'AAPL', D = null, list = [];
    const shell = () => {
      el.innerHTML = `<div class="page-hd"><div><h1>Aktien-Analyse</h1><p class="mut">Fundamentaler Check einer Aktie vor dem Kauf – aus echten Geschäftsberichten berechnet</p></div></div>
      <div class="card ak-search"><div class="row nw"><input id="aks" list="akl" placeholder="Aktie suchen: Name oder Symbol (z. B. Apple, NVDA, SAP.DE)" autocomplete="off"><datalist id="akl"></datalist><button class="btn pri" id="akgo">Analysieren</button></div><div class="ak-quick" id="akq"></div></div><div id="akout"><div class="card empty"><b>Lade Daten …</b></div></div>`;
      $('#akgo', el).onclick = pick; $('#aks', el).onkeydown = e => { if (e.key === 'Enter') pick(); };
    };
    const pick = () => { const v = $('#aks', el).value.trim(); if (!v) return; const lo = v.toLowerCase(); const hit = list.find(r => r[0].toLowerCase() === lo) || list.find(r => (r[0] + ' ' + r[1]).toLowerCase().includes(lo)) || list.find(r => lo.includes(r[0].toLowerCase())); if (hit) go(hit[0]); else $('#akout', el).innerHTML = `<div class="card empty"><b>„${esc(v)}“ ist noch nicht im Datenbestand</b><span>Aktuell sind ${list.length} Aktien (große US-Werte und DAX 40) mit Geschäftszahlen hinterlegt. Weitere Aktien: Yahoo-Symbol in <code>data/fund/wunsch.txt</code> im Repository eintragen (z. B. <code>ASML.AS</code>, <code>NESN.SW</code>) – beim nächsten Daten-Lauf (Di/Fr früh oder sofort nach dem Speichern) ist sie da.</span></div>`; };
    const go = async s => {
      sym = st.sym = s; J.store.save('aktie'); const out = $('#akout', el); out.innerHTML = `<div class="card empty"><b>Lade ${esc(s)} …</b></div>`;
      try { D = await load(s); render(); } catch (e) { out.innerHTML = `<div class="card empty"><b>Keine Daten für ${esc(s)}</b><span>${esc(e.message || '')}</span></div>`; }
    };
    const render = () => {
      if (!el.isConnected || !D) return;
      const K0 = analyse(D, { ...o, g: 0 }); if (o.g == null) o.g = Math.round(J.clamp(K0.revG?.v ?? K0.fcfG?.v ?? 6, 0, 20));
      const K = analyse(D, o), S = checks(K), cur = D.fcur || D.cur || '', pcur = D.cur || '';
      const qs = st.q[sym] = st.q[sym] || {}; const qN = QUAL.filter(([k]) => qs[k]).length;
      const sc = S.filter(s => s.score != null); const tot = sc.length ? Math.round(sc.reduce((a, s) => a + s.score * s.n, 0) / sc.reduce((a, s) => a + s.n, 0)) : null;
      const verdict = tot == null ? '' : tot >= 70 ? ['up', 'Starke Zahlen'] : tot >= 50 ? ['warn', 'Gemischtes Bild'] : ['dn', 'Schwache Zahlen'];
      const bank = !ok(K.L.gp) && !ok(K.L.ca);
      $('#akout', el).innerHTML = `
      <div class="ak-hero card glass"><div class="ak-hd"><div><small>${esc(D.ex || '')} · ${esc(sym)}</small><h2>${esc(D.name)}</h2>
        <div class="ak-px"><b>${ok(D.price) ? num(D.price, 2) + ' ' + esc(pcur) : '–'}</b>${ok(K.p1) ? `<span class="${K.p1 >= 0 ? 'up' : 'dn'}">${K.p1 >= 0 ? '+' : ''}${num(K.p1, 1)} % 1 J.</span>` : ''}${ok(K.p5) ? `<span class="${K.p5 >= 0 ? 'up' : 'dn'}">${K.p5 >= 0 ? '+' : ''}${num(K.p5, 0)} % 5 J.</span>` : ''}${ok(K.fromHi) ? `<span class="mut">${num(K.fromHi, 1)} % vom 52-W-Hoch</span>` : ''}</div></div>
        <div class="ak-tot">${ring(tot, 1)}<div><b class="${verdict[0] || ''}">${verdict[1] || 'Zu wenig Daten'}</b><span>${sc.reduce((a, s) => a + s.n, 0)} Prüfpunkte aus Zahlen · ${qN}/${QUAL.length} eigene Punkte abgehakt</span></div></div></div>
        ${line(D.px)}
        <div class="kpis ak-k"><div class="kpi"><span>Börsenwert</span><b>${big(K.mcap)}</b><small>${esc(pcur)}</small></div><div class="kpi"><span>KGV</span><b>${x(K.pe)}</b><small>eigener Schnitt ${x(K.peHist)}</small></div><div class="kpi"><span>FCF-Rendite</span><b>${pc(K.fcfY)}</b></div><div class="kpi"><span>EV / EBIT</span><b>${x(K.evEbit)}</b></div><div class="kpi"><span>KUV</span><b>${x(K.ps)}</b></div><div class="kpi"><span>Dividende</span><b>${K.dy ? pc(K.dy, 2) : 'keine'}</b></div></div>
        ${!K.sameCur ? `<p class="note">Bericht in ${esc(D.fcur)}, Kurs in ${esc(D.cur)} – Bewertungskennzahlen werden deshalb nicht berechnet (keine Währungsumrechnung geraten).</p>` : ''}
        ${bank ? `<p class="note">Bank/Versicherung: Bruttomarge, Liquidität und Verschuldung sind bei Finanzwerten kaum aussagekräftig – diese Punkte fallen weg.</p>` : ''}</div>
      <div class="ak-grid">${S.map(s => `<div class="card ak-cat"><div class="ak-ch">${ring(s.score)}<div><b>${s.name}</b><span>${s.n ? s.L.filter(c => c.v).length + ' von ' + s.n + ' erfüllt' : 'keine Daten'}</span></div></div>
        <ul>${s.L.map(c => `<li class="${c.v == null ? 'na' : c.v ? 'ok' : 'no'}"><i></i><span>${c.t}<small>${c.rule}</small></span><b>${c.val}</b></li>`).join('')}</ul></div>`).join('')}</div>
      <div class="split ak-two"><div class="card"><h3>Umsatz, Gewinn, Free Cashflow <small>${esc(cur)}</small></h3>${bars(K.Y, [['rev', 'Umsatz', 'rgba(120,140,255,.75)'], ['ni', 'Gewinn', 'var(--bull)'], ['fcf', 'Free Cashflow', 'var(--warn)']], cur)}</div>
        <div class="card"><h3>Fairer Wert (DCF) <small>Free Cashflow, 10 Jahre</small></h3>
          <div class="form ak-dcf"><label class="f">Wachstum J. 1–5 %<input id="dg" inputmode="decimal" value="${o.g}"></label><label class="f">Abzinsung %<input id="dw" inputmode="decimal" value="${o.wacc}"></label><label class="f">Ewiges Wachstum %<input id="dt" inputmode="decimal" value="${o.tg}"></label></div>
          ${ok(K.fair) ? `<div class="ak-fair"><div><span>Fairer Wert je Aktie</span><b>${num(K.fair, 2)} ${esc(pcur)}</b></div><div><span>Kurs</span><b>${num(D.price, 2)}</b></div><div><span>Sicherheitsmarge</span><b class="${K.mos >= 0 ? 'up' : 'dn'}">${K.mos >= 0 ? '+' : ''}${num(K.mos, 0)} %</b></div></div>
          <p class="note">Der aktuelle Kurs ist nur gerechtfertigt, wenn der Free Cashflow ${ok(K.impl) ? `etwa <b>${num(K.impl, 1)} % pro Jahr</b>` : '<b>sehr stark</b>'} wächst (Rückwärts-DCF). Bisher: ${K.fcfG ? pc(K.fcfG.v) : '–'} FCF-, ${K.revG ? pc(K.revG.v) : '–'} Umsatzwachstum p. a.</p>` : '<p class="note">DCF nicht möglich (Free Cashflow negativ, fehlend oder Währungen verschieden).</p>'}
          <p class="note">Basis: Ø Free Cashflow der letzten 3 Jahre (${big(K.fcfBase, cur)}), Jahre 6–10 halbes Wachstum, Nettoschulden abgezogen. Ein DCF ist nur so gut wie die Annahmen – spiel mit den Werten.</p></div></div>
      <div class="split ak-two"><div class="card"><h3>Deine Prüfung <small>${qN}/${QUAL.length}</small></h3><div class="ak-q">${QUAL.map(([k, t]) => `<label><input type="checkbox" data-q="${k}" ${qs[k] ? 'checked' : ''}><span>${t}</span></label>`).join('')}</div>
        <label class="f full" style="margin-top:10px">Deine Kaufthese (warum diese Aktie, warum jetzt?)<textarea id="akth" placeholder="z. B. Marktführer in …, Marge steigt durch …, Bewertung unter Schnitt weil …">${esc(qs.these || '')}</textarea></label></div>
        <div class="card"><h3>Jarvis-Recherche <small>Websuche · KI</small></h3><p class="note">Jarvis sucht aktuelle Infos zu Burggraben, Management, Konkurrenz, Risiken und Nachrichten – mit Quellen. KI kann sich irren: Quellen prüfen.</p><button class="btn" id="akai">${J.icon('spark') || ''}Qualitativ recherchieren</button><div id="akaio" class="md ak-ai">${qs.ai ? J.md(qs.ai) : ''}</div></div></div>
      <div class="card"><h3>Jahreszahlen <small>${esc(D.src || '')} · ${esc(cur)}</small></h3><div class="ak-tbl"><table><thead><tr><th></th>${K.Y.slice(-8).map(r => `<th class="r">${r.d.slice(0, 4)}</th>`).join('')}</tr></thead><tbody>${[['rev', 'Umsatz'], ['gp', 'Bruttogewinn'], ['ebit', 'EBIT'], ['ni', 'Gewinn'], ['eps', 'Gewinn/Aktie', 1], ['fcf', 'Free Cashflow'], ['rd', 'Forschung'], ['debt', 'Schulden'], ['cash', 'Cash'], ['eq', 'Eigenkapital'], ['sh', 'Aktien (verwässert)']].map(([k, n, e]) => K.Y.some(r => ok(r[k])) ? `<tr><td>${n}</td>${K.Y.slice(-8).map(r => `<td class="r">${e ? (ok(r[k]) ? num(r[k], 2) : '–') : big(r[k])}</td>`).join('')}</tr>` : '').join('')}</tbody></table></div>
        <p class="note">Stand der Zahlen: ${D.built ? J.date(D.built.slice(0, 10)) : '–'}. Faustregeln sind Orientierung, kein Urteil – Branchen unterscheiden sich stark (z. B. Software vs. Handel). Keine Anlageberatung.</p></div>`;
      $$('[data-q]', el).forEach(c => c.onchange = () => { qs[c.dataset.q] = c.checked; J.store.save('aktie'); render(); });
      $('#akth', el).onchange = e => { qs.these = e.target.value; J.store.save('aktie'); };
      ['dg', 'dw', 'dt'].forEach((id, i) => $('#' + id, el).onchange = e => { const v = parseFloat(String(e.target.value).replace(',', '.')); if (!isFinite(v)) return; if (i === 0) o.g = J.clamp(v, -20, 60); if (i === 1) o.wacc = J.clamp(v, 4, 20); if (i === 2) o.tg = J.clamp(v, 0, Math.min(4, o.wacc - 1)); st.wacc = o.wacc; st.tg = o.tg; J.store.save('aktie'); render(); });
      $('#akai', el).onclick = async () => {
        const out = $('#akaio', el); out.innerHTML = '<p class="note">Jarvis recherchiert …</p>';
        const facts = { umsatzwachstum: K.revG?.v, opMarge: K.om, roic: K.roic, kgv: K.pe, fcfRendite: K.fcfY, score: tot };
        try { const t = await Jarvis.think(`${Jarvis.persona ? Jarvis.persona() : ''}\n\nRecherchiere im Web zur Aktie ${D.name} (${sym}) für eine langfristige Kaufentscheidung. Struktur: ### Geschäftsmodell (2 Sätze), ### Burggraben, ### Management & Kapitalverteilung, ### Konkurrenz, ### Größte Risiken, ### Aktuelle Nachrichten (letzte 3 Monate), ### Nächste Termine, ### Quellen (als [Titel](URL)). Nur belegbare Fakten, keine Kursziele, keine Kaufempfehlung. Max. 350 Wörter. Meine berechneten Kennzahlen (JSON): ${JSON.stringify(facts)}`, { search: true, onText: ({ text }) => { out.innerHTML = J.md(text); } }); qs.ai = t; J.store.save('aktie'); out.innerHTML = J.md(t); }
        catch (e) { out.innerHTML = `<p class="note">Jarvis nicht erreichbar: ${esc(e.message || e)}. KI-Schlüssel in den Einstellungen prüfen.</p>`; }
      };
    };
    shell();
    idx().then(I => { list = I.list || []; const dl = $('#akl', el); if (dl) dl.innerHTML = list.map(r => `<option value="${esc(r[0])}">${esc(r[1])}</option>`).join(''); const q = $('#akq', el); if (q) q.innerHTML = ['AAPL', 'MSFT', 'NVDA', 'GOOGL', 'AMZN', 'SAP.DE', 'ALV.DE', 'RHM.DE'].filter(s => list.some(r => r[0] === s)).map(s => `<button class="chip" data-s="${s}">${s}</button>`).join(''); $$('[data-s]', el).forEach(b => b.onclick = () => go(b.dataset.s)); go(list.some(r => r[0] === sym) ? sym : (list[0] || [])[0]); })
      .catch(() => { $('#akout', el).innerHTML = `<div class="card empty"><b>Fundamentaldaten werden gerade erstellt</b><span>Der Daten-Lauf auf GitHub holt die Geschäftszahlen. In ein paar Minuten neu laden.</span></div>`; });
  };
  window.AktienAnalyse = { analyse, checks };
}
