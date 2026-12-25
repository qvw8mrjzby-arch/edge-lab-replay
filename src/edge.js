/* Markt-Statistik (Dez 2026) — Edge aus echten 1-Minuten-Daten:
   Heute (Key-Levels, Tagesspanne vs. normal, aktive Zeit, nächster Termin mit historischer Reaktion),
   News-Reaktion (CPI/NFP/FOMC seit 2020), Tageszeiten (15-Min.-Profil, wann Hoch/Tief entstehen), Saison (Monate × Jahre, Wochentage).
   Daten: data/edge/<ID>.json (tools/build-edge.mjs), data/agg/<ID>-5m.json. Nur Live-Bereich – kein Einfluss aufs Replay (kein Lookahead). */
'use strict';
{
  const { $, $$, esc, num } = J;
  const NH = window.EdgeStats = {};
  const INST = [['NAS100', 'Nasdaq 100'], ['US500', 'S&P 500'], ['US30', 'Dow Jones'], ['GER40', 'DAX 40'], ['XAUUSD', 'Gold']];
  const SESS = { NAS100: 'America/New_York', US500: 'America/New_York', US30: 'America/New_York', XAUUSD: 'America/New_York', GER40: 'Europe/Berlin' };
  const RTH = { NAS100: [570, 960], US500: [570, 960], US30: [570, 960], XAUUSD: [500, 810], GER40: [540, 1050] }; // Minuten Ortszeit (Gold: COMEX 8:20–13:30 ET)
  const KN = { CPI: 'Verbraucherpreise (CPI)', NFP: 'Arbeitsmarktbericht (NFP)', FOMC: 'Fed-Zinsentscheid (FOMC)' };
  const cache = {};
  NH.get = async id => cache[id] || (cache[id] = J.getJSON(`edge/${id}.json`, 1).catch(e => { delete cache[id]; throw e; }));
  const med = a => { const s = a.filter(x => x != null && isFinite(x)).sort((x, y) => x - y); if (!s.length) return null; const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
  const avg = a => { const s = a.filter(x => x != null && isFinite(x)); return s.length ? s.reduce((x, y) => x + y, 0) / s.length : null; };
  const lp = (t, tz) => Core.localParts(t, tz);
  const bTime = t => new Date(t * 1000).toLocaleString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Berlin' });
  const hhmm = m => String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
  const dec = id => id === 'XAUUSD' ? 2 : id === 'US30' ? 0 : 2;
  const P = (id, v) => v == null ? '–' : num(v, dec(id));

  /* Statistik der Reaktionen: in Punkten oder % vom Kurs */
  NH.reaction = (d, kind, opt = {}) => {
    const since = opt.years ? Date.now() / 1000 - opt.years * 365.25 * 86400 : 0;
    const E = d.ev.filter(e => (!kind || e.k === kind) && e.t >= since);
    const u = (e, v) => v == null ? null : opt.pct ? v / e.p0 * 100 : v;
    const rows = d.hz.map((h, i) => {
      const v = E.map(e => u(e, e.mv[i])).filter(x => x != null);
      return { h, n: v.length, absAvg: avg(v.map(Math.abs)), absMed: med(v.map(Math.abs)), upPct: v.length ? v.filter(x => x > 0).length / v.length * 100 : null };
    });
    const i5 = d.hz.indexOf(5), i60 = d.hz.indexOf(60);
    const both = E.filter(e => e.mv[i5] && e.mv[i60]);
    const hold = both.length ? both.filter(e => Math.sign(e.mv[i5]) === Math.sign(e.mv[i60])).length / both.length * 100 : null;
    const mfe = avg(E.map(e => u(e, Math.max(e.up, -e.dn))));
    const spanAdr = avg(E.filter(e => e.adr).map(e => (e.up - e.dn) / e.adr * 100));
    return { E, rows, hold, mfe, spanAdr, n: E.length };
  };

  /* Key-Levels aus den 5-Minuten-Kerzen (Archiv, stündlich aktualisiert) */
  NH.levels = (id, c) => {
    const tz = SESS[id], sh = id === 'GER40' ? 0 : 18;
    const key = t => { const p = lp(t + (sh ? (24 - sh) * 3600 : 0), tz); return p.y * 10000 + p.m * 100 + p.d; };
    const days = []; for (const b of c) { const k = key(b[0]); let d = days[days.length - 1]; if (!d || d.k !== k) { d = { k, o: b[1], h: b[2], l: b[3], c: b[4], t0: b[0], t1: b[0], rh: -Infinity, rl: Infinity, oh: -Infinity, ol: Infinity, bars: 0 }; days.push(d); } d.h = Math.max(d.h, b[2]); d.l = Math.min(d.l, b[3]); d.c = b[4]; d.t1 = b[0]; d.bars++;
      const p = lp(b[0], tz), m = p.h * 60 + p.mi, [ra, rb] = RTH[id];
      if (m >= ra && m < rb) { d.rh = Math.max(d.rh, b[2]); d.rl = Math.min(d.rl, b[3]); d.rc = b[4]; }
      else if (!isFinite(d.rh)) { d.oh = Math.max(d.oh, b[2]); d.ol = Math.min(d.ol, b[3]); } }
    const D = days.filter(d => d.bars >= 6); if (D.length < 2) return null;
    const cur = D[D.length - 1], prev = D[D.length - 2];
    const wk = t => { const p = lp(t, tz); const dt = Date.UTC(p.y, p.m - 1, p.d); const wd = (new Date(dt).getUTCDay() + 6) % 7; return dt - wd * 864e5; };
    const w0 = wk(cur.t1), cw = D.filter(d => wk(d.t1) === w0), pw = D.filter(d => wk(d.t1) === w0 - 7 * 864e5);
    const L = [];
    const add = (name, v, k) => { if (v != null && isFinite(v)) L.push({ name, v, k }); };
    add('Vortag Hoch', prev.h, 'pd'); add('Vortag Tief', prev.l, 'pd'); add('Vortag Schluss', prev.c, 'pc');
    if (isFinite(prev.rh)) { add('Vortag RTH Hoch', prev.rh, 'rth'); add('Vortag RTH Tief', prev.rl, 'rth'); }
    if (isFinite(cur.oh)) { add('Overnight Hoch', cur.oh, 'on'); add('Overnight Tief', cur.ol, 'on'); }
    add('Session Hoch', cur.h, 'cd'); add('Session Tief', cur.l, 'cd'); add('Session Eröffnung', cur.o, 'co');
    if (pw.length) { add('Vorwoche Hoch', Math.max(...pw.map(d => d.h)), 'pw'); add('Vorwoche Tief', Math.min(...pw.map(d => d.l)), 'pw'); }
    if (cw.length > 1) { add('Wochen-Hoch', Math.max(...cw.map(d => d.h)), 'cw'); add('Wochen-Tief', Math.min(...cw.map(d => d.l)), 'cw'); }
    return { cur, prev, last: cur.c, lastT: cur.t1 + 300, levels: L.sort((a, b) => b.v - a.v), range: cur.h - cur.l };
  };

  /* ---------- kleine SVG-Diagramme ---------- */
  const svgBars = (vals, opt) => {
    const W = 960, H = opt.h || 180, pad = 26, n = vals.length, mx = Math.max(...vals.map(v => v ?? 0)) || 1, bw = (W - pad * 2) / n;
    let s = `<svg viewBox="0 0 ${W} ${H + 22}" class="es-svg" preserveAspectRatio="none">`;
    (opt.bands || []).forEach(b => { s += `<rect x="${pad + b.a * bw}" y="0" width="${(b.b - b.a) * bw}" height="${H}" fill="${b.c}" opacity=".08"/><text x="${pad + b.a * bw + 4}" y="12" class="es-tx" fill="${b.c}">${esc(b.n)}</text>`; });
    vals.forEach((v, i) => { if (v == null) return; const h = v / mx * (H - 22); s += `<rect x="${pad + i * bw + bw * .12}" y="${H - h}" width="${bw * .76}" height="${h}" rx="${Math.min(3, bw * .3)}" class="${opt.hi === i ? 'es-hi' : 'es-b'}"><title>${esc(opt.tip(i, v))}</title></rect>`; });
    (opt.ticks || []).forEach(([i, l]) => { s += `<text x="${pad + i * bw}" y="${H + 16}" class="es-tx" text-anchor="middle">${l}</text>`; });
    if (opt.hi != null) s += `<line x1="${pad + (opt.hi + .5) * bw}" x2="${pad + (opt.hi + .5) * bw}" y1="0" y2="${H}" class="es-now"/>`;
    return s + '</svg>';
  };

  /* ======================= Bereich ======================= */
  J.V.edge = el => { const { $, $$ } = J.im(el);
    const S = { id: J.S.settings.edgeId || 'NAS100', tab: J.S.settings.edgeTab || 'heute', kind: 'CPI', pct: true, years: 0 };
    const offs = [];
    el.innerHTML = `<div class="page-hd"><div><h1>Markt-Statistik</h1><p class="mut">Dein Edge aus echten 1-Minuten-Daten seit 2020 – Levels, News-Reaktionen, Tageszeiten, Saison</p></div></div>
      <div class="card es-bar"><div class="seg" id="esI">${INST.map(([k, n]) => `<button data-i="${k}" class="${k === S.id ? 'on' : ''}">${n}</button>`).join('')}</div><span class="sp"></span>
      <div class="seg" id="esT">${[['heute', 'Heute'], ['setups', 'Setups'], ['news', 'News-Reaktion'], ['zeit', 'Tageszeiten'], ['saison', 'Saison'], ['korr', 'Korrelation'], ['cot', 'Positionierung']].map(([k, n]) => `<button data-t="${k}" class="${k === S.tab ? 'on' : ''}">${n}</button>`).join('')}</div></div>
      <div id="esB" style="margin-top:16px"></div><p class="note" id="esSrc" style="margin-top:12px"></p>`;
    const save = () => { J.S.settings.edgeId = S.id; J.S.settings.edgeTab = S.tab; try { J.store.save('settings'); } catch { } };
    $$('#esI button', el).forEach(b => b.onclick = () => { S.id = b.dataset.i; $$('#esI button', el).forEach(x => x.classList.toggle('on', x === b)); save(); render(); });
    $$('#esT button', el).forEach(b => b.onclick = () => { S.tab = b.dataset.t; $$('#esT button', el).forEach(x => x.classList.toggle('on', x === b)); save(); render(); });
    let tick = null; offs.push(() => clearInterval(tick));

    const render = async () => {
      clearInterval(tick); const B = $('#esB', el); B.innerHTML = '<div class="card"><p class="note"><span class="spin"></span> Lade Statistik …</p></div>';
      if (S.tab === 'cot') { $('#esSrc', el).textContent = ''; return cotTab(B); }
      if (S.tab === 'setups') return NH.setupsTab ? NH.setupsTab(B, S.id, $('#esSrc', el)) : null;
      if (S.tab === 'korr') { $('#esSrc', el).textContent = 'Quelle: Tageskerzen aus deinen Marktdaten (Yahoo Finance, stündlich) und dem Archiv. Korrelation der täglichen Renditen (Pearson).'; return korr(B); }
      let d; try { d = await NH.get(S.id); } catch (e) { B.innerHTML = `<div class="card empty"><b>Statistik noch nicht da</b><span>Sie entsteht mit der GitHub-Aktion „Kursdaten-Archiv aktualisieren“ (stündlich).</span></div>`; return; }
      $('#esSrc', el).textContent = `Quelle: ${d.src} · ${num(d.days, 0)} Handelstage · berechnet ${J.dt(Date.parse(d.built))}. Vergangene Statistik ist keine Garantie für die Zukunft.`;
      if (S.tab === 'heute') await heute(B, d); else if (S.tab === 'news') news(B, d); else if (S.tab === 'zeit') zeit(B, d); else saison(B, d);
    };

    /* ---------- Heute ---------- */
    const heute = async (B, d) => {
      let agg = null; try { agg = await J.getJSON(`agg/${S.id}-5m.json`); } catch { }
      const lv = agg ? NH.levels(S.id, agg.c) : null;
      const now = Date.now() / 1000, slot = Math.floor(((now + Core.tzOffset(now, 'Europe/Berlin') * 60) % 86400) / 900);
      const todAvg = avg(d.tod.map(x => x?.[0]));
      const nx = Econ.next(now);
      const rx = nx ? NH.reaction(d, nx.list[0].kind, { pct: false, years: 2 }) : null;
      B.innerHTML = `<div class="grid g2 es-g">
        <div class="card"><h3>Key-Levels <span class="sp"></span><small>${lv ? 'Stand ' + bTime(lv.lastT) : ''}</small></h3><div id="esLad"></div></div>
        <div class="grid" style="align-content:start">
          <div class="card"><h3>Tagesspanne <span class="sp"></span><small>vs. letzte 250 Tage</small></h3><div id="esRng"></div></div>
          <div class="card"><h3>Gerade jetzt <span class="sp"></span><small>${hhmm(slot * 15)}–${hhmm(slot * 15 + 15)} Uhr</small></h3><div id="esNow"></div></div>
          <div class="card"><h3>Nächster US-Termin <span class="sp"></span><small id="esCd"></small></h3><div id="esNx"></div></div>
        </div></div>`;
      // Leiter
      if (!lv) $('#esLad', el).innerHTML = '<p class="note">Keine 5-Minuten-Daten.</p>';
      else {
        // gleichmäßige Abstände (sauber lesbar); die echten Abstände stehen als Zahl daneben
        const H = (lv.levels.length + 1) * 25 + 12; const order = [...lv.levels, { v: lv.last }].map(x => x.v).sort((a, b) => b - a);
        const y = v => 14 + order.indexOf(v) * 25;
        const adr = d.rng.adr14;
        const items = [...lv.levels, { name: 'Letzter Kurs', v: lv.last, k: 'now' }].sort((a, b) => b.v - a.v).map(x => ({ ...x, y: y(x.v) }));
        items.forEach((x, i) => { x.y = 14 + i * 25; });
        const H2 = H;
        $('#esLad', el).innerHTML = `<div class="es-lad" style="height:${H2}px"><div class="es-axis"></div>${items.map(x => { const dist = x.v - lv.last; if (x.k === 'now') return `<div class="es-lv now" style="top:${x.y}px"><span class="es-ln"></span><b>Letzter Kurs</b><span class="es-pr">${P(S.id, x.v)}</span><span class="es-di">${bTime(lv.lastT)}</span></div>`; return `<div class="es-lv ${x.k} ${x.v > lv.last ? 'ab' : 'be'}" style="top:${x.y}px"><span class="es-ln"></span><b>${esc(x.name)}</b><span class="es-pr">${P(S.id, x.v)}</span><span class="es-di ${dist > 0 ? 'up' : 'dn'}">${dist > 0 ? '+' : ''}${P(S.id, dist)}${adr ? ` · ${num(Math.abs(dist) / adr * 100, 0)} % ADR` : ''}</span></div>`; }).join('')}</div>
          ${Date.now() / 1000 - lv.lastT > 4 * 3600 ? `<p class="note">⏱ Letzte Kerze ${bTime(lv.lastT)} – das Archiv (Dukascopy) wird stündlich nachgeladen; Levels ab dann aktuell.</p>` : ''}
          <p class="note">Vortag = letzter vollständiger Session-Tag (${S.id === 'GER40' ? 'Mitternacht bis Mitternacht' : '18:00–17:00 New York'}), RTH = ${hhmm(RTH[S.id][0])}–${hhmm(RTH[S.id][1])} ${S.id === 'GER40' ? 'Berlin' : 'New York'}, Overnight = Session-Start bis RTH. Abstand in % der durchschnittlichen Tagesspanne (ADR 14).</p>`;
      }
      // Spanne
      const r = d.rng, cur = lv?.range;
      const pos = cur != null ? Math.min(100, cur / r.p90 * 100) : null;
      const rank = cur != null ? (cur < r.p25 ? 'ruhig – unter dem 25. Perzentil' : cur < r.p50 ? 'unterdurchschnittlich' : cur < r.p75 ? 'normal bis lebhaft' : cur < r.p90 ? 'groß – über dem 75. Perzentil' : 'extrem – über dem 90. Perzentil') : '';
      $('#esRng', el).innerHTML = `<div class="es-kpis"><div><b>${P(S.id, cur)}</b><span>heute bisher</span></div><div><b>${P(S.id, r.adr14)}</b><span>ADR 14 Tage</span></div><div><b>${P(S.id, r.p50)}</b><span>Median 250 T.</span></div></div>
        <div class="es-rg"><i class="q" style="left:${r.p25 / r.p90 * 100}%"></i><i class="q" style="left:${r.p50 / r.p90 * 100}%"></i><i class="q" style="left:${r.p75 / r.p90 * 100}%"></i>${pos != null ? `<b style="width:${pos}%"></b>` : ''}</div>
        <div class="es-rgl"><span>0</span><span>P25 ${P(S.id, r.p25)}</span><span>P50</span><span>P75 ${P(S.id, r.p75)}</span><span>P90 ${P(S.id, r.p90)}</span></div>
        <div id="esExp"></div>
        ${cur != null ? `<p class="es-say">Heute schon <b>${num(cur / r.adr14 * 100, 0)} %</b> der üblichen Spanne (ADR 14) gelaufen – ${rank}. ${cur > r.adr14 ? 'Ausgedehnte Tage laufen oft aus – Ziele eher konservativ.' : 'Es ist statistisch noch Raum für Bewegung.'}</p>` : ''}`;
      // Erwartete Tagesbewegung: implizit aus dem VIX (nur S&P 500, dafür ist der VIX berechnet) + realisierte Volatilität 20 Tage
      (async () => {
        try {
          const a1 = await J.getJSON(`agg/${S.id}-1d.json`, 1); const c = a1.c.slice(-21); const rets = c.slice(1).map((b, i) => Math.log(b[4] / c[i][4]));
          const m = avg(rets), sd = Math.sqrt(avg(rets.map(r => (r - m) ** 2))), px = lv?.last || c[c.length - 1][4];
          let h = `<div class="es-exp"><span>Realisierte Vola 20 T.</span><b>±${P(S.id, px * sd)}</b><small>${num(sd * Math.sqrt(252) * 100, 1)} % p. a. · 1 Std.-Abw. Schluss zu Schluss</small></div>`;
          if (S.id === 'US500') { const v = (await J.load('^VIX', '1T')).candles; const vix = v[v.length - 1].c; h += `<div class="es-exp"><span>Implizit aus VIX ${num(vix, 2)}</span><b>±${P(S.id, px * vix / 100 / Math.sqrt(252))}</b><small>erwartete Tagesbewegung (≈ 68 %), vom Optionsmarkt eingepreist</small></div>`; }
          const e = $('#esExp', el); if (e) e.innerHTML = h;
        } catch { }
      })();
      // Jetzt
      const t = d.tod[slot];
      const nextSlots = Array.from({ length: 8 }, (_, i) => (slot + i) % 96);
      const lvl = t && todAvg ? t[0] / todAvg : null;
      $('#esNow', el).innerHTML = t ? `<p class="es-say">${lvl > 1.4 ? '<b class="dn">Sehr aktive Zeit</b>' : lvl > 1.05 ? '<b class="warn">Aktive Zeit</b>' : lvl < .7 ? '<b class="mut">Ruhige Zeit</b>' : '<b>Normale Zeit</b>'} – in diesem 15-Min.-Fenster bewegt sich ${S.id} im Schnitt <b>${P(S.id, t[0])}</b> (Hoch–Tief), ${num(lvl * 100, 0)} % vom Tagesdurchschnitt.</p>
        <div class="es-mini">${nextSlots.map(s => { const x = d.tod[s]; const h = x ? Math.min(100, x[0] / Math.max(...d.tod.map(q => q?.[0] || 0)) * 100) : 0; return `<div title="${hhmm(s * 15)}: Ø ${x ? P(S.id, x[0]) : '–'}"><i style="height:${h}%" class="${s === slot ? 'on' : ''}"></i><small>${hhmm(s * 15)}</small></div>`; }).join('')}</div>` : '<p class="note">In diesem Zeitfenster wird kaum gehandelt (Markt meist geschlossen).</p>';
      // Nächster Termin
      if (!nx) $('#esNx', el).innerHTML = '<p class="note">Kein Termin hinterlegt.</p>';
      else {
        const k = nx.list[0].kind, rows = rx.rows;
        const cd = () => { const s = nx.t - Date.now() / 1000; $('#esCd', el) && ($('#esCd', el).textContent = s > 0 ? (s > 86400 ? `in ${Math.floor(s / 86400)} T. ${Math.floor(s % 86400 / 3600)} Std.` : `in ${Math.floor(s / 3600)} Std. ${Math.floor(s % 3600 / 60)} Min.`) : 'läuft'); };
        cd(); tick = setInterval(cd, 30000);
        $('#esNx', el).innerHTML = `<p class="es-say"><b>${nx.list.map(e => esc(KN[e.kind])).join(' + ')}</b> · ${bTime(nx.t)} Uhr</p>
          <table class="dm-tbl"><thead><tr><th>Nach</th><th class="r">Ø Ausschlag</th><th class="r">Median</th><th class="r">aufwärts</th></tr></thead><tbody>${rows.filter(x => [1, 5, 15, 60].includes(x.h)).map(x => `<tr><td>${x.h} Min.</td><td class="r">±${P(S.id, x.absAvg)}</td><td class="r">±${P(S.id, x.absMed)}</td><td class="r">${x.upPct != null ? num(x.upPct, 0) + ' %' : '–'}</td></tr>`).join('')}</tbody></table>
          <p class="note">${S.id}, letzte 2 Jahre, ${rx.n} ${k}-Termine. Ø größter Ausschlag in der ersten Stunde: <b>${P(S.id, rx.mfe)}</b> Punkte. Richtung nach 5 Min. hielt bis 60 Min. in <b>${rx.hold != null ? num(rx.hold, 0) : '–'} %</b> der Fälle.</p>
          <button class="btn sm" id="esGoN">Alle ${k}-Reaktionen ansehen</button>`;
        $('#esGoN', el).onclick = () => { S.kind = k; S.tab = 'news'; $$('#esT button', el).forEach(x => x.classList.toggle('on', x.dataset.t === 'news')); save(); render(); };
      }
    };

    /* ---------- News-Reaktion ---------- */
    const news = (B, d) => {
      const R = NH.reaction(d, S.kind, { pct: S.pct, years: S.years });
      const f = v => v == null ? '–' : S.pct ? num(v, 2) + ' %' : P(S.id, v);
      B.innerHTML = `<div class="card es-bar"><div class="seg" id="esK">${Object.keys(KN).map(k => `<button data-k="${k}" class="${k === S.kind ? 'on' : ''}">${k}</button>`).join('')}</div>
        <div class="seg" id="esY">${[[0, 'Seit 2020'], [3, '3 Jahre'], [1, '12 Monate']].map(([k, n]) => `<button data-y="${k}" class="${k === S.years ? 'on' : ''}">${n}</button>`).join('')}</div>
        <div class="seg" id="esU"><button data-u="1" class="${S.pct ? 'on' : ''}">%</button><button data-u="0" class="${!S.pct ? 'on' : ''}">Punkte</button></div></div>
        <div class="grid g2 es-g" style="margin-top:16px"><div class="card"><h3>Kursverlauf nach dem Termin <span class="sp"></span><small>${R.n} × ${esc(KN[S.kind])}</small></h3><div id="esFan"></div><p class="note">Jede Linie = ein Termin (grün = nach 60 Min. höher), dick = Median. Start = Schlusskurs der Minute vor der Veröffentlichung.</p></div>
        <div class="card"><h3>Kennzahlen</h3><div class="es-kpis">
          <div><b>${f(R.rows.find(x => x.h === 15)?.absMed)}</b><span>Median-Ausschlag 15 Min.</span></div>
          <div><b>${f(R.mfe)}</b><span>Ø größte Bewegung 1. Stunde</span></div>
          <div><b>${R.hold != null ? num(R.hold, 0) + ' %' : '–'}</b><span>Richtung 5 → 60 Min. hält</span></div></div>
          <table class="dm-tbl" style="margin-top:12px"><thead><tr><th>Nach</th><th class="r">Ø |Bewegung|</th><th class="r">Median</th><th class="r">aufwärts</th><th class="r">n</th></tr></thead><tbody>${R.rows.map(x => `<tr><td>${x.h} Min.</td><td class="r">${f(x.absAvg)}</td><td class="r">${f(x.absMed)}</td><td class="r">${x.upPct != null ? num(x.upPct, 0) + ' %' : '–'}</td><td class="r">${x.n}</td></tr>`).join('')}</tbody></table>
          ${R.spanAdr != null ? `<p class="note">Die erste Stunde nach dem Termin hatte im Schnitt eine Spanne von <b>${num(R.spanAdr, 0)} %</b> der normalen Tagesspanne (ADR 14).</p>` : ''}</div></div>
        <div class="card" style="margin-top:16px"><h3>Die letzten Termine</h3><div class="scroll"><table class="dm-tbl"><thead><tr><th>Datum</th>${d.hz.map(h => `<th class="r">${h} Min.</th>`).join('')}<th class="r">Max ↑</th><th class="r">Max ↓</th></tr></thead><tbody>${R.E.slice().reverse().slice(0, 40).map(e => { const u = v => v == null ? null : S.pct ? v / e.p0 * 100 : v; return `<tr><td>${bTime(e.t)}</td>${e.mv.map(v => `<td class="r ${J.cls(v)}">${v == null ? '–' : f(u(v))}</td>`).join('')}<td class="r up">${f(u(e.up))}</td><td class="r dn">${f(u(e.dn))}</td></tr>`; }).join('')}</tbody></table></div></div>`;
      $$('#esK button', el).forEach(b => b.onclick = () => { S.kind = b.dataset.k; news(B, d); });
      $$('#esY button', el).forEach(b => b.onclick = () => { S.years = +b.dataset.y; news(B, d); });
      $$('#esU button', el).forEach(b => b.onclick = () => { S.pct = b.dataset.u === '1'; news(B, d); });
      // Fächer-Diagramm
      const X = [0, ...d.hz], W = 640, H = 300, pl = 54, pr = 14, pt = 12, pb = 26;
      const paths = R.E.map(e => [0, ...e.mv.map(v => v == null ? null : S.pct ? v / e.p0 * 100 : v)]);
      const vals = paths.flat().filter(v => v != null); if (!vals.length) { $('#esFan', el).innerHTML = '<p class="note">Keine Daten im Zeitraum.</p>'; return; }
      const lim = Math.max(Math.abs(Math.min(...vals)), Math.abs(Math.max(...vals))) * 1.05 || 1;
      const xs = i => pl + Math.sqrt(X[i] / 120) * (W - pl - pr), ys = v => pt + (lim - v) / (2 * lim) * (H - pt - pb);
      const medP = X.map((_, i) => med(paths.map(p => p[i])));
      const q = (p, w, cls) => `<polyline points="${p.map((v, i) => v == null ? '' : xs(i) + ',' + ys(v)).filter(Boolean).join(' ')}" class="${cls}" stroke-width="${w}"/>`;
      $('#esFan', el).innerHTML = `<svg viewBox="0 0 ${W} ${H}" class="es-svg">${[-1, -.5, 0, .5, 1].map(k => `<line x1="${pl}" x2="${W - pr}" y1="${ys(k * lim)}" y2="${ys(k * lim)}" class="es-gl${k === 0 ? ' z' : ''}"/><text x="${pl - 6}" y="${ys(k * lim) + 4}" text-anchor="end" class="es-tx">${S.pct ? num(k * lim, 2) + '%' : num(k * lim, 0)}</text>`).join('')}
        ${X.map((x, i) => `<text x="${xs(i)}" y="${H - 6}" text-anchor="middle" class="es-tx">${x}'</text>`).join('')}
        ${paths.map(p => q(p, 1, (p[5] ?? p[4] ?? 0) >= 0 ? 'es-fu' : 'es-fd')).join('')}${q(medP, 3, 'es-fm')}</svg>`;
    };

    /* ---------- Tageszeiten ---------- */
    const zeit = (B, d) => {
      const now = Date.now() / 1000, slot = Math.floor(((now + Core.tzOffset(now, 'Europe/Berlin') * 60) % 86400) / 900);
      const top = d.tod.map((x, i) => [i, x?.[0] || 0]).sort((a, b) => b[1] - a[1]).slice(0, 5);
      const bands = [{ a: 0, b: 36, n: 'Asien', c: '#8b6cff' }, { a: 36, b: 62, n: 'London', c: '#0a84ff' }, { a: 62, b: 88, n: 'New York', c: '#1f9d74' }];
      const hl = d.hl, mxH = Math.max(...hl.hi, ...hl.lo) || 1;
      B.innerHTML = `<div class="card"><h3>Wie stark sich ${S.id} bewegt – nach Uhrzeit <span class="sp"></span><small>Ø Hoch–Tief je 15 Min. · Berliner Zeit · letzte 250 Tage</small></h3>
        ${svgBars(d.tod.map(x => x?.[0] ?? null), { h: 200, hi: slot, bands, ticks: Array.from({ length: 13 }, (_, i) => [i * 8, hhmm(i * 120)]), tip: (i, v) => `${hhmm(i * 15)}–${hhmm(i * 15 + 15)}: Ø ${P(S.id, v)}` })}
        <div class="row" style="margin-top:8px">${top.map(([i, v]) => `<span class="chip">${hhmm(i * 15)} Uhr · Ø ${P(S.id, v)}</span>`).join('')}</div>
        <p class="note">Die aktivsten Fenster zeigen, wann Setups am meisten Raum haben – und wann Stops am ehesten abgeholt werden. Die senkrechte Linie ist jetzt.</p></div>
        <div class="grid g2 es-g" style="margin-top:16px"><div class="card"><h3>Wann entsteht das Tageshoch / -tief? <span class="sp"></span><small>Stunde (Berlin), ${hl.n} Tage</small></h3>
          <div class="es-hl">${hl.hi.map((h, i) => `<div title="${String(i).padStart(2, '0')}:00 – Hoch ${h}×, Tief ${hl.lo[i]}×"><i class="u" style="height:${h / mxH * 100}%"></i><i class="d" style="height:${hl.lo[i] / mxH * 100}%"></i><small>${i % 3 ? '' : String(i).padStart(2, '0')}</small></div>`).join('')}</div>
          <div class="row note"><span><i class="es-key u"></i> Tageshoch</span><span><i class="es-key d"></i> Tagestief</span></div>
          <p class="note">${(() => { const tot = hl.n; const s = (a, b) => hl.hi.slice(a, b).reduce((x, y) => x + y, 0) + hl.lo.slice(a, b).reduce((x, y) => x + y, 0); const ny = S.id === 'GER40' ? s(9, 11) : s(15, 17); return S.id === 'GER40' ? `${num(ny / (2 * tot) * 100, 0)} % aller Tageshochs/-tiefs entstehen zwischen 9 und 11 Uhr.` : `${num(ny / (2 * tot) * 100, 0)} % aller Tageshochs/-tiefs entstehen zwischen 15 und 17 Uhr (US-Eröffnung).`; })()}</p></div>
          <div class="card"><h3>Wochentage <span class="sp"></span><small>alle Jahre</small></h3><table class="dm-tbl"><thead><tr><th>Tag</th><th class="r">Ø Spanne</th><th class="r">Ø Rendite</th><th class="r">grün</th><th class="r">Tage</th></tr></thead><tbody>${[1, 2, 3, 4, 5].map(i => { const w = d.wd[i]; return w ? `<tr><td>${['So', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Sa'][i]}</td><td class="r">${P(S.id, w[1])}</td><td class="r ${J.cls(w[2])}">${num(w[2], 2)} %</td><td class="r">${num(w[3], 0)} %</td><td class="r">${w[0]}</td></tr>` : ''; }).join('')}</tbody></table><p class="note">Session-Tage (${S.id === 'GER40' ? 'Kalendertag' : '18:00–17:00 New York'}), Rendite = Eröffnung → Schluss.</p></div></div>`;
    };

    /* ---------- Saison ---------- */
    const saison = (B, d) => {
      const years = Object.keys(d.mon).sort(), M = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];
      const curY = String(new Date().getFullYear()), curM = new Date().getMonth();
      const col = Array.from({ length: 12 }, (_, m) => years.filter(y => !(y === curY && m === curM)).map(y => d.mon[y][m]?.[0]).filter(v => v != null));
      const mx = Math.max(...years.flatMap(y => d.mon[y].map(v => Math.abs(v?.[0] || 0)))) || 1;
      const cell = v => v == null ? '<td class="es-hm"></td>' : `<td class="es-hm" style="--a:${Math.min(1, Math.abs(v) / mx * 1.6)};--c:${v >= 0 ? 'var(--up)' : 'var(--dn)'}">${num(v, 1)}</td>`;
      B.innerHTML = `<div class="card"><h3>Monatsrenditen ${S.id} <span class="sp"></span><small>Eröffnung erster bis Schluss letzter Handelstag, in %</small></h3><div class="scroll"><table class="es-hmt"><thead><tr><th></th>${M.map((m, i) => `<th class="${i === curM ? 'cur' : ''}">${m}</th>`).join('')}<th>Jahr</th></tr></thead><tbody>
        ${years.map(y => { const yr = d.mon[y].reduce((a, v) => v ? a * (1 + v[0] / 100) : a, 1); return `<tr><th>${y}${y === curY ? '*' : ''}</th>${d.mon[y].map(v => cell(v?.[0])).join('')}<td class="es-yr ${J.cls(yr - 1)}">${num((yr - 1) * 100, 1)}</td></tr>`; }).join('')}
        <tr class="es-sum"><th>Ø</th>${col.map(a => cell(avg(a))).join('')}<td></td></tr>
        <tr class="es-sum"><th>grün</th>${col.map(a => `<td>${a.length ? num(a.filter(v => v > 0).length / a.length * 100, 0) + ' %' : ''}</td>`).join('')}<td></td></tr></tbody></table></div>
        <p class="note">* laufendes Jahr, laufender Monat ist noch nicht abgeschlossen und fließt nicht in Ø/grün ein. ${years.length} Jahre sind eine kleine Stichprobe – Saisonalität ist ein Hintergrund-Faktor, kein Signal.</p></div>
        <div class="card" style="margin-top:16px"><h3>Diesen Monat (${M[curM]}) in der Vergangenheit</h3><div class="es-kpis"><div><b class="${J.cls(avg(col[curM]))}">${col[curM].length ? num(avg(col[curM]), 2) + ' %' : '–'}</b><span>Ø Rendite</span></div><div><b>${col[curM].length ? num(col[curM].filter(v => v > 0).length / col[curM].length * 100, 0) + ' %' : '–'}</b><span>Jahre im Plus</span></div><div><b>${col[curM].length ? num(Math.min(...col[curM]), 1) + ' / ' + num(Math.max(...col[curM]), 1) + ' %' : '–'}</b><span>schlechtester / bester</span></div></div></div>`;
    };

    /* ---------- Korrelation (Intermarket) ---------- */
    const KS = [['^NDX', 'Nasdaq 100'], ['^GSPC', 'S&P 500'], ['^GDAXI', 'DAX'], ['^RUT', 'Russell 2000'], ['GC=F', 'Gold'], ['CL=F', 'Öl'], ['DX-Y.NYB', 'Dollar'], ['EURUSD=X', 'EUR/USD'], ['^TNX', 'US 10J-Rendite'], ['^VIX', 'VIX'], ['BTC-USD', 'Bitcoin']];
    const korr = async B => {
      B.innerHTML = '<div class="card"><p class="note"><span class="spin"></span> Lade Kurse …</p></div>';
      const D = await J.loadDaily(KS.map(k => k[0]));
      const win = S.kwin || 60;
      // Tagesrenditen nach Datum ausrichten (Zinsen/VIX: Veränderung statt Rendite)
      const ser = {}; for (const [s] of KS) { const c = D[s]?.candles; if (!c) continue; const m = new Map(); for (let i = 1; i < c.length; i++) { const k = new Date(c[i].t).toISOString().slice(0, 10); m.set(k, s === '^TNX' ? c[i].c - c[i - 1].c : Math.log(c[i].c / c[i - 1].c)); } ser[s] = m; }
      const ok = KS.filter(([s]) => ser[s]);
      const corr = (a, b, n) => { const A = ser[a], Bm = ser[b]; const keys = [...A.keys()].filter(k => Bm.has(k)).sort().slice(-n); if (keys.length < n * .6) return null; const x = keys.map(k => A.get(k)), y = keys.map(k => Bm.get(k)); const mx = avg(x), my = avg(y); let sxy = 0, sx = 0, sy = 0; for (let i = 0; i < x.length; i++) { sxy += (x[i] - mx) * (y[i] - my); sx += (x[i] - mx) ** 2; sy += (y[i] - my) ** 2; } return sx && sy ? sxy / Math.sqrt(sx * sy) : null; };
      const M = ok.map(([a]) => ok.map(([b]) => a === b ? 1 : corr(a, b, win)));
      const M2 = ok.map(([a]) => ok.map(([b]) => a === b ? 1 : corr(a, b, 250)));
      const cell = (v, v2) => v == null ? '<td class="es-hm"></td>' : `<td class="es-hm" style="--a:${Math.abs(v)};--c:${v >= 0 ? 'var(--up)' : 'var(--dn)'}" title="${win} Tage: ${num(v, 2)} · 1 Jahr: ${v2 == null ? '–' : num(v2, 2)}">${num(v, 2)}</td>`;
      // auffällige Verschiebungen: Fenster vs. 1 Jahr
      const shifts = []; ok.forEach(([a, na], i) => ok.forEach(([b, nb], j) => { if (j <= i) return; const v = M[i][j], w = M2[i][j]; if (v != null && w != null && Math.abs(v - w) >= .35) shifts.push({ na, nb, v, w }); }));
      shifts.sort((x, y) => Math.abs(y.v - y.w) - Math.abs(x.v - x.w));
      B.innerHTML = `<div class="card"><h3>Wie die Märkte zusammenhängen <span class="sp"></span><div class="seg" id="esKw">${[[20, '20 Tage'], [60, '60 Tage'], [250, '1 Jahr']].map(([k, n]) => `<button data-w="${k}" class="${k === win ? 'on' : ''}">${n}</button>`).join('')}</div></h3>
        <div class="scroll"><table class="es-hmt es-kt"><thead><tr><th></th>${ok.map(([, n]) => `<th><span>${esc(n)}</span></th>`).join('')}</tr></thead><tbody>${ok.map(([, n], i) => `<tr><th>${esc(n)}</th>${M[i].map((v, j) => i === j ? '<td class="es-hm es-diag">1</td>' : cell(v, M2[i][j])).join('')}</tr>`).join('')}</tbody></table></div>
        <p class="note">+1 = bewegen sich gleich, −1 = entgegengesetzt, 0 = kein Zusammenhang. Beim VIX und der 10J-Rendite zählt die Veränderung. Wechselt ein Zusammenhang stark, ändert sich oft das Marktregime (z. B. Aktien und Anleihen-Renditen).</p></div>
        <div class="card" style="margin-top:16px"><h3>Auffällige Verschiebungen <span class="sp"></span><small>${win} Tage vs. 1 Jahr</small></h3>${shifts.length ? shifts.slice(0, 6).map(x => `<div class="es-shift"><b>${esc(x.na)} ↔ ${esc(x.nb)}</b><span>1 Jahr <b class="${J.cls(x.w)}">${num(x.w, 2)}</b> → jetzt <b class="${J.cls(x.v)}">${num(x.v, 2)}</b></span></div>`).join('') : '<p class="note">Keine großen Änderungen – die Zusammenhänge sind stabil.</p>'}</div>`;
      $$('#esKw button', B).forEach(b => b.onclick = () => { S.kwin = +b.dataset.w; korr(B); });
    };

    /* ---------- Positionierung (COT) ---------- */
    const cotTab = async B => {
      let c; try { c = await NH.cot(); } catch { B.innerHTML = '<div class="card empty"><b>COT-Daten fehlen</b><span>Sie entstehen mit der GitHub-Aktion „COT-Daten (CFTC) aktualisieren“ (freitags).</span></div>'; return; }
      const rel = { NAS100: 'NQ', US500: 'ES', US30: 'YM', XAUUSD: 'GC', GER40: '6E' }[S.id];
      S.cot = S.cot && c.markets.some(m => m.id === S.cot) ? S.cot : rel;
      const A = c.markets.map(m => NH.cotStats(m, c));
      const k = n => (n > 0 ? '+' : '') + num(n, 0);
      B.innerHTML = `<div class="es-cotg">${A.map(a => `<button class="card es-cot ${a.id === S.cot ? 'on' : ''}" data-c="${a.id}"><div class="es-cot-h"><b>${esc(a.name)}</b><small>${J.date(a.date)}</small></div>
          <div class="es-cot-n"><span>${esc(a.main.name)}</span><b class="${J.cls(a.main.net)}">${k(a.main.net)}</b><small class="${J.cls(a.main.chg)}">${k(a.main.chg)} zur Vorwoche</small></div>
          <div class="es-ci"><i style="left:${a.main.idx}%"></i></div><div class="es-cil"><span>3-J.-Tief</span><span class="${a.main.idx >= 90 || a.main.idx <= 10 ? 'warn' : ''}">COT-Index ${num(a.main.idx, 0)}${a.main.idx >= 90 ? ' · extrem long' : a.main.idx <= 10 ? ' · extrem short' : ''}</span><span>3-J.-Hoch</span></div>
          <div class="es-cot-s">${esc(a.second.name)}: <b class="${J.cls(a.second.net)}">${k(a.second.net)}</b> · Index ${num(a.second.idx, 0)}</div></button>`).join('')}</div>
        <div class="card" style="margin-top:16px"><h3 id="esCotT"></h3><div id="esCotC"></div><div class="row note" id="esCotL"></div>
        <p class="note">Netto = Long − Short in Kontrakten (Futures). Stand jeweils Dienstag, von der CFTC am Freitag veröffentlicht. <b>COT-Index</b> = wo die Netto-Position im Bereich der letzten 3 Jahre liegt (0 = tiefster, 100 = höchster Wert). Extreme zeigen überfüllte Positionierung – eher Hintergrund für Umkehr-Risiko als Timing-Signal. Hedgefonds &amp; CTAs folgen meist dem Trend, Asset Manager halten langfristig, Banken/Dealer sind oft die Gegenseite.</p></div>
        <p class="note">Quelle: ${esc(c.source)} · geladen ${J.dt(Date.parse(c.updated))}</p>`;
      $$('.es-cot', B).forEach(b => b.onclick = () => { S.cot = b.dataset.c; cotTab(B); });
      const m = c.markets.find(x => x.id === S.cot) || c.markets[0]; const G = c.groups[m.kind];
      $('#esCotT', B).innerHTML = `${esc(m.name)} – Netto-Positionen der Gruppen <span class="sp"></span><small>${m.rows.length} Wochen</small>`;
      const COLS = ['#f2c14e', '#0a84ff', '#8b6cff', '#9aa3b5'];
      const W = 960, H = 300, pl = 70, pr = 60, pt = 10, pb = 24, R = m.rows, n = R.length;
      const nets = G.map(g => R.map(r => r.g[g.id][0] - r.g[g.id][1]));
      const all = nets.flat(), lo = Math.min(0, ...all), hi = Math.max(0, ...all), sp = hi - lo || 1;
      const X = i => pl + i / Math.max(1, n - 1) * (W - pl - pr), Y = v => pt + (hi - v) / sp * (H - pt - pb);
      const PX = { NQ: 'NQ=F', ES: 'ES=F', YM: 'YM=F', GC: 'GC=F', CL: 'CL=F', '6E': 'EURUSD=X', ZN: '^TNX', VX: '^VIX' }[m.id];
      let price = '';
      try { const ds = PX && await J.load(PX, '1T'); if (ds) { const pts = R.map((r, i) => { const t = Date.parse(r.d + 'T21:00:00Z'); let best = null; for (const b of ds.candles) { if (b.t <= t) best = b; else break; } return best ? [i, best.c] : null; }).filter(Boolean); if (pts.length > 10) { const pv = pts.map(p => p[1]), a = Math.min(...pv), b = Math.max(...pv), YP = v => pt + (b - v) / (b - a || 1) * (H - pt - pb); price = `<polyline points="${pts.map(([i, v]) => X(i) + ',' + YP(v)).join(' ')}" class="es-px"/><text x="${W - pr + 6}" y="${YP(b) + 4}" class="es-tx">${J.price(b)}</text><text x="${W - pr + 6}" y="${YP(a) + 4}" class="es-tx">${J.price(a)}</text>`; } } } catch { }
      const yr = []; R.forEach((r, i) => { if (i && r.d.slice(0, 4) !== R[i - 1].d.slice(0, 4)) yr.push(i); });
      $('#esCotC', B).innerHTML = `<svg viewBox="0 0 ${W} ${H}" class="es-svg">${[hi, (hi + lo) / 2, lo].map(v => `<text x="${pl - 8}" y="${Y(v) + 4}" text-anchor="end" class="es-tx">${num(v / 1000, 0)}k</text><line x1="${pl}" x2="${W - pr}" y1="${Y(v)}" y2="${Y(v)}" class="es-gl"/>`).join('')}<line x1="${pl}" x2="${W - pr}" y1="${Y(0)}" y2="${Y(0)}" class="es-gl z"/>
        ${yr.map(i => `<line x1="${X(i)}" x2="${X(i)}" y1="${pt}" y2="${H - pb}" class="es-gl"/><text x="${X(i) + 4}" y="${H - 6}" class="es-tx">${R[i].d.slice(0, 4)}</text>`).join('')}
        ${price}${nets.map((v, gi) => `<polyline points="${v.map((x, i) => X(i) + ',' + Y(x)).join(' ')}" stroke="${COLS[gi]}" stroke-width="${gi ? 1.6 : 2.6}"/>`).join('')}</svg>`;
      $('#esCotL', B).innerHTML = G.map((g, i) => `<span><i class="es-key" style="background:${COLS[i]}"></i>${esc(g.name)}</span>`).join('') + (price ? `<span><i class="es-key" style="background:var(--mut)"></i>Kurs ${esc(PX)} (rechte Achse)</span>` : '');
    };

    render();
    return () => offs.forEach(f => { try { f(); } catch { } });
  };

  /* ---------- COT-Hilfen (auch für News Intelligence) ---------- */
  let cotP = null;
  NH.cot = () => cotP || (cotP = J.getJSON('cot.json', 1).catch(e => { cotP = null; throw e; }));
  NH.cotStats = (m, c) => {
    const G = c.groups[m.kind], R = m.rows.slice(-156), last = R[R.length - 1], prev = R[R.length - 2];
    const st = g => { const net = R.map(r => r.g[g.id][0] - r.g[g.id][1]); const v = net[net.length - 1], lo = Math.min(...net), hi = Math.max(...net); return { id: g.id, name: g.name, net: v, chg: prev ? v - (prev.g[g.id][0] - prev.g[g.id][1]) : 0, idx: hi > lo ? (v - lo) / (hi - lo) * 100 : 50, oiPct: last.oi ? v / last.oi * 100 : null }; };
    return { id: m.id, name: m.name, rel: m.rel, date: last.d, main: st(G[0]), second: st(G[1]) };
  };

  /* Für das Replay: Reaktion bei den letzten 12 Terminen dieser Art VOR dem Zeitpunkt t (synchron, lädt im Hintergrund nach) */
  const SYNC = {}, HB = {};
  NH.histBefore = (id, kind, t) => {
    if (!SYNC[id]) { SYNC[id] = 'lade'; NH.get(id).then(d => { SYNC[id] = d; }).catch(() => { SYNC[id] = null; }); return null; }
    const d = SYNC[id]; if (!d || d === 'lade') return null;
    const key = id + kind + Math.floor(t / 86400); if (key in HB) return HB[key];
    const i15 = d.hz.indexOf(15), E = d.ev.filter(e => e.k === kind && e.t < t - 3 * 3600).slice(-12);
    if (E.length < 4) return (HB[key] = null);
    const m15 = med(E.map(e => e.mv[i15] == null ? null : Math.abs(e.mv[i15]))), mx = med(E.map(e => Math.max(e.up, -e.dn)));
    return (HB[key] = `zuletzt (${E.length}×): ±${num(m15, 0)} Pkt in 15 Min., max. ±${num(mx, 0)} in 1 Std.`);
  };

  /* Für Jarvis: kompakte Zusammenfassung (echte Zahlen) */
  NH.ctx = async (id = 'NAS100') => {
    const d = await NH.get(id); const out = { markt: id, quelle: d.src, tagesspanne: d.rng, wochentage: d.wd.map((w, i) => w && { tag: ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'][i], tage: w[0], spanne: w[1], rendite_pct: w[2], gruen_pct: w[3] }).filter(Boolean), reaktion_2j: {} };
    for (const k of ['CPI', 'NFP', 'FOMC']) { const r = NH.reaction(d, k, { years: 2 }); out.reaktion_2j[k] = { termine: r.n, median_15min_punkte: r.rows.find(x => x.h === 15)?.absMed, avg_max_1h_punkte: r.mfe, richtung_haelt_pct: r.hold }; }
    const top = d.tod.map((x, i) => [i, x?.[0] || 0]).sort((a, b) => b[1] - a[1]).slice(0, 5); out.aktivste_15min_berlin = top.map(([i, v]) => ({ uhr: hhmm(i * 15), avg_spanne: v }));
    try { const a = await J.getJSON(`agg/${id}-5m.json`); const lv = NH.levels(id, a.c); if (lv) out.levels = { stand: new Date(lv.lastT * 1000).toISOString(), letzter: lv.last, liste: lv.levels.map(x => ({ name: x.name, preis: x.v })) }; } catch { }
    return out;
  };

  /* Für News Intelligence: historische Reaktion auf einen Kalender-Termin (Forex-Factory-Titel → Art) */
  NH.kindOf = title => /CPI/i.test(title) ? 'CPI' : /Non-Farm|NFP/i.test(title) ? 'NFP' : /Federal Funds Rate|FOMC Statement/i.test(title) ? 'FOMC' : null;
}
