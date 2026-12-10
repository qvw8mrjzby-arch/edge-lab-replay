/* Setup-Statistik (Dez 2026) — Markt-Statistik → Tab „Setups“.
   Wie oft schließt das Gap? Wird das Vortageshoch getestet? Bricht die Initial Balance aus? Was bringt ein Opening-Range-Breakout?
   Daten: data/edge/<ID>-setups.json (tools/build-setups.mjs) – ein Datensatz je Kassa-Handelstag seit 2020, live filterbar.
   Nur Live-Bereich (kein Einfluss aufs Replay). Alles aus echten 1-Minuten-Kursen (Dukascopy-Bid), nichts geschätzt. */
'use strict';
{
  const { $, $$, esc, num } = J;
  const NH = window.EdgeStats = window.EdgeStats || {};
  const cache = {};
  const load = id => cache[id] || (cache[id] = J.getJSON(`edge/${id}-setups.json`, 1).then(d => { const ix = Object.fromEntries(d.cols.map((c, i) => [c, i])); d.R = d.rows.map(r => { const o = {}; for (const k in ix) o[k] = r[ix[k]]; return o; }); return d; }).catch(e => { delete cache[id]; throw e; }));
  const pct = (a, b) => b ? a / b * 100 : null;
  const med = a => { const s = a.filter(x => x != null && isFinite(x)).sort((x, y) => x - y); if (!s.length) return null; const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
  const avg = a => { const s = a.filter(x => x != null && isFinite(x)); return s.length ? s.reduce((x, y) => x + y, 0) / s.length : null; };
  const P = v => v == null ? '–' : num(v, 0) + ' %';
  const WD = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
  const OPENS = [['alle', 'Alle Tage', () => true], ['up', 'über Vortagesschluss', r => r.o > r.pc], ['dn', 'unter Vortagesschluss', r => r.o < r.pc], ['aboveH', 'über Vortageshoch', r => r.o > r.ph], ['belowL', 'unter Vortagestief', r => r.o < r.pl], ['inside', 'in der Vortagesspanne', r => r.o <= r.ph && r.o >= r.pl]];
  const PER = [[0, 'Seit 2020'], [36, '3 Jahre'], [12, '12 Monate'], [3, '3 Monate']];
  const ymd = d => { const s = String(d); return Date.UTC(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6, 8)); };

  /* Kennzahlen aus einer Auswahl von Tagen */
  NH.setupStats = (R) => {
    const n = R.length, gapMin = .0005;
    const gaps = R.filter(r => Math.abs(r.o - r.pc) / r.pc >= gapMin);
    const fill = g => g.filter(r => r.gf >= 0);
    const bucket = [[0, .25], [.25, .5], [.5, 1], [1, 99]].map(([a, b]) => { const g = gaps.filter(r => { const x = Math.abs(r.o - r.pc) / r.pc * 100; return x >= a && x < b; }); return { a, b, n: g.length, f: pct(fill(g).length, g.length) }; });
    const up = gaps.filter(r => r.o > r.pc), dn = gaps.filter(r => r.o < r.pc);
    const ib = R.filter(r => r.ibh > r.ibl), ibU = ib.filter(r => r.h > r.ibh), ibD = ib.filter(r => r.l < r.ibl), ibB = ib.filter(r => r.h > r.ibh && r.l < r.ibl);
    const ext = (r, s) => s > 0 ? (r.h - r.ibh) / (r.ibh - r.ibl) : (r.ibl - r.l) / (r.ibh - r.ibl);
    const orb = (k) => { const T = R.filter(r => r[k] === 1 || r[k] === -1); const r1 = T.map(r => r[k + 'r1']).filter(x => x != null), r2 = T.map(r => r[k + 'r2']).filter(x => x != null); return { n: T.length, long: pct(T.filter(r => r[k] === 1).length, T.length), w1: pct(r1.filter(x => x >= 1).length, r1.length), w2: pct(r2.filter(x => x >= 2).length, r2.length), e1: avg(r1), e2: avg(r2), path1: r1, path2: r2 }; };
    const on = R.filter(r => r.onh != null && r.onl != null);
    return {
      n, from: R.length ? R[0].d : null, to: R.length ? R[R.length - 1].d : null,
      gap: { n: gaps.length, f: pct(fill(gaps).length, gaps.length), fu: pct(fill(up).length, up.length), nu: up.length, fd: pct(fill(dn).length, dn.length), nd: dn.length, t: med(fill(gaps).map(r => r.gf)), t30: pct(gaps.filter(r => r.gf >= 0 && r.gf < 30).length, gaps.length), bucket },
      pd: { h: pct(R.filter(r => r.tph >= 0).length, n), l: pct(R.filter(r => r.tpl >= 0).length, n), both: pct(R.filter(r => r.tph >= 0 && r.tpl >= 0).length, n), none: pct(R.filter(r => r.tph < 0 && r.tpl < 0).length, n), cAbove: pct(R.filter(r => r.c > r.ph).length, n), cBelow: pct(R.filter(r => r.c < r.pl).length, n), holdH: pct(R.filter(r => r.tph >= 0 && r.c > r.ph).length, R.filter(r => r.tph >= 0).length), holdL: pct(R.filter(r => r.tpl >= 0 && r.c < r.pl).length, R.filter(r => r.tpl >= 0).length), th: med(R.filter(r => r.tph > 0).map(r => r.tph)), tl: med(R.filter(r => r.tpl > 0).map(r => r.tpl)) },
      on: { n: on.length, h: pct(on.filter(r => r.tonh >= 0).length, on.length), l: pct(on.filter(r => r.tonl >= 0).length, on.length), both: pct(on.filter(r => r.tonh >= 0 && r.tonl >= 0).length, on.length) },
      ib: { n: ib.length, u: pct(ibU.length, ib.length), d: pct(ibD.length, ib.length), b: pct(ibB.length, ib.length), none: pct(ib.filter(r => r.h <= r.ibh && r.l >= r.ibl).length, ib.length), extU: med(ibU.map(r => ext(r, 1))), extD: med(ibD.map(r => ext(r, -1))), share: med(ib.map(r => (r.ibh - r.ibl) / (r.h - r.l) * 100)), out: pct(ib.filter(r => r.c > r.ibh || r.c < r.ibl).length, ib.length) },
      orb15: orb('b15'), orb5: orb('b5'),
      hl: { first30: pct(R.filter(r => r.th < 30 || r.tl < 30).length, n), first60: pct(R.filter(r => r.th < 60 || r.tl < 60).length, n), highFirst: pct(R.filter(r => r.th < r.tl).length, n), green: pct(R.filter(r => r.c > r.o).length, n), th: R.map(r => r.th), tl: R.map(r => r.tl) },
    };
  };

  const big = (v, lbl, sub = '', cls = '') => `<div class="su-k ${cls}"><b>${P(v)}</b><span>${lbl}</span>${sub ? `<small>${sub}</small>` : ''}</div>`;
  const bar = (v, cls = '') => `<i class="su-bar"><em class="${cls}" style="width:${Math.max(0, Math.min(100, v || 0))}%"></em></i>`;
  const hist = (th, tl, len) => {
    const B = Math.ceil(len / 30), H = new Array(B).fill(0), L = new Array(B).fill(0);
    th.forEach(m => { if (m >= 0) H[Math.min(B - 1, Math.floor(m / 30))]++; }); tl.forEach(m => { if (m >= 0) L[Math.min(B - 1, Math.floor(m / 30))]++; });
    const mx = Math.max(1, ...H, ...L);
    return `<div class="su-hist">${H.map((h, i) => `<div title="${h} Hochs · ${L[i]} Tiefs"><i style="height:${h / mx * 100}%" class="h"></i><i style="height:${L[i] / mx * 100}%" class="l"></i></div>`).join('')}</div>`;
  };
  const curve = (rs) => {
    if (rs.length < 3) return ''; let s = 0; const c = rs.map(x => (s += x)); const W = 300, Hh = 60, mx = Math.max(0, ...c), mn = Math.min(0, ...c);
    const pts = c.map((v, i) => `${(i / (c.length - 1) * W).toFixed(1)},${(Hh - 4 - (v - mn) / (mx - mn || 1) * (Hh - 8)).toFixed(1)}`).join(' ');
    return `<svg viewBox="0 0 ${W} ${Hh}" class="su-curve" preserveAspectRatio="none"><line x1="0" x2="${W}" y1="${(Hh - 4 - (0 - mn) / (mx - mn || 1) * (Hh - 8)).toFixed(1)}" y2="${(Hh - 4 - (0 - mn) / (mx - mn || 1) * (Hh - 8)).toFixed(1)}" class="z"/><polyline points="${pts}" class="${s >= 0 ? 'up' : 'dn'}"/></svg>`;
  };
  const er = v => v == null ? '–' : (v >= 0 ? '+' : '') + num(v, 2) + ' R';


  /* Heute im Kontext: heutige Kassa-Eröffnung (bzw. aktueller Kurs vor der Eröffnung) gegen ähnliche Tage seit 2020 */
  NH.today = (d, agg) => {
    if (!agg || !agg.c || !agg.c.length) return null;
    const lp = t => Core.localParts(t, d.tz), dk = p => p.y * 10000 + p.m * 100 + p.d;
    const last = agg.c[agg.c.length - 1], lpN = lp(Date.now() / 1000), today = dk(lpN);
    const prevRow = [...d.R].reverse().find(r => r.d < today); if (!prevRow) return null;
    // Vortag = letzter vollständiger Kassa-Tag vor heute (aus den 5-Min.-Kerzen, falls neuer als der Datensatz)
    let pc = prevRow.c, ph = prevRow.h, pl = prevRow.l, pd = prevRow.d;
    const byDay = {}; for (const b of agg.c) { const q = lp(b[0]), m = q.h * 60 + q.mi; if (m < d.open || m >= d.close) continue; const k = dk(q); const x = byDay[k] || (byDay[k] = { o: b[1], h: b[2], l: b[3], c: b[4], n: 0 }); x.h = Math.max(x.h, b[2]); x.l = Math.min(x.l, b[3]); x.c = b[4]; x.n++; }
    const ks = Object.keys(byDay).map(Number).filter(k => k < today && byDay[k].n >= (d.close - d.open) / 5 * .6).sort();
    const lk = ks[ks.length - 1]; if (lk && lk > pd) { const x = byDay[lk]; pc = x.c; ph = x.h; pl = x.l; pd = lk; }
    const td = byDay[today], open = td ? td.o : null, mNow = lpN.h * 60 + lpN.mi, wdN = new Date(Date.UTC(lpN.y, lpN.m - 1, lpN.d)).getUTCDay();
    const before = !td && wdN >= 1 && wdN <= 5 && mNow < d.open;
    const ref = open ?? last[4], live = !open;
    const gap = (ref - pc) / pc * 100, zone = ref > ph ? 'aboveH' : ref < pl ? 'belowL' : 'inside';
    const g = Math.abs(gap), sim = d.R.filter(r => { const x = (r.o - r.pc) / r.pc * 100; return Math.sign(x) === Math.sign(gap) && Math.abs(Math.abs(x) - g) <= Math.max(.12, g * .35); });
    const sz = d.R.filter(r => (zone === 'aboveH' ? r.o > r.ph : zone === 'belowL' ? r.o < r.pl : r.o <= r.ph && r.o >= r.pl));
    const S1 = NH.setupStats(sim), S2 = NH.setupStats(sz);
    return { live, before, open, ref, pc, ph, pl, pd, gap, zone, sim: S1, zoneS: S2, done: td ? { h: td.h, l: td.l, c: td.c, filled: gap > 0 ? td.l <= pc : td.h >= pc, tph: td.h >= ph, tpl: td.l <= pl } : null, mNow, at: last[0] };
  };
  const todayCard = (d, T) => {
    if (!T) return '';
    const ZN = { aboveH: 'über dem Vortageshoch', belowL: 'unter dem Vortagestief', inside: 'innerhalb der Vortagesspanne' };
    const oT = `${String(Math.floor(d.open / 60)).padStart(2, '0')}:${String(d.open % 60).padStart(2, '0')}`;
    const ok2 = (flag) => flag == null ? '' : flag ? ' <em class="su-yes">heute schon passiert</em>' : '';
    const ds = String(T.pd); const pdS = ds.slice(6, 8) + '.' + ds.slice(4, 6) + '.';
    return `<div class="card glass su-today"><div class="su-th"><div><span class="note">${!T.live ? 'Heute eröffnet' : T.before ? `Vor der Kassa-Eröffnung (${oT} Ortszeit) – aktueller Kurs` : 'Letzter Kurs – heute keine Kassa-Eröffnung in den Daten'}</span><h3>${num(T.ref, 2)} <small>${T.gap >= 0 ? '+' : ''}${num(T.gap, 2)} % zum Vortagesschluss ${num(T.pc, 2)} (${pdS})</small></h3><p class="note">Liegt ${ZN[T.zone]} (Vortag ${num(T.pl, 2)} – ${num(T.ph, 2)})</p></div></div>
      <div class="su-ks">${Math.abs(T.gap) >= .05 ? big(T.sim.gap.f, `Gap schließt (${T.sim.n} ähnliche Gaps)`, `Vortagesschluss ${num(T.pc, 2)} wird erreicht` + ok2(T.done && T.done.filled)) : ''}
        ${big(T.zoneS.pd.h, 'Vortageshoch wird erreicht', `${T.zoneS.n} Tage mit Eröffnung ${ZN[T.zone]}` + ok2(T.done && T.done.tph))}${big(T.zoneS.pd.l, 'Vortagestief wird erreicht', '' + ok2(T.done && T.done.tpl))}${big(T.zoneS.hl.green, 'Schluss über Eröffnung', '', T.zoneS.hl.green >= 50 ? 'u' : 'd')}</div>
      <p class="note">Häufigkeiten aus allen Tagen seit 2020 mit ähnlicher Eröffnung – eine Orientierung, kein Signal. Kurs aus den 5-Minuten-Kerzen (stündlich aktualisiert), Stand ${new Date(T.at * 1000 + 300000).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Berlin' })} Uhr.</p></div>`;
  };

  NH.setupsTab = async (B, id, srcEl) => {
    let d; try { d = await load(id); } catch { B.innerHTML = `<div class="card empty"><b>Setup-Statistik für ${esc(id)} nicht verfügbar</b><span>${id === 'XAUUSD' ? 'Für Gold gibt es keine feste Kassa-Session wie bei Aktienindizes – wähle Nasdaq, S&P, Dow oder DAX.' : 'Sie entsteht mit der GitHub-Aktion „Kursdaten-Archiv aktualisieren“.'}</span></div>`; if (srcEl) srcEl.textContent = ''; return; }
    let agg = null; try { agg = await J.getJSON(`agg/${id}-5m.json`); } catch { }
    let T = null; try { T = NH.today(d, agg); } catch (e) { console.warn(e); }
    const st = J.S.settings.setupF = Object.assign({ per: 0, wd: 0, op: 'alle' }, J.S.settings.setupF || {});
    const save = () => { try { J.store.save('settings'); } catch { } };
    const len = d.close - d.open, oT = `${String(Math.floor(d.open / 60)).padStart(2, '0')}:${String(d.open % 60).padStart(2, '0')}`, cT = `${String(Math.floor(d.close / 60)).padStart(2, '0')}:${String(d.close % 60).padStart(2, '0')}`;
    const tzN = d.tz === 'Europe/Berlin' ? 'Frankfurt' : 'New York';
    const draw = () => {
      if (!B.isConnected) return;
      const last = d.R.length ? ymd(d.R[d.R.length - 1].d) : Date.now(), since = st.per ? last - st.per * 30.44 * 864e5 : 0;
      const of = (OPENS.find(o => o[0] === st.op) || OPENS[0])[2];
      const R = d.R.filter(r => ymd(r.d) >= since && (!st.wd || r.wd === st.wd) && of(r));
      const S = NH.setupStats(R), g = S.gap, pd = S.pd, ib = S.ib;
      const tm = m => m == null ? '–' : m < 60 ? Math.round(m) + ' Min.' : num(m / 60, 1) + ' Std.';
      B.innerHTML = todayCard(d, T) + `<div class="card su-f"><div class="row su-row"><span class="note">Zeitraum</span><div class="seg">${PER.map(([k, n]) => `<button data-p="${k}" class="${k === st.per ? 'on' : ''}">${n}</button>`).join('')}</div>
        <span class="note">Wochentag</span><div class="seg">${[0, 1, 2, 3, 4, 5].map(k => `<button data-w="${k}" class="${k === st.wd ? 'on' : ''}">${k ? WD[k] : 'Alle'}</button>`).join('')}</div></div>
        <div class="row su-row"><span class="note">Eröffnung</span><div class="seg">${OPENS.map(([k, n]) => `<button data-o="${k}" class="${k === st.op ? 'on' : ''}">${n}</button>`).join('')}</div><span class="sp"></span><b class="su-n">${num(S.n, 0)} Handelstage</b></div></div>
      ${S.n < 20 ? `<div class="card empty"><b>Zu wenige Tage (${S.n})</b><span>Mit weniger als 20 Tagen ist die Statistik reiner Zufall – Filter lockern.</span></div>` : `
      <div class="su-grid">
        <div class="card su-c"><h3>Gap-Schließung <small>${num(g.n, 0)} Gap-Tage</small></h3><div class="su-ks">${big(g.f, 'schließen am selben Tag', 'Kurs erreicht den Vortagesschluss')}${big(g.t30, 'schon in 30 Min.')}</div>
          <div class="su-ls"><p><span>Gap hoch (${g.nu})</span>${bar(g.fu)}<b>${P(g.fu)}</b></p><p><span>Gap runter (${g.nd})</span>${bar(g.fd)}<b>${P(g.fd)}</b></p>${g.bucket.map(b => `<p><span>${b.b > 50 ? 'über ' + num(b.a, 2) : num(b.a, 2) + '–' + num(b.b, 2)} % (${b.n})</span>${bar(b.f, 'm')}<b>${P(b.f)}</b></p>`).join('')}</div>
          <p class="note">Typische Zeit bis zur Schließung: ${tm(g.t)} nach Eröffnung. Kleine Gaps schließen deutlich öfter als große.</p></div>
        <div class="card su-c"><h3>Vortageshoch & -tief <small>Kassa-Spanne des Vortags</small></h3><div class="su-ks">${big(pd.h, 'Vortageshoch erreicht', 'meist nach ' + tm(pd.th))}${big(pd.l, 'Vortagestief erreicht', 'meist nach ' + tm(pd.tl))}</div>
          <div class="su-ls"><p><span>beide erreicht (Outside Day)</span>${bar(pd.both)}<b>${P(pd.both)}</b></p><p><span>keins erreicht (Inside Day)</span>${bar(pd.none)}<b>${P(pd.none)}</b></p><p><span>Schluss über Vortageshoch</span>${bar(pd.cAbove, 'u')}<b>${P(pd.cAbove)}</b></p><p><span>Schluss unter Vortagestief</span>${bar(pd.cBelow, 'd')}<b>${P(pd.cBelow)}</b></p></div>
          <p class="note">Wird das Vortageshoch erreicht, schließt der Tag in ${P(pd.holdH)} der Fälle auch darüber (Ausbruch hält) – sonst war es ein Fehlausbruch. Beim Vortagestief: ${P(pd.holdL)}.</p></div>
        <div class="card su-c"><h3>Initial Balance <small>erste 60 Min. · ${num(ib.n, 0)} Tage</small></h3><div class="su-ks">${big(ib.u, 'Ausbruch nach oben', 'Ø Weite ' + (ib.extU != null ? num(ib.extU, 2) + '× IB' : '–'), 'u')}${big(ib.d, 'Ausbruch nach unten', 'Ø Weite ' + (ib.extD != null ? num(ib.extD, 2) + '× IB' : '–'), 'd')}</div>
          <div class="su-ls"><p><span>beide Seiten gebrochen</span>${bar(ib.b)}<b>${P(ib.b)}</b></p><p><span>gar kein Ausbruch</span>${bar(ib.none)}<b>${P(ib.none)}</b></p><p><span>Schluss außerhalb der IB</span>${bar(ib.out)}<b>${P(ib.out)}</b></p></div>
          <p class="note">Die IB macht im Median ${P(ib.share)} der Tagesspanne aus. Ein Ausbruch läuft typischerweise ${ib.extU != null ? num(ib.extU, 2) : '–'}× (oben) bzw. ${ib.extD != null ? num(ib.extD, 2) : '–'}× (unten) der IB-Spanne weiter – Median-Werte für Ziele.</p></div>
        <div class="card su-c"><h3>Overnight-Hoch & -Tief <small>${num(S.on.n, 0)} Tage</small></h3><div class="su-ks">${big(S.on.h, 'Overnight-Hoch erreicht')}${big(S.on.l, 'Overnight-Tief erreicht')}</div>
          <div class="su-ls"><p><span>beide erreicht</span>${bar(S.on.both)}<b>${P(S.on.both)}</b></p></div><p class="note">Overnight = Handel zwischen Kassa-Schluss und -Eröffnung (CFD-Kurse).</p></div>
        ${[['orb15', '15'], ['orb5', '5']].map(([k, m]) => { const o = S[k]; return `<div class="card su-c"><h3>Opening-Range-Breakout ${m} Min. <small>${num(o.n, 0)} Ausbrüche</small></h3>
          <div class="su-ks">${big(o.w1, 'erreichen 1R', 'Erwartung ' + er(o.e1), o.e1 >= 0 ? 'u' : 'd')}${big(o.w2, 'erreichen 2R', 'Erwartung ' + er(o.e2), o.e2 >= 0 ? 'u' : 'd')}</div>
          <div class="su-cv"><span>Summe R mit Ziel 1R</span>${curve(o.path1)}</div><div class="su-cv"><span>Summe R mit Ziel 2R</span>${curve(o.path2)}</div>
          <p class="note">Regel: Einstieg beim ersten ${m}-Min.-Schluss außerhalb der Spanne der ersten ${m} Minuten, Stop an der anderen Seite, Ziel 1R/2R, sonst raus zum Kassa-Schluss. ${P(o.long)} der Ausbrüche nach oben. Ohne Gebühren/Slippage; bei Stop und Ziel in derselben Minute zählt der Stop.</p></div>`; }).join('')}
        <div class="card su-c su-wide"><h3>Wann entstehen Tageshoch und -tief? <small>${oT}–${cT} ${tzN}, 30-Min.-Abschnitte</small></h3><div class="su-ks">${big(S.hl.first30, 'Hoch oder Tief in den ersten 30 Min.')}${big(S.hl.first60, 'Hoch oder Tief in der ersten Stunde')}${big(S.hl.highFirst, 'Hoch kommt vor dem Tief')}${big(S.hl.green, 'Tage mit Schluss über Eröffnung', '', S.hl.green >= 50 ? 'u' : 'd')}</div>
          ${hist(S.hl.th, S.hl.tl, len)}<div class="su-ax">${[...Array.from({ length: Math.floor(len / 60) + 1 }, (_, i) => i * 60).filter(m => len - m >= 45 || m === len), ...(len % 60 ? [len] : [])].map(m => { const t = d.open + m; return `<span style="left:${(m / len * 100).toFixed(2)}%">${String(Math.floor(t / 60) % 24).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}</span>`; }).join('')}</div><div class="ak-leg"><span><i style="background:var(--bull)"></i>Tageshoch</span><span><i style="background:var(--bear)"></i>Tagestief</span></div></div>
      </div>`}`;
      $$('[data-p]', B).forEach(b => b.onclick = () => { st.per = +b.dataset.p; save(); draw(); });
      $$('[data-w]', B).forEach(b => b.onclick = () => { st.wd = +b.dataset.w; save(); draw(); });
      $$('[data-o]', B).forEach(b => b.onclick = () => { st.op = b.dataset.o; save(); draw(); });
    };
    if (srcEl) srcEl.textContent = `Quelle: ${d.src} · ${num(d.R.length, 0)} Kassa-Tage (${oT}–${cT} ${tzN}) · berechnet ${J.dt(Date.parse(d.built))}. Kurse eines Index-CFDs, Tage mit verkürztem Handel ausgelassen. Vergangene Häufigkeiten sind keine Garantie für die Zukunft.`;
    draw();
  };
  // Für Jarvis: Kernzahlen (alle Tage seit 2020 und letzte 12 Monate)
  NH.setupsCtx = async (id = 'NAS100') => {
    const d = await load(id); const last = ymd(d.R[d.R.length - 1].d);
    const f = S => ({ tage: S.n, gapSchliesstProzent: Math.round(S.gap.f), vortageshochErreichtProzent: Math.round(S.pd.h), vortagestiefErreichtProzent: Math.round(S.pd.l), insideDayProzent: Math.round(S.pd.none), ibAusbruchObenProzent: Math.round(S.ib.u), ibAusbruchUntenProzent: Math.round(S.ib.d), orb15Treffer1RProzent: Math.round(S.orb15.w1), orb15Erwartung1R: +S.orb15.e1.toFixed(2), hochOderTiefInErsterStundeProzent: Math.round(S.hl.first60) });
    return { markt: id, kassaZeit: d.tz, seit2020: f(NH.setupStats(d.R)), letzte12Monate: f(NH.setupStats(d.R.filter(r => ymd(r.d) >= last - 365 * 864e5))) };
  };
}
