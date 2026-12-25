/* Prop-Firmen (Dez 2026) — Vergleich echter Angebote + Bestehens-Chance aus deinen eigenen Zahlen.
   Regeln/Preise am 09.12.2026 recherchiert (offizielle Seiten bzw. Vergleichsseiten, Quelle je Zeile).
   Preise schwanken durch Aktionen ständig – null = kein verlässlicher Listenpreis gefunden. Nichts davon ist erfunden. */
'use strict';
{
  const { $, $$, esc } = J;
  const STAND = '09.12.2026';
  // dd: 'eod' = trailing am Tagesende (stoppt beim Startkapital), 'intra' = trailing intraday, 'static' = fest
  // dailyFail: true = Tageslimit-Bruch beendet die Challenge, false = nur Handelsstopp für den Tag
  const PLANS = [
    { id: 'ts', firm: 'Topstep', plan: 'Trading Combine', mkt: 'Futures', cur: '$', bill: 'mtl.', ddType: 'eod', daily: 0, minDays: 2, cons: 50, split: 90, act: 149, note: 'Bester Tag < 50 % des Gewinnziels. 100K-Konto gibt es auch – Preis siehe Website.', src: 'https://www.topstep.com/climbhigher/', srcL: 'topstep.com', buy: 'https://www.topstep.com/',
      opts: [{ size: 50000, price: 49, target: 3000, dd: 2000 }, { size: 150000, price: 149, target: 9000, dd: 4500 }] },
    { id: 'ap50e', firm: 'Apex Trader Funding', plan: 'EOD (Apex 4.0)', mkt: 'Futures', price: null, cur: '$', bill: 'einmalig', ddType: 'eod', daily: 1000, dailyFail: false, minDays: 1, cons: null, split: 100, act: 139, note: 'Seit März 2026 neue Regeln (Apex 4.0). Preis fast immer mit Rabattcode – siehe Website.', src: 'https://apextraderfunding.com/', srcL: 'apextraderfunding.com · pipback.com', buy: 'https://apextraderfunding.com/',
      opts: [{ size: 50000, target: 3000, dd: 2000 }] },
    { id: 'ap50i', firm: 'Apex Trader Funding', plan: 'Intraday Trail', mkt: 'Futures', price: null, cur: '$', bill: 'einmalig', ddType: 'intra', daily: 0, minDays: 1, cons: null, split: 100, act: null, note: 'Drawdown zieht intraday mit (auch unrealisierte Gewinne).', src: 'https://apextraderfunding.com/', srcL: 'apextraderfunding.com · propfirmsfinder.com', buy: 'https://apextraderfunding.com/',
      opts: [{ size: 25000, target: 1500, dd: 1000 }, { size: 50000, target: 3000, dd: 2000 }] },
    { id: 'tpt', firm: 'Take Profit Trader', plan: 'Test', mkt: 'Futures', cur: '$', bill: 'mtl.', ddType: 'eod', daily: 0, minDays: 5, cons: 50, split: 80, act: null, note: 'Im PRO-Konto Drawdown intraday, PRO+ 90 % Anteil.', src: 'https://takeprofittrader.com/', srcL: 'takeprofittrader.com · pipback.com', buy: 'https://takeprofittrader.com/',
      opts: [{ size: 25000, price: 150, target: 1500, dd: 1500 }, { size: 50000, price: 170, target: 3000, dd: 2000 }, { size: 100000, price: 330, target: 6000, dd: 3000 }, { size: 150000, price: 360, target: 9000, dd: 4500 }] },
    { id: 'mffu', firm: 'MyFundedFutures', plan: 'Rapid EOD', mkt: 'Futures', cur: '$', bill: 'einmalig', ddType: 'eod', daily: 0, minDays: 4, cons: 30, split: 90, act: null, note: 'Seit Aug. 2026: Drawdown auch im Funded-Konto am Tagesende. Strenge 30 %-Konsistenz.', src: 'https://myfundedfutures.com/', srcL: 'myfundedfutures.com · financemagnates.com', buy: 'https://myfundedfutures.com/',
      opts: [{ size: 50000, price: 157, target: 3000, dd: 2000 }] },
    { id: 'ft2', firm: 'FTMO', plan: '2-Step', mkt: 'CFD', cur: '€', bill: 'einmalig', ddType: 'static', dailyFail: true, minDays: 4, cons: null, split: 90, act: null, pct: { target: 10, target2: 5, dd: 10, daily: 5 }, note: 'Gebühr wird mit der ersten Auszahlung erstattet. Phase 2: 5 %.', src: 'https://ftmo.com/en/2-step-challenge/', srcL: 'ftmo.com', buy: 'https://ftmo.com/',
      opts: [{ size: 25000, price: 250 }, { size: 50000, price: 345 }, { size: 100000, price: 540 }, { size: 200000, price: 1080 }], def: 2 },
    { id: 'ft1s', firm: 'FTMO', plan: '1-Step', mkt: 'CFD', price: null, cur: '€', bill: 'einmalig', ddType: 'eod', dailyFail: true, minDays: 0, cons: 50, split: 90, act: null, pct: { target: 10, dd: 10, daily: 3 }, note: 'Seit Feb. 2026. Max-Verlust trailing am Tagesende, Tageslimit 3 %.', src: 'https://ftmo.com/', srcL: 'ftmo.com · propfirmsfinder.com', buy: 'https://ftmo.com/',
      opts: [{ size: 100000 }] },
    { id: 'fp', firm: 'FundingPips', plan: '2-Step Standard', mkt: 'CFD', cur: '$', bill: 'einmalig', ddType: 'static', dailyFail: true, minDays: 0, cons: null, split: 80, act: null, pct: { target: 8, target2: 5, dd: 10, daily: 5 }, note: 'Listenpreise laut Vergleichsseiten (100K je nach Seite $522–$555). Gebühr zurück nach der 4. Auszahlung.', src: 'https://fundingpips.com/', srcL: 'fundingpips.com · propfirmsfinder.com', buy: 'https://fundingpips.com/',
      opts: [{ size: 5000, price: 36 }, { size: 10000, price: 66 }, { size: 50000, price: 289 }, { size: 100000, price: 529 }], def: 3 },
    { id: 't5hs', firm: 'The5ers', plan: 'High Stakes', mkt: 'CFD', price: null, cur: '$', bill: 'einmalig', ddType: 'static', dailyFail: true, minDays: 0, winDays: 3, cons: null, split: 80, act: null, pct: { target: 10, target2: 5, dd: 10, daily: 5 }, note: 'Mind. 3 Gewinntage (≥ 0,5 %) pro Phase. Für 50K/100K gibt es auch eine günstigere Variante mit 4 %/8 %.', src: 'https://the5ers.com/high-stakes/', srcL: 'the5ers.com', buy: 'https://the5ers.com/high-stakes/',
      opts: [{ size: 100000 }] },
  ];
  // Konkretes Angebot (Firma + Kontogröße) zusammensetzen; Prozent-Regeln in $ umrechnen
  const resolve = (p, i) => { const o = p.opts[i] || p.opts[0], r = { ...p, ...o, price: o.price ?? p.price ?? null, key: p.id + ':' + o.size }; if (p.pct) for (const k in p.pct) if (r[k] == null) r[k] = o.size * p.pct[k] / 100; r.daily = r.daily || 0; return r; };
  const kSize = n => n >= 1000 ? (n / 1000) + 'K' : String(n);
  const DDN = { eod: 'Trailing (Tagesende)', intra: 'Trailing (intraday)', static: 'Statisch' };
  const money = (v, c = '$') => v == null ? '–' : c + Math.round(v).toLocaleString('de-DE');

  /* Monte-Carlo: Trades als Bernoulli in R, Risiko in $ pro Trade. Gibt Quote, Ø Tage, Ausfallgrund zurück. */
  const sim = (p, o, runs = 3000) => {
    const risk = p.dd * o.riskPct / 100, win = o.wr / 100, maxDays = 60;
    let pass = 0, days = 0, why = { dd: 0, day: 0, time: 0 };
    const phase = (target) => {
      let bal = 0, peak = 0, eodPeak = 0, d = 0, best = 0, wd = 0;
      while (d < maxDays) {
        d++; let dayP = 0;
        for (let k = 0; k < o.tpd; k++) {
          const r = Math.random() < win ? o.rr : -1; bal += r * risk; dayP += r * risk;
          if (p.ddType === 'intra') peak = Math.max(peak, bal);
          const floor = p.ddType === 'static' ? -p.dd : Math.min((p.ddType === 'intra' ? peak : eodPeak) - p.dd, 0);
          if (bal <= floor) return { ok: false, d, w: 'dd' };
          if (p.daily && dayP <= -p.daily) { if (p.dailyFail) return { ok: false, d, w: 'day' }; break; }
          if (bal >= target) break;
        }
        eodPeak = Math.max(eodPeak, bal); best = Math.max(best, dayP); if (dayP >= p.size * .005) wd++;
        if (bal >= target && d >= Math.max(1, p.minDays) && (!p.cons || best <= bal * p.cons / 100) && wd >= (p.winDays || 0)) return { ok: true, d };
      }
      return { ok: false, d, w: 'time' };
    };
    for (let i = 0; i < runs; i++) {
      let r = phase(p.target), dd = r.d;
      if (r.ok && p.target2) { const r2 = phase(p.target2); dd += r2.d; r = r2; }
      if (r.ok) { pass++; days += dd; } else why[r.w]++;
    }
    const fails = runs - pass || 1;
    return { q: pass / runs * 100, days: pass ? days / pass : null, why: { dd: why.dd / fails * 100, day: why.day / fails * 100, time: why.time / fails * 100 } };
  };
  let EURUSD = null; // live aus deinen Marktdaten, sonst keine Umrechnung
  const usd = (v, cur) => v == null ? null : cur === '€' ? (EURUSD ? v * EURUSD : null) : v;
  const costPerPass = (p, s) => {
    if (p.price == null || !s.q) return null;
    const months = p.bill === 'mtl.' ? Math.max(1, Math.ceil((s.days || 21) / 21)) : 1;
    return p.price * months / (s.q / 100) + (p.act || 0);
  };

  J.V.props = el => { const { $, $$ } = J.im(el);
    const js = TA.journalStats(J.journal());
    const real = js.n >= 10 && js.winRate != null && js.avgWin && js.avgLoss;
    const st = J.S.propSim = J.S.propSim || {};
    const o = { wr: st.wr ?? (real ? +js.winRate.toFixed(0) : 45), rr: st.rr ?? (real ? +Math.abs(js.avgWin / js.avgLoss).toFixed(2) : 2), riskPct: st.riskPct ?? 12.5, tpd: st.tpd ?? 2 };
    let filt = st.filt || 'Alle', sort = st.sort || 'q', res = {};

        st.sel = st.sel || {};
    const defI = p => p.def ?? Math.max(0, p.opts.findIndex(x => x.size === 50000));
    const cur = p => resolve(p, st.sel[p.id] ?? defI(p));
    const simOf = r => res[r.key] || (res[r.key] = sim(r, o));
    const run = () => { res = {}; for (const p of PLANS) simOf(cur(p)); };
    const ring = q => { const c = 2 * Math.PI * 22, col = q >= 50 ? 'var(--bull)' : q >= 25 ? 'var(--warn)' : 'var(--bear)'; return `<svg class="pf-ring" viewBox="0 0 54 54"><circle cx="27" cy="27" r="22" class="t"/><circle cx="27" cy="27" r="22" stroke="${col}" stroke-dasharray="${c * q / 100} ${c}" transform="rotate(-90 27 27)"/><text x="27" y="31">${Math.round(q)}%</text></svg>`; };

    const render = () => {
      const L = PLANS.filter(pp => filt === 'Alle' || pp.mkt === filt).map(pp => { const p = cur(pp), s = simOf(p); return { pp, p, s, c: costPerPass(p, s) }; });
      L.sort((a, b) => sort === 'q' ? b.s.q - a.s.q : sort === 'cost' ? (usd(a.c, a.p.cur) ?? 1e9) - (usd(b.c, b.p.cur) ?? 1e9) : (usd(a.p.price, a.p.cur) ?? 1e9) - (usd(b.p.price, b.p.cur) ?? 1e9));
      const best = L.filter(x => usd(x.c, x.p.cur) != null).sort((a, b) => usd(a.c, a.p.cur) - usd(b.c, b.p.cur))[0];
      el.innerHTML = `<div class="page-hd"><div><h1>Prop-Firmen</h1><p class="mut">Echte Angebote im Vergleich – und wie wahrscheinlich <b>du</b> sie mit deinen Zahlen bestehst</p></div><span class="chip">Stand ${STAND}</span></div>
      <div class="card glass pf-sim"><div class="pf-simhd"><div><h3>Deine Trading-Zahlen</h3><p class="note">${real ? `Startwerte aus deinen ${js.n} Journal-Trades.` : 'Beispielwerte – ab 10 Journal-Trades nimmt die Seite deine echten Werte.'} Jede Firma wird 3.000-mal mit ihren eigenen Regeln simuliert (max. 60 Handelstage).</p></div></div>
        <div class="form pf-in"><label class="f">Trefferquote %<input id="pw" inputmode="decimal" value="${o.wr}"></label><label class="f">Gewinn : Verlust (R)<input id="pr" inputmode="decimal" value="${o.rr}"></label><label class="f">Risiko/Trade (% vom Drawdown)<input id="pk" inputmode="decimal" value="${o.riskPct}"></label><label class="f">Trades pro Tag<input id="pt" inputmode="numeric" value="${o.tpd}"></label><button class="btn pri" id="pgo">Neu berechnen</button></div>
        ${best ? `<div class="pf-best"><span>Günstigster Weg zum Funded-Konto mit deinen Zahlen</span><b>${esc(best.p.firm)} · ${esc(best.p.plan)} ${kSize(best.p.size)}</b><em>≈ ${money(best.c, best.p.cur)}${best.p.cur === '€' ? ` (≈ ${money(usd(best.c, '€'))})` : ''} erwartete Kosten bis bestanden</em></div>` : ''}</div>
      <div class="row pf-bar"><div class="seg">${['Alle', 'Futures', 'CFD'].map(f => `<button class="${f === filt ? 'on' : ''}" data-f="${f}">${f}</button>`).join('')}</div><div class="sp"></div><span class="note">Sortieren</span><div class="seg">${[['q', 'Chance'], ['cost', 'Kosten/Pass'], ['price', 'Preis']].map(([k, n]) => `<button class="${k === sort ? 'on' : ''}" data-s="${k}">${n}</button>`).join('')}</div></div>
      <div class="pf-grid">${L.map(({ pp, p, s, c }) => `<div class="card pf-card"><div class="pf-top">${ring(s.q)}<div class="pf-nm"><small>${esc(p.firm)} · ${p.mkt}</small><b>${esc(p.plan)} ${kSize(p.size)}</b><span>${p.price != null ? `${money(p.price, p.cur)} <i>${p.bill}</i>` : '<i>Preis: siehe Website (Aktionen)</i>'}</span></div></div>
        ${pp.opts.length > 1 ? `<div class="pf-opts" role="group" aria-label="Kontogröße">${pp.opts.map((x, i) => `<button class="${x.size === p.size ? 'on' : ''}" data-o="${pp.id}|${i}">${kSize(x.size)}${x.price != null ? `<small>${money(x.price, pp.cur)}</small>` : ''}</button>`).join('')}</div>` : ''}<dl class="pf-dl"><div><dt>Gewinnziel</dt><dd>${money(p.target)}${p.target2 ? ` + ${money(p.target2)}` : ''}</dd></div><div><dt>Max. Verlust</dt><dd>${money(p.dd)}<small>${DDN[p.ddType]}</small></dd></div><div><dt>Tageslimit</dt><dd>${p.daily ? money(p.daily) + `<small>${p.dailyFail ? 'Bruch = raus' : 'nur Tagesstopp'}</small>` : 'keins'}</dd></div><div><dt>Mind. Tage</dt><dd>${p.minDays || '–'}${p.winDays ? `<small>${p.winDays} Gewinntage</small>` : ''}</dd></div><div><dt>Konsistenz</dt><dd>${p.cons ? p.cons + ' %' : '–'}</dd></div><div><dt>Gewinnanteil</dt><dd>${p.split} %${p.act ? `<small>Aktivierung ${money(p.act)}</small>` : ''}</dd></div></dl>
        <div class="pf-why">${s.q < 99 ? `<span>Scheitert meist an: <b>${s.why.dd >= s.why.day && s.why.dd >= s.why.time ? 'Max. Verlust' : s.why.day >= s.why.time ? 'Tageslimit' : 'Zeit (60 Tage)'}</b></span>` : ''}${s.days ? `<span>Ø ${s.days.toFixed(0)} Tage bis bestanden</span>` : ''}${c != null ? `<span>≈ ${money(c, p.cur)} pro Pass</span>` : ''}<span>Risiko/Trade ${money(p.dd * o.riskPct / 100)}</span></div>
        <p class="note">${esc(p.note)}</p>
        <div class="row nw pf-ft"><a class="note" href="${p.src}" target="_blank" rel="noopener">Quelle: ${esc(p.srcL)} ↗</a><div class="sp"></div><button class="btn sm ghost" data-add="${pp.id}" title="Im Funded-Tracker anlegen">${J.icon('plus')}Tracker</button><a class="btn sm pri" href="${pp.buy}" target="_blank" rel="noopener">Zur Firma ↗</a></div></div>`).join('')}</div>
      <p class="note pf-disc">Regeln und Preise am ${STAND} recherchiert. Prop-Firmen ändern Preise und Regeln oft (Rabattcodes, neue Versionen) – vor dem Kauf immer auf der offiziellen Seite prüfen. Die Simulation nimmt unabhängige Trades mit festem Risiko an; sie ist eine Schätzung, keine Garantie und keine Finanzberatung.${EURUSD ? ` Euro-Preise für Vergleiche mit EUR/USD ${EURUSD.toFixed(4)} umgerechnet.` : ''}</p>`;
      $$('[data-f]', el).forEach(b => b.onclick = () => { filt = st.filt = b.dataset.f; J.store.save('propSim'); render(); });
      $$('[data-s]', el).forEach(b => b.onclick = () => { sort = st.sort = b.dataset.s; J.store.save('propSim'); render(); });
      $('#pgo', el).onclick = () => {
        const n = (id, lo, hi) => { const v = parseFloat(String($(id, el).value).replace(',', '.')); return isFinite(v) ? J.clamp(v, lo, hi) : null; };
        o.wr = n('#pw', 1, 99) ?? o.wr; o.rr = n('#pr', .1, 20) ?? o.rr; o.riskPct = n('#pk', 1, 100) ?? o.riskPct; o.tpd = Math.round(n('#pt', 1, 20) ?? o.tpd);
        Object.assign(st, { wr: o.wr, rr: o.rr, riskPct: o.riskPct, tpd: o.tpd }); J.store.save('propSim'); run(); render();
      };
      $$('[data-o]', el).forEach(b => b.onclick = () => { const [id, i] = b.dataset.o.split('|'); st.sel[id] = +i; J.store.save('propSim'); render(); });
      $$('[data-add]', el).forEach(b => b.onclick = () => {
        const p = cur(PLANS.find(x => x.id === b.dataset.add));
        J.S.funded = J.S.funded || [];
        J.S.funded.push({ id: J.uid(), name: `${p.firm.split(' ')[0]} ${p.plan} ${kSize(p.size)}`, firm: p.firm, phase: 'Challenge', size: p.size, target: p.target, maxDD: p.dd, ddType: p.ddType === 'static' ? 'static' : 'trailing', dayLimit: p.daily || 0, payoutMin: 0, split: p.split, entries: [], payouts: [] });
        J.store.save('funded'); J.toast('Konto im Funded-Tracker angelegt'); location.hash = '#funded';
      });
    };
    run(); render();
    if (!EURUSD) J.load('EURUSD=X', '1T').then(ds => { const q = J.quote(ds); if (q && q.last > .5 && q.last < 2) { EURUSD = q.last; if (el.isConnected) render(); } }).catch(() => { });
  };
  window.PropFirms = { PLANS, sim, resolve, STAND };
}
