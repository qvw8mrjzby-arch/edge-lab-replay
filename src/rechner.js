/* Trading-Rechner (Dez 2026) — alle Werkzeuge, die man vor und nach einem Trade braucht, an einem Ort.
   Kontrakt-Daten: offizielle Spezifikationen von CME Group und Eurex (Stand Dez. 2026, Quelle je Zeile).
   Reine Rechnungen – nichts wird geschätzt; fehlt eine Eingabe, bleibt das Feld leer. */
'use strict';
{
  const { $, $$, esc, num } = J;
  const CME = 'https://www.cmegroup.com/markets/equities.html', EUREX = 'https://www.eurex.com/ex-en/markets/idx/dax/DAX-Futures-139902';
  // [Kürzel, Name, Börse, Tickgröße, Wert je Punkt, Währung, Micro-Kürzel, Micro-Wert je Punkt, Archiv-Symbol, Quelle]
  const SPECS = [
    ['NQ', 'Nasdaq 100', 'CME', 0.25, 20, '$', 'MNQ', 2, 'ar:NAS100', CME],
    ['ES', 'S&P 500', 'CME', 0.25, 50, '$', 'MES', 5, 'ar:US500', CME],
    ['YM', 'Dow Jones', 'CBOT', 1, 5, '$', 'MYM', 0.5, 'ar:US30', CME],
    ['RTY', 'Russell 2000', 'CME', 0.1, 50, '$', 'M2K', 5, null, CME],
    ['GC', 'Gold', 'COMEX', 0.1, 100, '$', 'MGC', 10, 'ar:XAUUSD', 'https://www.cmegroup.com/markets/metals/precious/gold.contractSpecs.html'],
    ['SI', 'Silber', 'COMEX', 0.005, 5000, '$', 'SIL', 1000, null, 'https://www.cmegroup.com/markets/metals/precious/silver.contractSpecs.html'],
    ['CL', 'Rohöl WTI', 'NYMEX', 0.01, 1000, '$', 'MCL', 100, null, 'https://www.cmegroup.com/markets/energy/crude-oil/light-sweet-crude.contractSpecs.html'],
    ['6E', 'Euro FX', 'CME', 0.00005, 125000, '$', 'M6E', 12500, null, 'https://www.cmegroup.com/markets/fx/g10/euro-fx.contractSpecs.html'],
    ['FDAX', 'DAX', 'Eurex', 1, 25, '€', 'FDXS', 1, 'ar:GER40', EUREX],
    ['FDXM', 'Mini-DAX', 'Eurex', 1, 5, '€', null, null, 'ar:GER40', EUREX],
  ];
  const f = v => { const x = parseFloat(String(v ?? '').replace(/\s/g, '').replace(',', '.')); return isFinite(x) ? x : null; };
  const ok = v => v != null && isFinite(v);
  const m2 = (v, c = '') => ok(v) ? num(v, Math.abs(v) >= 1000 ? 0 : 2) + (c ? ' ' + c : '') : '–';
  const dp = v => { const s = String(v); return s.includes('.') ? Math.min(6, s.split('.')[1].length) : 0; };

  // Wahrscheinlichkeit, in n Trades mindestens eine Serie von k Verlusten zu erleben (exakt per Zustandsrechnung)
  const streakP = (n, k, lossP) => {
    if (k <= 0) return 1; let st = new Array(k).fill(0); st[0] = 1; let hit = 0;
    for (let i = 0; i < n; i++) { const nx = new Array(k).fill(0); for (let j = 0; j < k; j++) { if (!st[j]) continue; nx[0] += st[j] * (1 - lossP); if (j + 1 >= k) hit += st[j] * lossP; else nx[j + 1] += st[j] * lossP; } st = nx; }
    return hit;
  };
  // Längste Verlustserie, die man mit 50 % / 90 % Wahrscheinlichkeit erlebt
  const streakQ = (n, lossP, q) => { for (let k = 1; k <= n; k++) if (streakP(n, k, lossP) < 1 - q) return k - 1; return n; };

  const pivots = (H, L, C) => {
    const P = (H + L + C) / 3, R = H - L;
    return {
      Klassisch: [['R3', H + 2 * (P - L)], ['R2', P + R], ['R1', 2 * P - L], ['P', P], ['S1', 2 * P - H], ['S2', P - R], ['S3', L - 2 * (H - P)]],
      Fibonacci: [['R3', P + R], ['R2', P + .618 * R], ['R1', P + .382 * R], ['P', P], ['S1', P - .382 * R], ['S2', P - .618 * R], ['S3', P - R]],
      Camarilla: [['R4', C + R * 1.1 / 2], ['R3', C + R * 1.1 / 4], ['R2', C + R * 1.1 / 6], ['R1', C + R * 1.1 / 12], ['S1', C - R * 1.1 / 12], ['S2', C - R * 1.1 / 6], ['S3', C - R * 1.1 / 4], ['S4', C - R * 1.1 / 2]],
      Woodie: (() => { const W = (H + L + 2 * C) / 4; return [['R2', W + R], ['R1', 2 * W - L], ['P', W], ['S1', 2 * W - H], ['S2', W - R]]; })(),
    };
  };

  J.V.rechner = el => { const { $, $$ } = J.im(el);
    const st = J.S.rechner = J.S.rechner || {};
    const save = J.debounce(() => J.store.save('rechner'), 400);
    const v = (k, d = '') => st[k] ?? d;
    const inp = (k, label, d = '', ph = '', ext = '') => `<label class="f">${label}<input data-k="${k}" inputmode="decimal" value="${esc(v(k, d))}" placeholder="${esc(ph)}" ${ext}></label>`;
    const TABS = [['pos', 'Positionsgröße'], ['ev', 'Erwartungswert'], ['ser', 'Verlustserien'], ['dd', 'Drawdown'], ['zz', 'Zinseszins'], ['piv', 'Pivots & Fibonacci'], ['spec', 'Kontrakte']];
    let tab = st.tab || 'pos';
    el.innerHTML = `<div class="page-hd"><div><h1>Trading-Rechner</h1><p class="mut">Positionsgröße, Erwartungswert, Verlustserien, Pivots – alles, was du vor dem Trade wissen musst</p></div></div>
      <div class="seg rc-tabs">${TABS.map(([k, n]) => `<button data-t="${k}" class="${k === tab ? 'on' : ''}">${n}</button>`).join('')}</div><div id="rcout"></div>`;
    const out = $('#rcout', el);
    const bind = (calc) => { $$('[data-k]', out).forEach(i => { if (st[i.dataset.k] == null && i.type !== 'checkbox' && i.value !== '') st[i.dataset.k] = i.value; i.oninput = () => { st[i.dataset.k] = i.type === 'checkbox' ? i.checked : i.value; save(); calc(); }; i.onchange = i.oninput; }); calc(); };
    const go = t => { tab = st.tab = t; save(); $$('.rc-tabs [data-t]', el).forEach(b => b.classList.toggle('on', b.dataset.t === t)); R[t](); };
    $$('.rc-tabs [data-t]', el).forEach(b => b.onclick = () => go(b.dataset.t));
    const js = (typeof TA !== 'undefined' && TA.journalStats) ? TA.journalStats(J.journal()) : { n: 0 };
    const real = js.n >= 10 && js.winRate != null;

    const R = {
      /* ---------- Positionsgröße ---------- */
      pos() {
        const kinds = [['fut', 'Futures'], ['cfd', 'CFD / Index'], ['fx', 'Forex'], ['stk', 'Aktie']];
        const kind = v('pk', 'fut');
        out.innerHTML = `<div class="split rc-two"><div class="card"><h3>Eingaben</h3>
          <div class="seg rc-kind">${kinds.map(([k, n]) => `<button data-kind="${k}" class="${k === kind ? 'on' : ''}">${n}</button>`).join('')}</div>
          <div class="form rc-form">
            ${inp('acc', 'Kontogröße', '50000')}
            <label class="f">Risiko<span class="rc-inl"><input data-k="risk" inputmode="decimal" value="${esc(v('risk', '1'))}"><select data-k="rmode"><option value="pct" ${v('rmode', 'pct') === 'pct' ? 'selected' : ''}>% vom Konto</option><option value="abs" ${v('rmode') === 'abs' ? 'selected' : ''}>Betrag</option></select></span></label>
            ${kind === 'fut' ? `<label class="f">Kontrakt<select data-k="spec">${SPECS.map(s => `<option value="${s[0]}" ${v('spec', 'NQ') === s[0] ? 'selected' : ''}>${s[0]} · ${s[1]} (${s[5]}${num(s[4], s[4] < 1 ? 2 : 0)}/Pkt)</option>`).join('')}</select></label>` : ''}
            ${kind === 'cfd' ? inp('cfdpv', 'Wert je Punkt und Lot', '1', 'z. B. 1') : ''}
            ${kind === 'fx' ? `<label class="f">Paar<select data-k="fxq"><option value="usd" ${v('fxq', 'usd') === 'usd' ? 'selected' : ''}>xxx/USD (EUR/USD, GBP/USD …)</option><option value="jpy" ${v('fxq') === 'jpy' ? 'selected' : ''}>xxx/JPY (USD/JPY …)</option></select></label>` : ''}
            ${inp('ent', 'Einstieg', '', 'Preis')}
            ${inp('sl', 'Stop-Loss', '', 'Preis')}
            ${inp('tp', 'Ziel (optional)', '', 'Preis')}
            ${inp('fee', kind === 'stk' ? 'Gebühren je Order' : 'Gebühren je Kontrakt/Lot (Hin+Rück)', kind === 'fut' ? '4' : '0')}
          </div><p class="note">Kein Preis zur Hand? Stop-Abstand direkt als Punkte: ${inp('slpts', '', '', 'Stop in Punkten', 'style="max-width:140px"')}</p></div>
          <div class="card glass rc-res" id="rcres"></div></div>
          <div class="card"><h3>Faustregeln</h3><ul class="rc-list"><li><b>1 % oder weniger</b> Risiko pro Trade – so überstehst du auch 10 Verluste in Folge mit unter 10 % Drawdown.</li><li>Erst den <b>Stop</b> aus dem Chart bestimmen (wo ist die Idee falsch?), <b>dann</b> die Größe ausrechnen – nie umgekehrt.</li><li>Bei Prop-Konten zählt der <b>Max-Drawdown</b>, nicht die Kontogröße: rechne mit „Betrag“ = 10–20 % des erlaubten Drawdowns.</li><li>Gebühren und Slippage fressen bei engen Stops schnell 10–20 % des Risikos – Micro-Kontrakte helfen.</li></ul></div>`;
        $$('[data-kind]', out).forEach(b => b.onclick = () => { st.pk = b.dataset.kind; save(); R.pos(); });
        bind(() => {
          const acc = f(v('acc')), rk = f(v('risk')), riskAmt = v('rmode', 'pct') === 'abs' ? rk : ok(acc) && ok(rk) ? acc * rk / 100 : null;
          const e = f(v('ent')), s = f(v('sl')), t = f(v('tp')), fee = f(v('fee')) || 0;
          let dist = ok(e) && ok(s) ? Math.abs(e - s) : f(v('slpts')); const side = ok(e) && ok(s) ? (s < e ? 'Long' : 'Short') : null;
          const res = $('#rcres', out); if (!ok(riskAmt) || !ok(dist) || dist <= 0) { res.innerHTML = '<div class="empty"><b>Kontogröße, Risiko und Stop eingeben</b><span>Das Ergebnis erscheint hier sofort.</span></div>'; return; }
          const rr = ok(t) && ok(e) && dist ? Math.abs(t - e) / dist : null, wrong = ok(t) && side && ((side === 'Long' && t <= e) || (side === 'Short' && t >= e));
          const row = (n, val, sub = '') => `<div><span>${n}</span><b>${val}</b>${sub ? `<small>${sub}</small>` : ''}</div>`;
          let h = '';
          if (kind === 'fut') {
            const S = SPECS.find(x => x[0] === v('spec', 'NQ')) || SPECS[0], cur = S[5];
            const per = dist * S[4] + fee, n = Math.floor(riskAmt / per), perM = S[7] ? dist * S[7] + fee : null, nM = perM ? Math.floor(riskAmt / perM) : null;
            const ticks = dist / S[3];
            h = `<div class="rc-big"><span>${side ? side + ' · ' : ''}${esc(S[0])}</span><b>${n}</b><em>Kontrakt${n === 1 ? '' : 'e'}</em></div>
              ${S[6] ? `<div class="rc-big sm"><span>oder ${esc(S[6])} (Micro)</span><b>${nM}</b><em>Kontrakt${nM === 1 ? '' : 'e'}</em></div>` : ''}
              <div class="rc-grid">${row('Risiko-Budget', m2(riskAmt, cur))}${row('Stop', num(dist, dp(S[3]) || 2) + ' Pkt', num(ticks, 0) + ' Ticks')}${row('Risiko je Kontrakt', m2(per, cur), 'inkl. Gebühren')}${row('Echtes Risiko', m2(n * per, cur), n ? num(n * per / (acc || riskAmt) * 100, 2) + ' %' : 'Stop zu weit für 1 Kontrakt')}
              ${S[6] ? row('Echtes Risiko Micro', m2(nM * perM, cur)) : ''}${ok(rr) ? row('Chance : Risiko', wrong ? 'Ziel falsch' : num(rr, 2) + ' R', wrong ? 'Ziel liegt hinter dem Einstieg' : m2(n * (Math.abs(t - e) * S[4] - fee), cur) + ' bei Ziel') : ''}</div>
              ${n === 0 && nM === 0 ? '<p class="rc-warn">Selbst 1 Micro-Kontrakt überschreitet dein Risiko – Stop enger setzen oder Trade auslassen.</p>' : n === 0 ? `<p class="rc-warn">1 ${esc(S[0])} wäre zu groß – nimm ${esc(S[6])}.</p>` : ''}`;
          } else if (kind === 'stk') {
            const n = Math.floor((riskAmt - 2 * fee) / dist), pos = ok(e) ? n * e : null;
            h = `<div class="rc-big"><span>${side ? side + ' · ' : ''}Aktie</span><b>${Math.max(0, n)}</b><em>Stück</em></div><div class="rc-grid">${row('Risiko-Budget', m2(riskAmt))}${row('Stop je Aktie', num(dist, 2))}${row('Positionswert', m2(pos), ok(acc) && pos ? num(pos / acc * 100, 0) + ' % vom Konto' : '')}${row('Echtes Risiko', m2(n * dist + 2 * fee))}${ok(rr) ? row('Chance : Risiko', wrong ? 'Ziel falsch' : num(rr, 2) + ' R', wrong ? '' : m2(n * Math.abs(t - e) - 2 * fee) + ' bei Ziel') : ''}</div>${ok(pos) && ok(acc) && pos > acc ? '<p class="rc-warn">Positionswert größer als dein Konto – das geht nur mit Hebel/Margin.</p>' : ''}`;
          } else if (kind === 'fx') {
            const jpy = v('fxq', 'usd') === 'jpy', pip = jpy ? 0.01 : 0.0001, pips = dist / pip;
            const pipVal = jpy ? (ok(e) ? 1000 / e : null) : 10; // je Standard-Lot (100.000 Einheiten) in USD
            if (!ok(pipVal)) { res.innerHTML = '<div class="empty"><b>Für JPY-Paare den Einstieg eingeben</b><span>Der Pip-Wert hängt beim USD/JPY vom Kurs ab.</span></div>'; return; }
            const lots = Math.floor((riskAmt / (pips * pipVal + fee)) * 100) / 100;
            h = `<div class="rc-big"><span>${side ? side + ' · ' : ''}Forex</span><b>${num(lots, 2)}</b><em>Lots</em></div><div class="rc-grid">${row('Stop', num(pips, 1) + ' Pips')}${row('Pip-Wert je Lot', m2(pipVal, '$'), '1 Lot = 100.000 Einheiten')}${row('Risiko-Budget', m2(riskAmt, '$'))}${row('Echtes Risiko', m2(lots * (pips * pipVal + fee), '$'))}${row('Mini-Lots (0,1)', num(Math.floor(lots * 10), 0))}${row('Micro-Lots (0,01)', num(Math.floor(lots * 100), 0))}${ok(rr) ? row('Chance : Risiko', wrong ? 'Ziel falsch' : num(rr, 2) + ' R') : ''}</div><p class="note">Pip-Wert gilt für ein Konto in USD. Bei einem Euro-Konto rechnet dein Broker zum aktuellen EUR/USD um.</p>`;
          } else {
            const pv = f(v('cfdpv')) || 1, lots = Math.floor(riskAmt / (dist * pv + fee) * 100) / 100;
            h = `<div class="rc-big"><span>${side ? side + ' · ' : ''}CFD</span><b>${num(lots, 2)}</b><em>Lots</em></div><div class="rc-grid">${row('Stop', num(dist, 2) + ' Pkt')}${row('Wert je Punkt', m2(pv), 'pro Lot')}${row('Risiko-Budget', m2(riskAmt))}${row('Echtes Risiko', m2(lots * (dist * pv + fee)))}${ok(rr) ? row('Chance : Risiko', wrong ? 'Ziel falsch' : num(rr, 2) + ' R', wrong ? '' : m2(lots * (Math.abs(t - e) * pv - fee)) + ' bei Ziel') : ''}</div><p class="note">Den Wert je Punkt findest du in den Kontraktdetails deines Brokers (z. B. 1 € pro Punkt bei einem DAX-CFD mit Lot 1).</p>`;
          }
          res.innerHTML = h;
        });
      },
      /* ---------- Erwartungswert ---------- */
      ev() {
        const wr0 = real ? js.winRate.toFixed(0) : '45', rr0 = real && js.avgWin && js.avgLoss ? (js.avgWin / Math.abs(js.avgLoss)).toFixed(2) : '2';
        out.innerHTML = `<div class="split rc-two"><div class="card"><h3>Deine Zahlen</h3><div class="form rc-form">${inp('wr', 'Trefferquote %', wr0)}${inp('rr', 'Ø Gewinn : Ø Verlust (R)', rr0)}${inp('tpm', 'Trades pro Monat', '20')}${inp('rpt', 'Risiko je Trade', '100')}</div><p class="note">${real ? `Startwerte aus deinen ${js.n} Journal-Trades.` : 'Beispielwerte – ab 10 Journal-Trades kannst du deine echten Werte aus der Statistik nehmen.'}</p></div><div class="card glass rc-res" id="rcres"></div></div>
          <div class="card"><h3>Ab welcher Trefferquote bist du profitabel?</h3><div class="rc-be" id="rcbe"></div><p class="note">Breakeven-Trefferquote = 1 ÷ (1 + Chance:Risiko), ohne Gebühren. Grün = deine Trefferquote liegt darüber.</p></div>`;
        bind(() => {
          const w = f(v('wr', wr0)) / 100, r = f(v('rr', rr0)), n = f(v('tpm', '20')), rp = f(v('rpt', '100'));
          const res = $('#rcres', out); if (!ok(w) || !ok(r) || w <= 0 || w >= 1 || r <= 0) { res.innerHTML = '<div class="empty"><b>Trefferquote (1–99 %) und Chance:Risiko eingeben</b></div>'; return; }
          const ev = w * r - (1 - w), be = 1 / (1 + r), kelly = w - (1 - w) / r, pf = (w * r) / (1 - w);
          res.innerHTML = `<div class="rc-big"><span>Erwartungswert je Trade</span><b class="${ev >= 0 ? 'up' : 'dn'}">${ev >= 0 ? '+' : ''}${num(ev, 2)} R</b><em>${ok(rp) ? m2(ev * rp) + ' je Trade' : ''}</em></div>
            <div class="rc-grid"><div><span>Breakeven-Trefferquote</span><b>${num(be * 100, 1)} %</b><small>${w > be ? 'du liegst ' + num((w - be) * 100, 1) + ' Pkt. darüber' : 'du liegst darunter'}</small></div><div><span>Profit-Faktor</span><b>${num(pf, 2)}</b><small>Gewinne ÷ Verluste</small></div>
            <div><span>Erwartung pro Monat</span><b class="${ev >= 0 ? 'up' : 'dn'}">${ok(n) ? num(ev * n, 1) + ' R' : '–'}</b><small>${ok(n) && ok(rp) ? m2(ev * n * rp) : ''}</small></div><div><span>Kelly-Anteil</span><b>${kelly > 0 ? num(kelly * 100, 1) + ' %' : 'keiner'}</b><small>${kelly > 0 ? 'halber Kelly: ' + num(kelly * 50, 1) + ' % – Profis nehmen meist ¼ davon' : 'kein Vorteil – nicht handeln'}</small></div></div>
            <p class="note">Kelly ist die mathematisch wachstumsstärkste Einsatzgröße – aber nur, wenn deine Zahlen exakt stimmen. Weil sie das nie tun, nimmt man einen Bruchteil.</p>`;
          const RRs = [0.5, 0.75, 1, 1.5, 2, 2.5, 3, 4, 5];
          $('#rcbe', out).innerHTML = RRs.map(x => { const b = 1 / (1 + x); return `<div class="${w > b ? 'ok' : ''}${Math.abs(x - r) < 0.13 ? ' me' : ''}"><span>${num(x, x % 1 ? 2 : 0)} R</span><b>${num(b * 100, 0)} %</b></div>`; }).join('');
        });
      },
      /* ---------- Verlustserien ---------- */
      ser() {
        const wr0 = real ? js.winRate.toFixed(0) : '45';
        out.innerHTML = `<div class="split rc-two"><div class="card"><h3>Eingaben</h3><div class="form rc-form">${inp('swr', 'Trefferquote %', wr0)}${inp('sn', 'Anzahl Trades', '100')}${inp('srp', 'Risiko je Trade %', '1')}</div><p class="note">Verlustserien sind normal – auch mit einer guten Strategie. Wer sie vorher kennt, bleibt ruhig und hält sich an den Plan.</p></div><div class="card glass rc-res" id="rcres"></div></div>
          <div class="card"><h3>Wahrscheinlichkeit einer Verlustserie</h3><div class="rc-bars" id="rcsb"></div><p class="note">Exakt berechnet für unabhängige Trades: Chance, in deinen Trades mindestens einmal so viele Verluste hintereinander zu erleben.</p></div>`;
        bind(() => {
          const w = f(v('swr', wr0)) / 100, n = Math.round(f(v('sn', '100')) || 0), rp = f(v('srp', '1')) || 1;
          const res = $('#rcres', out); if (!ok(w) || w <= 0 || w >= 1 || n < 1 || n > 5000) { res.innerHTML = '<div class="empty"><b>Trefferquote 1–99 % und 1–5.000 Trades eingeben</b></div>'; return; }
          const l = 1 - w, k50 = streakQ(n, l, .5), k90 = streakQ(n, l, .9), worst = Math.max(k90, 1), ddK = (1 - Math.pow(1 - rp / 100, worst)) * 100;
          res.innerHTML = `<div class="rc-big"><span>Typische längste Verlustserie</span><b>${k50}</b><em>Verluste in Folge (in ${n} Trades)</em></div>
            <div class="rc-grid"><div><span>Mit 90 % Sicherheit nicht mehr als</span><b>${k90}</b><small>in Folge</small></div><div><span>Drawdown durch diese Serie</span><b class="dn">−${num(ddK, 1)} %</b><small>bei ${num(rp, 1)} % Risiko</small></div><div><span>Chance auf 5 Verluste in Folge</span><b>${num(streakP(n, 5, l) * 100, 0)} %</b></div><div><span>Chance auf 10 Verluste in Folge</span><b>${num(streakP(n, 10, l) * 100, 0)} %</b></div></div>`;
          const ks = Array.from({ length: 12 }, (_, i) => i + 3);
          $('#rcsb', out).innerHTML = ks.map(k => { const p = streakP(n, k, l) * 100; return `<div><span>${k}×</span><i><em style="width:${Math.max(.5, p)}%" class="${p > 50 ? 'hi' : p > 10 ? 'md' : ''}"></em></i><b>${num(p, p < 1 ? 1 : 0)} %</b></div>`; }).join('');
        });
      },
      /* ---------- Drawdown ---------- */
      dd() {
        out.innerHTML = `<div class="split rc-two"><div class="card"><h3>Drawdown & Erholung</h3><div class="form rc-form">${inp('ddp', 'Drawdown %', '20')}${inp('ddr', 'Ø Gewinn pro Monat % (zum Aufholen)', '3')}</div></div><div class="card glass rc-res" id="rcres"></div></div>
          <div class="card"><h3>Verlust und nötiger Gewinn zum Ausgleich</h3><div class="rc-tbl"><table><thead><tr><th>Verlust</th>${[5, 10, 15, 20, 25, 30, 40, 50, 60, 75, 90].map(d => `<th class="r">−${d} %</th>`).join('')}</tr></thead><tbody><tr><td>Nötiger Gewinn</td>${[5, 10, 15, 20, 25, 30, 40, 50, 60, 75, 90].map(d => `<td class="r ${d >= 50 ? 'dn' : ''}">+${num((1 / (1 - d / 100) - 1) * 100, 1)} %</td>`).join('')}</tr></tbody></table></div><p class="note">Deshalb ist Kapitalerhalt wichtiger als schnelle Gewinne: Ein halbiertes Konto muss sich verdoppeln.</p></div>`;
        bind(() => {
          const d = f(v('ddp', '20')), g = f(v('ddr', '3')); const res = $('#rcres', out);
          if (!ok(d) || d <= 0 || d >= 100) { res.innerHTML = '<div class="empty"><b>Drawdown zwischen 0 und 100 % eingeben</b></div>'; return; }
          const need = (1 / (1 - d / 100) - 1) * 100, mo = ok(g) && g > 0 ? Math.log(1 / (1 - d / 100)) / Math.log(1 + g / 100) : null;
          res.innerHTML = `<div class="rc-big"><span>Nötiger Gewinn zum Ausgleich</span><b class="dn">+${num(need, 1)} %</b><em>nach −${num(d, 1)} %</em></div><div class="rc-grid"><div><span>Dauer bis zum alten Hoch</span><b>${ok(mo) ? num(mo, 1) + ' Monate' : '–'}</b><small>bei ${ok(g) ? num(g, 1) : '–'} % pro Monat</small></div><div><span>Aus 10.000 werden</span><b>${m2(10000 * (1 - d / 100))}</b><small>und brauchen ${m2(10000 - 10000 * (1 - d / 100))} Gewinn</small></div></div>`;
        });
      },
      /* ---------- Zinseszins ---------- */
      zz() {
        out.innerHTML = `<div class="split rc-two"><div class="card"><h3>Wachstum planen</h3><div class="form rc-form">${inp('zs', 'Startkapital', '1000')}${inp('zr', 'Rendite pro Monat %', '3')}${inp('zm', 'Einzahlung pro Monat', '100')}${inp('zn', 'Monate', '24')}${inp('zg', 'Ziel (optional)', '10000')}</div><p class="note">Realistisch bleiben: Sehr gute Trader schaffen über Jahre oft 1–5 % pro Monat – mit Verlustmonaten dazwischen.</p></div><div class="card glass rc-res" id="rcres"></div></div>
          <div class="card"><h3>Verlauf</h3><div id="rczc"></div></div>`;
        bind(() => {
          const s = f(v('zs', '1000')) || 0, r = (f(v('zr', '3')) || 0) / 100, m = f(v('zm', '100')) || 0, n = Math.min(600, Math.round(f(v('zn', '24')) || 0)), g = f(v('zg', '10000'));
          const res = $('#rcres', out); if (n < 1) { res.innerHTML = '<div class="empty"><b>Monate eingeben</b></div>'; return; }
          const path = [s], dep = [s]; let b = s, reach = null; for (let i = 1; i <= n; i++) { b = b * (1 + r) + m; path.push(b); dep.push(s + m * i); if (ok(g) && reach == null && b >= g) reach = i; }
          if (ok(g) && reach == null) { let bb = b; for (let i = n + 1; i <= 1200 && bb < g; i++) { bb = bb * (1 + r) + m; if (bb >= g) reach = i; } }
          res.innerHTML = `<div class="rc-big"><span>Kapital nach ${n} Monaten</span><b>${m2(b)}</b><em>davon eingezahlt ${m2(dep[n])}</em></div><div class="rc-grid"><div><span>Gewinn durch Rendite</span><b class="up">${m2(b - dep[n])}</b></div><div><span>Rendite pro Jahr</span><b>${num((Math.pow(1 + r, 12) - 1) * 100, 1)} %</b><small>aus ${num(r * 100, 2)} % pro Monat</small></div>${ok(g) ? `<div><span>Ziel ${m2(g)} erreicht nach</span><b>${reach ? reach + ' Monaten' : 'über 100 Jahren'}</b><small>${reach ? '≈ ' + num(reach / 12, 1) + ' Jahre' : ''}</small></div>` : ''}</div>`;
          const W = 640, H = 180, mx = Math.max(...path), X = i => (i / n * (W - 20) + 10).toFixed(1), Y = y => (H - 16 - y / (mx || 1) * (H - 30)).toFixed(1);
          $('#rczc', out).innerHTML = `<svg viewBox="0 0 ${W} ${H}" class="rc-svg"><polygon points="${X(0)},${H - 16} ${path.map((y, i) => `${X(i)},${Y(y)}`).join(' ')} ${X(n)},${H - 16}" class="a"/><polyline points="${dep.map((y, i) => `${X(i)},${Y(y)}`).join(' ')}" class="d"/><polyline points="${path.map((y, i) => `${X(i)},${Y(y)}`).join(' ')}" class="p"/>${ok(g) && g <= mx ? `<line x1="10" x2="${W - 10}" y1="${Y(g)}" y2="${Y(g)}" class="g"/><text x="${W - 12}" y="${+Y(g) - 4}" class="r">Ziel</text>` : ''}</svg><div class="ak-leg"><span><i style="background:var(--acc)"></i>Kapital</span><span><i style="background:var(--mut)"></i>Eingezahlt</span></div>`;
        });
      },
      /* ---------- Pivots & Fibonacci ---------- */
      piv() {
        const arch = [['ar:NAS100', 'Nasdaq 100'], ['ar:US500', 'S&P 500'], ['ar:US30', 'Dow'], ['ar:GER40', 'DAX'], ['ar:XAUUSD', 'Gold']];
        out.innerHTML = `<div class="split rc-two"><div class="card"><h3>Pivot-Punkte <small>aus Vortag H/L/C</small></h3><div class="row rc-auto"><select id="pvs">${arch.map(([s, n]) => `<option value="${s}">${n}</option>`).join('')}</select><button class="btn sm" id="pvl">Vortag laden</button><span class="note" id="pvn"></span></div>
          <div class="form rc-form">${inp('ph', 'Hoch', '')}${inp('pl', 'Tief', '')}${inp('pc', 'Schluss', '')}</div><div id="pvo"></div></div>
          <div class="card"><h3>Fibonacci <small>Retracement & Extension</small></h3><div class="form rc-form">${inp('fh', 'Swing-Hoch', '')}${inp('fl', 'Swing-Tief', '')}<label class="f full">Bewegung<select data-k="fd"><option value="up" ${v('fd', 'up') === 'up' ? 'selected' : ''}>Aufwärts (Tief → Hoch)</option><option value="dn" ${v('fd') === 'dn' ? 'selected' : ''}>Abwärts (Hoch → Tief)</option></select></label></div><div id="fbo"></div></div></div>
          <p class="note">Pivots sind Orientierungsmarken, die viele Trader sehen – keine Signale. Am stärksten, wenn sie mit eigenen Levels (Vortag, VWAP, Volume Profile) zusammenfallen.</p>`;
        $('#pvl', out).onclick = async () => {
          const s = $('#pvs', out).value, n = $('#pvn', out); n.textContent = 'lädt …';
          try {
            const ds = await J.load(s, '1T'); const c = (ds?.candles || []).filter(x => x.t < Date.now() - 6 * 3600e3);
            const today = new Date().toISOString().slice(0, 10), done = c.filter(x => new Date(x.t).toISOString().slice(0, 10) < today), p = done[done.length - 1];
            if (!p) throw new Error('keine Tageskerze');
            st.ph = String(p.h); st.pl = String(p.l); st.pc = String(p.c); save(); R.piv(); $('#pvs', out).value = s; $('#pvn', out).textContent = 'Tag ' + J.date(p.t);
          } catch (e) { n.textContent = 'Konnte nicht laden: ' + (e.message || e.code || e); }
        };
        bind(() => {
          const H = f(v('ph')), L = f(v('pl')), C = f(v('pc')), po = $('#pvo', out);
          if (!ok(H) || !ok(L) || !ok(C) || H < L) po.innerHTML = '<p class="note">Hoch, Tief und Schluss des Vortags eingeben oder laden.</p>';
          else { const P = pivots(H, L, C), d = Math.max(dp(v('ph')), dp(v('pl')), dp(v('pc')), 1); po.innerHTML = `<div class="rc-piv">${Object.entries(P).map(([n, L2]) => `<div><h4>${n}</h4>${L2.map(([k, x]) => `<p class="${k[0] === 'R' ? 'r' : k[0] === 'S' ? 's' : 'p'}"><span>${k}</span><b>${num(x, d)}</b></p>`).join('')}</div>`).join('')}</div><p class="note">Spanne Vortag: ${num(H - L, d)} Punkte.</p>`; }
          const fh = f(v('fh')), fl = f(v('fl')), up = v('fd', 'up') === 'up', fo = $('#fbo', out);
          if (!ok(fh) || !ok(fl) || fh <= fl) { fo.innerHTML = '<p class="note">Swing-Hoch und -Tief eingeben (Hoch größer als Tief).</p>'; return; }
          const rg = fh - fl, d = Math.max(dp(v('fh')), dp(v('fl')), 1);
          const lvl = (p) => up ? fh - rg * p : fl + rg * p, ext = p => up ? fl + rg * p : fh - rg * p;
          fo.innerHTML = `<div class="rc-fib"><div><h4>Retracement</h4>${[0, .236, .382, .5, .618, .705, .786, 1].map(p => `<p class="${p === .618 || p === .705 ? 'gold' : ''}"><span>${num(p * 100, 1)} %</span><b>${num(lvl(p), d)}</b></p>`).join('')}</div><div><h4>Extension (Ziele)</h4>${[1.272, 1.414, 1.618, 2, 2.618].map(p => `<p><span>${num(p * 100, 1)} %</span><b>${num(ext(p), d)}</b></p>`).join('')}</div></div><p class="note">Goldene Zone (61,8–70,5 %) hervorgehoben. ${up ? 'Rücksetzer in einer Aufwärtsbewegung' : 'Erholung in einer Abwärtsbewegung'}.</p>`;
        });
      },
      /* ---------- Kontrakte ---------- */
      spec() {
        out.innerHTML = `<div class="card"><h3>Kontrakt-Spezifikationen <small>offizielle Börsenangaben</small></h3><div class="rc-tbl"><table><thead><tr><th>Kürzel</th><th>Markt</th><th>Börse</th><th class="r">Tick</th><th class="r">Tick-Wert</th><th class="r">Wert/Punkt</th><th>Micro</th><th class="r">Micro Wert/Pkt</th><th></th></tr></thead><tbody>
          ${SPECS.map(s => `<tr><td><b>${s[0]}</b></td><td>${s[1]}</td><td>${s[2]}</td><td class="r">${s[3]}</td><td class="r">${s[5]}${num(s[3] * s[4], 2)}</td><td class="r">${s[5]}${num(s[4], s[4] < 1 ? 2 : 0)}</td><td>${s[6] || '–'}</td><td class="r">${s[7] ? s[5] + num(s[7], s[7] < 1 ? 2 : 0) : '–'}</td><td><a class="note" href="${s[9]}" target="_blank" rel="noopener">Quelle ↗</a></td></tr>`).join('')}</tbody></table></div>
          <p class="note">CME-Index-Futures (NQ, ES, YM, RTY) handeln auf Globex Sonntag–Freitag 18:00–17:00 Uhr New York mit täglicher Pause 17–18 Uhr (in Deutschland meist 0–23 Uhr mit Pause 23–24 Uhr; während der Zeitumstellungs-Wochen im Frühjahr/Herbst eine Stunde verschoben). DAX-Futures (Eurex): 01:10–22:00 Uhr deutscher Zeit. Vor dem Handel immer beim eigenen Broker prüfen – Prop-Firmen haben teils eigene Handelszeiten.</p></div>
          <div class="split rc-two"><div class="card"><h3>Ticks ↔ Punkte ↔ Geld</h3><div class="form rc-form"><label class="f">Kontrakt<select data-k="cs">${SPECS.map(s => `<option value="${s[0]}" ${v('cs', 'NQ') === s[0] ? 'selected' : ''}>${s[0]} · ${s[1]}</option>`).join('')}</select></label>${inp('cp', 'Punkte', '10')}${inp('cn', 'Kontrakte', '1')}</div></div><div class="card glass rc-res" id="rcres"></div></div>`;
        bind(() => {
          const S = SPECS.find(x => x[0] === v('cs', 'NQ')) || SPECS[0], p = f(v('cp', '10')), n = f(v('cn', '1')) || 1, res = $('#rcres', out);
          if (!ok(p)) { res.innerHTML = '<div class="empty"><b>Punkte eingeben</b></div>'; return; }
          res.innerHTML = `<div class="rc-big"><span>${num(p, 2)} Punkte ${esc(S[0])} × ${n}</span><b>${m2(p * S[4] * n, S[5])}</b><em>${num(p / S[3], 0)} Ticks</em></div><div class="rc-grid"><div><span>1 Punkt</span><b>${m2(S[4], S[5])}</b></div><div><span>1 Tick (${S[3]})</span><b>${m2(S[3] * S[4], S[5])}</b></div>${S[6] ? `<div><span>Gleiche Bewegung mit ${esc(S[6])}</span><b>${m2(p * S[7] * n, S[5])}</b></div>` : ''}</div>`;
        });
      },
    };
    go(tab);
  };
  window.Rechner = { SPECS, streakP, streakQ, pivots };
}
