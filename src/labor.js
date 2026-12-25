/* Strategie-Labor (Dez 2026) – Seite #labor: Regeln einstellen, sofort über alle Archivjahre testen (1-Minuten-Kerzen seit 2020).
   Rechnet im Web Worker (depot.js, labor-core.js). Ergebnis: Urteil in Klartext, Kurve mit Gegenprobe-Zeitraum, Zufalls-Test,
   Jahre, Uhrzeiten, Varianten-Raster, alle Trades – jeder Trade lässt sich im Replay ansehen. */
'use strict';
{
  const { $, $$, esc, num } = J;
  const MK = [['NAS100', 'Nasdaq 100', 1, 'ny'], ['US500', 'S&P 500', 0.4, 'ny'], ['US30', 'Dow Jones', 3, 'ny'], ['GER40', 'DAX 40', 1.5, 'xetra'], ['XAUUSD', 'Gold', 0.3, 'ny']];
  const SES = { NAS100: ['ny', 'ldn'], US500: ['ny', 'ldn'], US30: ['ny', 'ldn'], GER40: ['xetra', 'ny'], XAUUSD: ['ny', 'ldn'] };
  const SN = { ny: 'New York', ldn: 'London', xetra: 'Xetra' };
  const hm = (m, s) => { const a = LabCore.SESS[s].open + m; return String(Math.floor(a / 60) % 24).padStart(2, '0') + ':' + String(a % 60).padStart(2, '0'); };
  const r2 = (v, d = 2) => (v > 0 ? '+' : v < 0 ? '−' : '') + num(Math.abs(v), d);
  const SIG = [
    ['orb', 'Opening-Range-Ausbruch'], ['swp', 'Liquidity Sweep mit Rückkehr'], ['ifvg', 'IFVG (Lücke wird gedreht)'], ['fvg', 'FVG-Rücklauf'], ['brk', 'Vortag/Overnight brechen'],
    ['vwx', 'VWAP-Rückeroberung'], ['vwf', 'Zurück ins VWAP-Band'], ['ema', 'EMA-Kreuzung'], ['gap', 'Eröffnungslücke'], ['time', 'Feste Uhrzeit']
  ];
  const TPL = [
    ['ORB 15 Minuten', 'Erster Schluss außerhalb der ersten 15 Minuten', { sig: 'orb', tf: 1, orN: 15, stop: 'mid', rr: 2, to: 150 }],
    ['Initial Balance', 'Ausbruch aus der ersten Stunde', { sig: 'orb', tf: 1, orN: 60, stop: 'mid', rr: 2, to: 210 }],
    ['Sweep + IFVG', 'prayn-Stil: Liquidität holen, dann Lücke drehen', { sig: 'ifvg', tf: 5, sweep: 60, disc: true, tgt: 'liq', to: 120, swingN: 6 }],
    ['Liquidity Sweep', 'Nur Docht über Vortag/Overnight, Schluss zurück', { sig: 'swp', tf: 5, wickOnly: true, rr: 2, to: 150 }],
    ['FVG mit Trend', 'Rücklauf in die Lücke, nur in Trendrichtung', { sig: 'fvg', tf: 5, trend: 'with', vwap: 'with', rr: 2, to: 150 }],
    ['Gap schließen', 'Gegen die Eröffnungslücke zum Vortagesschluss', { sig: 'gap', gapDir: 'fade', tgt: 'pc', exit: 150 }],
    ['VWAP zurückerobern', 'Schluss auf der anderen Seite des VWAP', { sig: 'vwx', tf: 5, rr: 2, maxT: 2, from: 15 }],
    ['VWAP-Band', 'Übertreibung läuft zum VWAP zurück', { sig: 'vwf', tf: 5, sigma: 2, tgt: 'vwap', maxT: 2 }],
    ['Vortag brechen', 'Schluss über Vortageshoch oder unter -tief', { sig: 'brk', tf: 5, lvl: 'pd', rr: 2 }],
    ['Erste 30 Minuten', 'Mit der Richtung der ersten halben Stunde', { sig: 'time', tf: 5, from: 29, timeDir: 'with', rr: 2 }],
    ['EMA 9/21', 'Kreuzung auf 5 Minuten', { sig: 'ema', tf: 5, rr: 2 }]
  ];
  /* Welche Zahlen gehören zu welchem Auslöser? [Schlüssel, Name, min, max, Schritt, Einheit] */
  const NUMS = {
    orN: ['Spanne', 5, 90, 5, 'Min.'], sigma: ['Bandbreite', 1, 3.5, 0.25, 'σ'], emaF: ['Schnelle EMA', 3, 50, 1, ''], emaS: ['Langsame EMA', 10, 200, 1, ''], fvgMin: ['Lücke mindestens', 0.5, 12, 0.5, '% ADR'], fvgAge: ['Lücke gilt', 3, 60, 1, 'Kerzen'],
    gapMin: ['Lücke ab', 0, 1.5, 0.05, '%'], gapMax: ['Lücke bis', 0.2, 4, 0.1, '%'], rr: ['Ziel', 0.5, 6, 0.25, 'R'], be: ['Stop auf Einstand ab', 0, 3, 0.25, 'R'], stopAtr: ['Stop', 0.5, 6, 0.25, '× ATR'], stopAdr: ['Stop', 3, 60, 1, '% ADR'], swingN: ['Swing aus', 2, 20, 1, 'Kerzen'],
    from: ['Signale ab', 0, 360, 5, 'Min.'], to: ['Signale bis', 10, 380, 10, 'Min.'], exit: ['Spätestens raus', 30, 385, 5, 'Min.'], maxT: ['Trades pro Tag', 1, 5, 1, ''], sweep: ['Sweep davor in', 0, 180, 10, 'Min.'], adrMax: ['Tagesspanne höchstens', 0, 150, 5, '% ADR'], retr: ['Limit bei Rücklauf', 10, 90, 5, '%'], ttl: ['Limit gilt', 5, 120, 5, 'Min.'], cost: ['Kosten je Trade', 0, 10, 0.1, 'Punkte']
  };
  const SWEEPABLE = { orb: ['orN', 'rr'], swp: ['rr', 'to'], ifvg: ['fvgMin', 'swingN'], fvg: ['fvgMin', 'rr'], brk: ['rr', 'to'], vwx: ['rr', 'from'], vwf: ['sigma', 'to'], ema: ['emaF', 'emaS'], gap: ['gapMin', 'gapMax'], time: ['from', 'rr'] };
  const newsDays = () => Econ.events().map((e) => Math.round(Date.UTC(e.y, e.m - 1, e.d) / 864e5));
  const WHY = ['', 'Stop', 'Ziel', 'Einstand', 'Zeit'];

  /* Regeln als Klartext – für „Als Strategie speichern“ und die Zusammenfassung */
  const describe = (c, sess, id) => {
    const R = [], lv = { pd: 'Vortageshoch/-tief', on: 'Overnight-Hoch/-Tief', both: 'Vortags- oder Overnight-Hoch/-Tief' }[c.lvl], tf = c.tf + '-Minuten-Kerze';
    R.push({ orb: `Spanne der ersten ${c.orN} Minuten ab ${hm(0, sess)} (${SN[sess]}) markieren. Einstieg nach dem ersten ${c.tf}-Min.-Schluss außerhalb, in Ausbruchsrichtung`,
      swp: `${lv} wird nur mit dem Docht genommen, die ${tf} schließt wieder zurück${c.wickOnly ? '' : ' (Rückkehr binnen 6 Kerzen erlaubt)'}. Einstieg in die Gegenrichtung`,
      ifvg: `Eine FVG (mindestens ${num(c.fvgMin, 1)} % ADR) wird von einer ${tf} komplett durchbrochen. Einstieg in Richtung des Durchbruchs`,
      fvg: `Rücklauf in eine FVG (mindestens ${num(c.fvgMin, 1)} % ADR), die ${tf} schließt wieder heraus. Einstieg in Richtung der FVG`,
      brk: `${tf} schließt über/unter ${lv}. Einstieg in Ausbruchsrichtung`, vwx: `${tf} schließt auf der anderen Seite des Session-VWAP. Einstieg in diese Richtung`,
      vwf: `Kurs war außerhalb von ${num(c.sigma, 2)}σ und schließt wieder im VWAP-Band. Einstieg Richtung VWAP`, ema: `EMA ${c.emaF} kreuzt EMA ${c.emaS} auf ${c.tf} Minuten. Einstieg in Kreuzungsrichtung`,
      gap: `Eröffnungslücke zwischen ${num(c.gapMin, 2)} % und ${num(c.gapMax, 1)} %. Einstieg ${c.gapDir === 'fade' ? 'gegen' : 'mit'} der Lücke zur Minute nach der Eröffnung`,
      time: `Um ${hm(c.from, sess)} Uhr Einstieg ${{ with: 'in Richtung der Bewegung seit der Eröffnung', against: 'gegen die Bewegung seit der Eröffnung', long: 'Long', short: 'Short' }[c.timeDir]}` }[c.sig]);
    if (c.entry === 'limit' && c.sig !== 'gap') R.push(`Einstieg per Limit bei ${c.retr} % Rücklauf Richtung Stop, gültig ${c.ttl} Minuten`);
    R.push('Stop: ' + ({ struct: { orb: 'andere Seite der Spanne', swp: 'hinter dem Sweep-Docht', gap: 'eine Lückengröße entfernt' }[c.sig] || 'hinter dem letzten Swing', mid: 'Mitte der Spanne', swing: `hinter dem Extrem der letzten ${c.swingN} Kerzen`, atr: `${num(c.stopAtr, 2)} × ATR(14)`, adr: `${num(c.stopAdr, 0)} % der Tagesspanne (ADR 14)` }[c.stop]));
    R.push('Ziel: ' + ({ r: `${num(c.rr, 2)}R`, vwap: 'Session-VWAP', liq: `nächste Liquidität (Vortag, Overnight, Tageshoch/-tief), sonst ${num(c.rr, 2)}R`, pc: 'Vortagesschluss', none: 'keins, nur Zeit-Ausstieg' }[c.tgt]));
    if (c.be > 0) R.push(`Ab +${num(c.be, 2)}R Stop auf Einstand`);
    if (c.sig !== 'gap') R.push(`Signale von ${hm(c.from, sess)} bis ${hm(c.to, sess)}, höchstens ${c.maxT} Trade${c.maxT > 1 ? 's' : ''} pro Tag`);
    R.push(`Spätestens ${hm(c.exit, sess)} raus (${SN[sess]}-Zeit)`);
    if (c.dir !== 'both') R.push(c.dir === 'long' ? 'Nur Long' : 'Nur Short');
    if (c.vwap !== 'off') R.push(c.vwap === 'with' ? 'Long nur über, Short nur unter dem VWAP' : 'Long nur unter, Short nur über dem VWAP');
    if (c.trend !== 'off') R.push(c.trend === 'with' ? 'Nur mit dem Tagestrend (Vortagesschluss zur 20-Tage-Linie)' : 'Nur gegen den Tagestrend');
    if (c.sweep > 0) R.push(`Vorher Sweep der Gegenseite in den letzten ${c.sweep} Minuten`);
    if (c.disc) R.push('Long nur in der unteren, Short nur in der oberen Hälfte der Tagesspanne');
    if (c.news !== 'all') R.push(c.news === 'no' ? 'Nicht an CPI-, NFP- und FOMC-Tagen' : 'Nur an CPI-, NFP- und FOMC-Tagen');
    if (c.adrMax > 0) R.push(`Tagesspanne bisher höchstens ${c.adrMax} % ADR`);
    if (c.wd.some((x) => !x)) R.push('Nur ' + ['Mo', 'Di', 'Mi', 'Do', 'Fr'].filter((_, i) => c.wd[i]).join(', '));
    void id; return R;
  };
  const verdict = (R) => {
    const a = R.all, o = R.oos;
    if (a.n < 100) return ['mut', 'Zu wenig Trades', `Nur ${a.n} Trades. Unter 100 sagt das Ergebnis fast nichts aus – Filter lockern oder mehr Jahre nehmen.`];
    if (a.avg <= 0) return ['dn', 'Kein Vorteil', `Nach Kosten verliert diese Regel im Schnitt ${num(Math.abs(a.avg), 3)}R pro Trade.`];
    if (a.t < 0.5) return ['mut', 'Praktisch null', `Im Schnitt ${r2(a.avg, 3)}R pro Trade. Das ist kein messbarer Vorteil, schon etwas schlechtere Ausführung frisst ihn auf.`];
    if (R.is.avg > 0 && o.n >= 20 && o.avg <= 0) return ['dn', 'Bricht in der Gegenprobe weg', `Bis ${+R.split.slice(0, 4) - 1} im Plus, danach im Minus. Das ist typisch für Regeln, die nur zur Vergangenheit passen.`];
    if (a.lo > 0 && o.avg > 0 && (!R.rnd || R.rnd.better >= 95)) return ['up', 'Hält stand', 'Plus in beiden Zeiträumen, statistisch vom Zufall unterscheidbar. Jetzt im Replay selbst üben, bevor du ihr vertraust.'];
    return ['wn', 'Leichter Vorteil, nicht bewiesen', `Im Plus, aber die Spanne von ${r2(a.lo)}R bis ${r2(a.hi)}R pro Trade enthält auch die Null. Das kann noch Glück sein.`];
  };

  /* ---------- Kurve auf Canvas ---------- */
  function curve(host, R) {
    host.innerHTML = '<canvas></canvas><div class="lb-tip" hidden></div>';
    const cv = $('canvas', host), tip = $('.lb-tip', host), g = cv.getContext('2d'), tr = R.trades; let hov = null, raf = 0, prog = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 0, t0 = 0;
    const eq = [0]; for (const t of tr) eq.push(eq[eq.length - 1] + t.r); const n = tr.length;
    const cs = getComputedStyle(host), col = (k) => cs.getPropertyValue(k).trim();
    const lo0 = Math.min(0, ...eq, R.rnd ? R.rnd.p5 : 0), hi0 = Math.max(1, ...eq, R.rnd ? R.rnd.p95 : 0), pad = (hi0 - lo0) * 0.08, lo = lo0 - pad, hi = hi0 + pad;
    const T0 = n ? tr[0].t : 0, T1 = n ? tr[n - 1].t : 1, spT = Date.parse(R.split + 'T00:00:00Z') / 1000;
    const draw = () => {
      const W = host.clientWidth, H = host.clientHeight, dpr = Math.min(2, devicePixelRatio || 1); if (!W) return;
      if (cv.width !== Math.round(W * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
      const L = 6, Rr = 50, B = 22, w = W - L - Rr, h = H - B, X = (t) => L + (t - T0) / (T1 - T0 || 1) * w, Y = (v) => (hi - v) / (hi - lo) * h;
      const ink = col('--ink') || '#111', mut = col('--mut') || '#888', acc = col('--acc') || '#0071e3', line = col('--line') || '#ddd';
      g.font = '11px Inter, system-ui, sans-serif'; g.textBaseline = 'middle';
      const st = Core.niceStep((hi - lo) / Math.max(3, h / 52)); g.lineWidth = 1;
      for (let v = Math.ceil(lo / st) * st; v <= hi; v += st) { const y = Math.round(Y(v)) + 0.5; g.strokeStyle = line; g.globalAlpha = Math.abs(v) < st / 9 ? 1 : 0.5; g.beginPath(); g.moveTo(L, y); g.lineTo(L + w, y); g.stroke(); g.globalAlpha = 1; g.fillStyle = mut; g.fillText(num(v, st < 1 ? 1 : 0) + 'R', L + w + 8, y); }
      if (spT > T0 && spT < T1) { const x = X(spT); g.fillStyle = acc; g.globalAlpha = 0.055; g.fillRect(x, 0, L + w - x, h); g.globalAlpha = 1; g.strokeStyle = acc; g.setLineDash([3, 4]); g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); g.setLineDash([]); g.fillStyle = acc; if (w > 420) g.fillText('Gegenprobe', x + 7, 11); }
      const y0 = new Date(T0 * 1000).getUTCFullYear(), y1 = new Date(T1 * 1000).getUTCFullYear(); g.fillStyle = mut; g.textAlign = 'center';
      for (let y = y0 + 1; y <= y1; y++) { const x = X(Date.UTC(y, 0, 1) / 1000); if (x > 24 && x < L + w - 10) g.fillText(String(y), x, h + 13); } g.textAlign = 'left';
      if (!n) return;
      const m = Math.max(1, Math.floor(n * prog)); g.beginPath(); g.moveTo(X(T0), Y(0)); for (let i = 0; i < m; i++) g.lineTo(X(tr[i].t), Y(eq[i + 1]));
      const up = eq[n] >= 0, c = col(up ? '--bull' : '--bear') || '#1fa37a'; g.strokeStyle = c; g.lineWidth = 2; g.lineJoin = 'round'; g.stroke();
      g.lineTo(X(tr[m - 1].t), Y(0)); g.closePath(); const gr = g.createLinearGradient(0, Y(up ? hi0 : 0), 0, Y(up ? 0 : lo0)); gr.addColorStop(up ? 0 : 1, alpha(c, 0.22)); gr.addColorStop(up ? 1 : 0, alpha(c, 0)); g.fillStyle = gr; g.fill();
      if (R.rnd && prog === 1) { const x = L + w + 2; g.strokeStyle = mut; g.lineWidth = 3; g.globalAlpha = 0.45; g.beginPath(); g.moveTo(x, Y(R.rnd.p5)); g.lineTo(x, Y(R.rnd.p95)); g.stroke(); g.globalAlpha = 1; }
      const e = hov != null ? hov : m - 1, ex = X(tr[e].t), ey = Y(eq[e + 1]); if (hov != null) { g.strokeStyle = mut; g.globalAlpha = 0.5; g.lineWidth = 1; g.beginPath(); g.moveTo(ex, 0); g.lineTo(ex, h); g.stroke(); g.globalAlpha = 1; }
      g.fillStyle = c; g.beginPath(); g.arc(ex, ey, 4, 0, 7); g.fill(); g.strokeStyle = col('--card') || '#fff'; g.lineWidth = 2; g.stroke(); void ink;
      cv._X = X;
    };
    const loop = (t) => { if (!t0) t0 = t; prog = Math.min(1, (t - t0) / 420); draw(); if (prog < 1) raf = requestAnimationFrame(loop); };
    if (prog < 1) raf = requestAnimationFrame(loop); else draw();
    cv.onpointermove = (ev) => { if (!n || !cv._X) return; const x = ev.clientX - cv.getBoundingClientRect().left; let a = 0, b = n - 1; while (a < b) { const m = (a + b) >> 1; if (cv._X(tr[m].t) < x) a = m + 1; else b = m; } hov = a; const t = tr[a]; tip.hidden = false; tip.innerHTML = `<b>${r2(eq[a + 1], 1)}R</b><span>${J.date(t.d)} · ${t.dir > 0 ? 'Long' : 'Short'} ${r2(t.r)}R</span>`; const w = tip.offsetWidth; tip.style.left = Math.max(4, Math.min(host.clientWidth - w - 4, x - w / 2)) + 'px'; draw(); };
    cv.onpointerleave = () => { hov = null; tip.hidden = true; draw(); };
    const ro = new ResizeObserver(draw); ro.observe(host); return () => { ro.disconnect(); cancelAnimationFrame(raf); };
  }

  /* Trade im Replay öffnen: Tag laden, 15 Minuten vor dem Signal starten. Einstieg/Stop/Ziel erscheinen erst, wenn der Replay dort ankommt. */
  const openTrade = async (id, t, name) => {
    if (App.replay.active) { if (!(await App.confirm('Laufendes Replay beenden?', 'Für diesen Trade wird das aktuelle Replay beendet.', 'Beenden'))) return; App.forceStopReplay(); }
    J.toast('Tag wird geladen …');
    try {
      await Archive.loadIndex(); const inst = Archive.inst(id), a = t.t - 5 * 86400, b = t.t + 2 * 86400, bars = await Archive.range(id, a, b);
      App.loadDataset(Archive.dataset(inst, bars, a, b)); App.applyCostProfile();
      const i = Core.lowerBound(App.base.map((x) => x.t), t.st || t.t);
      App.startReplayAt(Math.max(1, i - 15), { blind: false }); App.labTrade = { ...t, sym: App.symbol, name };
      location.hash = '#charts'; App.setStatus(`${name}: Der Einstieg erscheint gleich im Chart. Leertaste oder ▶ startet.`);
      App.toast('Noch 15 Minuten bis zum Signal. Einstieg, Stop und Ziel erscheinen, sobald der Replay dort ist.', 'good');
    } catch (e) { J.toast(e.message, 'bad'); }
  };

  J.V.labor = (el) => { const { $, $$ } = J.im(el);
    const st = J.S.labor, save = J.debounce(() => J.store.save('labor'), 600);
    st.market = st.market || 'NAS100'; st.sess = st.sess || 'ny'; st.split = st.split || '2024-01-01'; st.saved = st.saved || []; st.tab = st.tab || 'jahre';
    if (!st.cfg) { st.cfg = { ...LabCore.DEF, ...TPL[0][2], cost: 1 }; st.name = TPL[0][0]; } else st.cfg = { ...LabCore.DEF, ...st.cfg };
    let R = null, alive = true, off = null, seq = 0, grid = null, gridBusy = false, shown = 40, gAxis = null; const c = () => st.cfg;
    el.innerHTML = `<div class="page-hd lb-hd"><div><h1>Strategie-Labor</h1><p class="mut">Regeln einstellen, sofort über alle Tage seit 2020 testen</p></div><span class="lb-data" id="lbData"></span></div>
      <div class="lb-top"><div class="seg" id="lbMk">${MK.map((m) => `<button data-m="${m[0]}">${m[1]}</button>`).join('')}</div><div class="seg" id="lbSe"></div></div>
      <div class="lb-tpl" id="lbTpl">${TPL.map((t, i) => `<button data-i="${i}"><b>${t[0]}</b><small>${t[1]}</small></button>`).join('')}</div>
      <div class="lb-main"><div class="card lb-rules" id="lbRules"></div><div class="lb-res" id="lbRes"><div class="card lb-load"><div class="lb-spin"></div><b id="lbLt">Kurse werden geladen</b><div class="lb-bar"><i id="lbLb"></i></div><small>Beim ersten Mal rund 10 MB, danach liegen sie auf deinem Gerät.</small></div></div></div>
      <div class="card lb-savedbox" id="lbSaved"></div>`;
    const sel = (k, name, opts) => `<label class="lb-f"><span>${name}</span><select data-k="${k}">${opts.map(([v, l]) => `<option value="${v}" ${String(c()[k]) === String(v) ? 'selected' : ''}>${l}</option>`).join('')}</select></label>`;
    const rg = (k) => { const [name, a, b, s, u] = NUMS[k], v = c()[k], clock = k === 'from' || k === 'to' || k === 'exit'; return `<label class="lb-f lb-r"><span>${name}<output data-o="${k}">${lab(k, v)}</output></span><input type="range" data-k="${k}" min="${a}" max="${b}" step="${s}" value="${v}" aria-label="${name}">${clock ? '' : ''}</label>`; void u; };
    const lab = (k, v) => k === 'from' || k === 'to' || k === 'exit' ? hm(+v, st.sess) : (k === 'be' || k === 'sweep' || k === 'adrMax') && +v === 0 ? 'aus' : num(+v, NUMS[k][3] < 0.1 ? 2 : NUMS[k][3] < 1 ? (String(v).split('.')[1] || '').length : 0) + (NUMS[k][4] ? ' ' + NUMS[k][4] : '');
    const grp = (id, name, html) => `<details class="lb-g" data-g="${id}" ${(st.open || { sig: 1, risk: 1 })[id] ? 'open' : ''}><summary>${name}</summary><div>${html}</div></details>`;
    const rules = () => {
      const s = c().sig, x = { orb: rg('orN'), swp: sel('lvl', 'Level', [['both', 'Vortag und Overnight'], ['pd', 'Nur Vortag'], ['on', 'Nur Overnight']]) + sel('wickOnly', 'Sweep', [['true', 'Nur Docht'], ['false', 'Rückkehr erlaubt']]), brk: sel('lvl', 'Level', [['both', 'Vortag und Overnight'], ['pd', 'Nur Vortag'], ['on', 'Nur Overnight']]), ifvg: rg('fvgMin') + rg('fvgAge') + rg('swingN'), fvg: rg('fvgMin') + rg('fvgAge'), vwx: '', vwf: rg('sigma'), ema: rg('emaF') + rg('emaS'), gap: rg('gapMin') + rg('gapMax') + sel('gapDir', 'Richtung', [['fade', 'Gegen die Lücke'], ['go', 'Mit der Lücke']]), time: sel('timeDir', 'Richtung', [['with', 'Mit der Bewegung'], ['against', 'Gegen die Bewegung'], ['long', 'Immer Long'], ['short', 'Immer Short']]) }[s];
      const stops = [['struct', s === 'orb' ? 'Andere Seite der Spanne' : s === 'gap' ? 'Eine Lückengröße' : s === 'swp' ? 'Hinter dem Docht' : 'Hinter dem Swing']].concat(s === 'orb' ? [['mid', 'Mitte der Spanne']] : [], s === 'gap' ? [] : [['swing', 'Letzte Kerzen']], [['atr', '× ATR'], ['adr', '% der Tagesspanne']]);
      if (!stops.some((q) => q[0] === c().stop)) c().stop = 'struct';
      $('#lbRules').innerHTML = `<div class="lb-rh"><b>${esc(st.name || 'Eigene Regel')}</b><button class="btn sm ghost" id="lbReset">Zurücksetzen</button></div>` +
        grp('sig', 'Auslöser', sel('sig', 'Signal', SIG) + (s === 'gap' ? '' : sel('tf', 'Timeframe', [1, 2, 3, 5, 10, 15, 30].map((v) => [v, v + ' Min.']))) + x + sel('dir', 'Richtung', [['both', 'Long und Short'], ['long', 'Nur Long'], ['short', 'Nur Short']])) +
        (s === 'gap' ? '' : grp('ent', 'Einstieg', sel('entry', 'Order', [['market', 'Market, nächste Minute'], ['limit', 'Limit im Rücklauf']]) + (c().entry === 'limit' ? rg('retr') + rg('ttl') : '') + rg('maxT'))) +
        grp('risk', 'Stop und Ziel', sel('stop', 'Stop', stops) + (c().stop === 'atr' ? rg('stopAtr') : c().stop === 'adr' ? rg('stopAdr') : c().stop === 'swing' && s !== 'ifvg' ? rg('swingN') : '') + sel('tgt', 'Ziel', [['r', 'Vielfaches vom Risiko'], ['liq', 'Nächste Liquidität'], ['vwap', 'VWAP'], ['pc', 'Vortagesschluss'], ['none', 'Keins, nur Zeit']]) + (c().tgt === 'r' || c().tgt === 'liq' ? rg('rr') : '') + rg('be')) +
        grp('time', 'Zeiten', (s === 'gap' ? '' : rg('from') + (s === 'time' ? '' : rg('to'))) + rg('exit') + `<div class="lb-f"><span>Wochentage</span><div class="lb-wd">${['Mo', 'Di', 'Mi', 'Do', 'Fr'].map((d, i) => `<button data-wd="${i}" aria-pressed="${!!c().wd[i]}">${d}</button>`).join('')}</div></div>`) +
        grp('flt', 'Filter', sel('vwap', 'VWAP', [['off', 'egal'], ['with', 'Nur auf der richtigen Seite'], ['against', 'Nur auf der Gegenseite']]) + sel('trend', 'Tagestrend', [['off', 'egal'], ['with', 'Nur mit dem Trend'], ['against', 'Nur gegen den Trend']]) + sel('news', 'CPI, NFP, FOMC', [['all', 'Alle Tage'], ['no', 'News-Tage auslassen'], ['only', 'Nur News-Tage']]) + (s === 'gap' || s === 'swp' ? '' : rg('sweep')) + sel('disc', 'Premium/Discount', [['false', 'egal'], ['true', 'Nur Discount/Premium']]) + rg('adrMax')) +
        grp('cost', 'Kosten und Gegenprobe', rg('cost') + `<label class="lb-f"><span>Gegenprobe ab</span><select id="lbSplit">${[2022, 2023, 2024, 2025].map((y) => `<option value="${y}-01-01" ${st.split.startsWith(String(y)) ? 'selected' : ''}>Januar ${y}</option>`).join('')}</select></label>`);
      $$('[data-k]', $('#lbRules')).forEach((i) => {
        const k = i.dataset.k, set = (re) => { let v = i.value; if (v === 'true' || v === 'false') v = v === 'true'; else if (i.type === 'range' || k === 'tf') v = +v; c()[k] = v; if (k === 'emaF' && c().emaS <= v) c().emaS = v + 1; if (k === 'sig') { c().stop = 'struct'; if (v === 'gap') c().tgt = 'pc'; else if (c().tgt === 'pc') c().tgt = 'r'; } st.name = 'Eigene Regel'; $$('#lbTpl button').forEach((b) => b.classList.remove('on')); $('.lb-rh b').textContent = st.name; save(); if (re) rules(); go(); };
        if (i.type === 'range') i.oninput = () => { const o = $(`[data-o="${k}"]`, $('#lbRules')); if (o) o.textContent = lab(k, i.value); set(false); }; else i.onchange = () => set(true);
      });
      $$('[data-wd]', $('#lbRules')).forEach((b) => b.onclick = () => { const w = c().wd.slice(); w[+b.dataset.wd] = w[+b.dataset.wd] ? 0 : 1; if (!w.some(Boolean)) return; c().wd = w; b.setAttribute('aria-pressed', !!w[+b.dataset.wd]); save(); go(); });
      $$('.lb-g', $('#lbRules')).forEach((d) => d.ontoggle = () => { st.open = Object.assign({ sig: 1, risk: 1 }, st.open, { [d.dataset.g]: d.open ? 1 : 0 }); save(); });
      $('#lbSplit').onchange = (e) => { st.split = e.target.value; save(); go(); };
      $('#lbReset').onclick = () => useTpl(0);
    };
    const useTpl = (i) => { st.cfg = { ...LabCore.DEF, ...TPL[i][2], cost: MK.find((m) => m[0] === st.market)[2] }; if (st.sess === 'ldn') st.cfg.exit = Math.min(st.cfg.exit, 385); st.name = TPL[i][0]; st.tplI = i; save(); $$('#lbTpl button').forEach((b, k) => b.classList.toggle('on', k === i)); rules(); go(); };
    const head = () => {
      $$('#lbMk button').forEach((b) => b.classList.toggle('on', b.dataset.m === st.market));
      const s = SES[st.market]; if (!s.includes(st.sess)) st.sess = s[0];
      $('#lbSe').innerHTML = s.map((k) => `<button data-s="${k}" class="${k === st.sess ? 'on' : ''}">${SN[k]} ${hm(0, k)}</button>`).join('');
      $$('#lbSe button').forEach((b) => b.onclick = () => { st.sess = b.dataset.s; save(); head(); rules(); go(); });
    };
    const base = () => ({ market: st.market, list: Depot.list(st.market), sess: st.sess, day: (Archive.inst(st.market) || {}).sess || { tz: 'UTC', hour: 0 }, news: newsDays(), cfg: c(), split: st.split });
    /* Während eine Rechnung läuft, wird nur der neueste Wunsch gemerkt – so bleibt das Schieben der Regler flüssig */
    let busy = false, again = false;
    const go = () => { grid = null; if (busy) { again = true; return; } calc(); };
    const calc = async () => {
      busy = true; const my = ++seq;
      try {
        const ix = await Depot.index(); if (!ix) throw new Error('Das schnelle Kursformat ist noch nicht auf dem Server. Es wird mit dem nächsten Datenlauf automatisch gebaut.');
        const r = await Depot.ask('calc', { op: 'lab', ...base() }, (m) => { if (m.prog != null && $('#lbLb')) { $('#lbLb').style.width = (m.prog * 100).toFixed(0) + '%'; $('#lbLt').textContent = m.prog < 1 ? 'Kurse werden geladen' : 'Erste Rechnung'; } });
        if (!alive || my !== seq) return; R = r; if (!again) results();
      } catch (e) { if (alive && e.name !== 'AbortError') $('#lbRes').innerHTML = `<div class="card empty"><b>Test nicht möglich</b><span>${esc(e.message)}</span><button class="btn" id="lbRetry">Nochmal versuchen</button></div>`; const b = $('#lbRetry'); if (b) b.onclick = go; }
      finally { busy = false; if (again && alive) { again = false; calc(); } }
    };
    const kp = (n, v, s, k) => `<div class="lb-k"><span>${n}</span><b class="${k || ''}">${v}</b><small>${s || ''}</small></div>`;
    const cls = (v) => (v > 0 ? 'up' : v < 0 ? 'dn' : '');
    const results = () => {
      const a = R.all, v = verdict(R); $('#lbData').innerHTML = `<i></i>${num(R.bars / 1e6, 2)} Mio. Minuten-Kerzen · ${num(R.days, 0)} Tage in ${R.ms} ms`;
      if (!$('#lbCurve')) {
        $('#lbRes').innerHTML = `<div class="card lb-hero"><div class="lb-v" id="lbV"></div><div class="lb-ks" id="lbK"></div><div class="lb-curve" id="lbCurve"></div><p class="note" id="lbN"></p>
          <div class="lb-act"><button class="btn pri" id="lbSave">Test merken</button><button class="btn" id="lbStrat">Als Strategie speichern</button><button class="btn" id="lbJ">Jarvis fragen</button></div><div id="lbJo" class="md"></div></div>
          <div class="card"><div class="seg lb-tabs" id="lbTabs">${[['jahre', 'Jahre'], ['zeiten', 'Zeiten'], ['varianten', 'Varianten'], ['risiko', 'Risiko'], ['trades', 'Trades']].map(([k, n]) => `<button data-t="${k}">${n}</button>`).join('')}</div><div id="lbTab"></div></div>`;
        $$('#lbTabs button').forEach((b) => b.onclick = () => { st.tab = b.dataset.t; save(); tab(); });
        $('#lbSave').onclick = keep; $('#lbStrat').onclick = strat; $('#lbJ').onclick = jarvis;
      }
      $('#lbV').className = 'lb-v ' + v[0]; $('#lbV').innerHTML = `<h2>${v[1]}</h2><p>${esc(v[2])}</p>`;
      $('#lbK').innerHTML = kp('Pro Trade', a.n ? r2(a.avg, 3) + 'R' : '–', 'nach Kosten', cls(a.avg)) + kp('Gegenprobe', R.oos.n ? r2(R.oos.avg, 3) + 'R' : '–', `${R.oos.n} Trades ab ${R.split.slice(0, 4)}`, cls(R.oos.avg)) + kp('Trefferquote', a.n ? num(a.wr, 1) + ' %' : '–', `${num(a.n, 0)} Trades`) + kp('Profit-Faktor', a.pf == null ? '–' : num(a.pf, 2), `Summe ${r2(a.sum, 0)}R`) + kp('Größter Rückschlag', '−' + num(a.dd, 1) + 'R', `${a.streak} Verluste in Folge`) + kp('Besser als Würfeln', R.rnd ? num(R.rnd.better, 0) + ' %' : '–', 'gleiche Trades, Richtung zufällig');
      if (off) off(); off = curve($('#lbCurve'), R);
      $('#lbN').textContent = `Kosten ${num(c().cost, 2)} Punkte je Trade, das sind ${R.costR != null ? num(R.costR, 2) : '–'}R beim typischen Stop von ${R.stopMed != null ? num(R.stopMed, 1) : '–'} Punkten. Grauer Strich rechts: Bereich, in dem 90 % der Würfel-Tests landen.`;
      $('#lbJo').innerHTML = ''; tab();
    };
    const bars = (G, f, tip) => { const mx = Math.max(0.0001, ...G.map((g) => Math.abs(g.avg))); return `<div class="lb-bars" style="--n:${G.length}">${G.map((g) => `<div title="${esc(tip(g))}"><b class="${cls(g.avg)}">${r2(g.avg)}</b><span><i class="${g.avg >= 0 ? 'p' : 'm'}" style="height:${(Math.abs(g.avg) / mx * 50).toFixed(1)}%"></i></span><em>${f(g)}</em><small>${g.n}</small></div>`).join('')}</div>`; };
    const tab = () => {
      $$('#lbTabs button').forEach((b) => b.classList.toggle('on', b.dataset.t === st.tab)); const o = $('#lbTab'), tip = (g) => `${g.n} Trades, ${num(g.wr, 1)} % Treffer, Summe ${r2(g.sum, 1)}R`;
      if (!R.all.n) { o.innerHTML = '<div class="empty"><b>Keine Trades</b><span>Mit diesen Regeln gab es seit 2020 kein einziges Signal. Lockere einen Filter.</span></div>'; return; }
      if (st.tab === 'jahre') {
        const ys = R.year.map((y) => y.k), M = new Map(R.month.map((m) => [m.k, m])), mx = Math.max(1, ...R.month.map((m) => Math.abs(m.sum)));
        const plus = R.year.filter((y) => y.sum > 0).length;
        o.innerHTML = `<p class="lb-lead">${plus} von ${ys.length} Jahren im Plus.</p>${bars(R.year, (g) => g.k, tip)}<h4>Monate, Summe in R</h4><div class="scroll"><table class="lb-heat"><thead><tr><th></th>${['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'].map((m) => `<th>${m}</th>`).join('')}</tr></thead><tbody>${ys.map((y) => `<tr><th>${y}</th>${Array.from({ length: 12 }, (_, i) => { const m = M.get(y + '-' + String(i + 1).padStart(2, '0')); return m ? `<td class="${m.sum >= 0 ? 'p' : 'm'}" style="--a:${(8 + Math.abs(m.sum) / mx * 62).toFixed(0)}%" title="${m.n} Trades">${r2(m.sum, 1)}</td>` : '<td></td>'; }).join('')}</tr>`).join('')}</tbody></table></div>`;
      } else if (st.tab === 'zeiten') {
        o.innerHTML = `<h4>Einstieg um (${SN[st.sess]}-Zeit), Ø R</h4>${bars(R.half, (g) => hm(g.k, st.sess), tip)}<div class="split"><div><h4>Wochentag</h4>${bars(R.wd, (g) => ['', 'Mo', 'Di', 'Mi', 'Do', 'Fr'][g.k], tip)}</div><div><h4>Richtung</h4>${bars(R.dir, (g) => g.k, tip)}</div></div><p class="note">Die kleine Zahl ist die Anzahl der Trades. Such dir nicht nachträglich nur die besten Zeiten aus: Bei so vielen Balken ist immer einer zufällig gut.</p>`;
      } else if (st.tab === 'risiko') {
        const w = R.maeWin, why = R.why, n = R.all.n; o.innerHTML = `<div class="lb-ks k4">${kp('Normaler Rückschlag', R.mc ? '−' + num(R.mc.p50, 1) + 'R' : '–', 'Median aus 1.000 Reihenfolgen')}${kp('Damit musst du rechnen', R.mc ? '−' + num(R.mc.p95, 1) + 'R' : '–', 'in 5 % der Fälle noch mehr')}${kp('Ø Gewinner', '+' + num(R.all.aw, 2) + 'R', '')}${kp('Ø Verlierer', '−' + num(R.all.al, 2) + 'R', '')}</div>
          <h4>So enden die Trades</h4><div class="lb-stack">${[[2, 'Ziel', 'p'], [4, 'Zeit', 'z'], [3, 'Einstand', 'e'], [1, 'Stop', 'm']].filter(([k]) => why[k]).map(([k, l, q]) => `<div class="${q}" style="flex:${why[k]}"><b>${num(why[k] / n * 100, 0)} %</b><span>${l}</span></div>`).join('')}</div>
          <ul class="lb-li">${R.mc ? `<li>Riskierst du jedes Mal 1 % vom Startkapital, wären <b>${num(R.mc.p95, 0)} % Konto-Rückgang</b> noch normal. Bei einem Prop-Konto mit 4 % Grenze passt höchstens <b>${num(4 / R.mc.p95, 2)} % Risiko</b> pro Trade.</li>` : ''}${w ? `<li>Die Hälfte aller Gewinner lief vorher höchstens <b>${num(w[0], 2)}R</b> gegen dich, 80 % höchstens ${num(w[1], 2)}R.</li>` : ''}${R.mfeLoss != null ? `<li><b>${num(R.mfeLoss, 0)} %</b> der Verlierer lagen vorher schon 1R oder mehr im Plus.</li>` : ''}</ul>`;
      } else if (st.tab === 'trades') {
        const T = R.trades.slice().reverse(), dp = st.market === 'US30' ? 0 : st.market === 'XAUUSD' ? 1 : 2, tm = (t) => new Date(t * 1000).toLocaleString('de-DE', { timeZone: 'Europe/Berlin', day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' });
        o.innerHTML = `<p class="note">Zeiten in deutscher Zeit. Tippe auf einen Trade, um ihn im Replay nachzuspielen.</p><div class="scroll"><table class="lb-tr"><thead><tr><th>Einstieg</th><th></th><th class="r">Kurs</th><th class="r">Stop</th><th class="r">Ausstieg</th><th>Grund</th><th class="r">Ergebnis</th><th></th></tr></thead><tbody>${T.slice(0, shown).map((t, i) => `<tr class="click" data-i="${i}"><td>${tm(t.t)}</td><td class="${t.dir > 0 ? 'up' : 'dn'}">${t.dir > 0 ? 'Long' : 'Short'}</td><td class="r">${num(t.ent, dp)}</td><td class="r">${num(t.stop, dp)}</td><td class="r">${num(t.px, dp)}</td><td>${WHY[t.why]}</td><td class="r ${cls(t.r)}"><b>${r2(t.r)}R</b></td><td><button class="btn sm">Ansehen</button></td></tr>`).join('')}</tbody></table></div>${T.length > shown ? `<button class="btn lb-more" id="lbMore">Weitere ${Math.min(100, T.length - shown)} von ${T.length - shown}</button>` : ''}`;
        $$('tr[data-i]', o).forEach((r) => r.onclick = () => openTrade(st.market, T[+r.dataset.i], st.name)); const m = $('#lbMore'); if (m) m.onclick = () => { shown += 100; tab(); };
      } else heat(o);
    };
    const axisVals = (k) => { const [, a, b, s] = NUMS[k], v = +c()[k], out = new Set(), lo = Math.max(a, v * 0.4), hi = Math.min(b, Math.max(v * 1.9, lo + s * 6)); for (let i = 0; i < 7; i++) out.add(+(Math.round((lo + (hi - lo) * i / 6) / s) * s).toFixed(4)); out.add(v); return [...out].filter((x) => x >= a && x <= b).sort((x, y) => x - y); };
    const heat = (o) => {
      const all = Object.keys(NUMS).filter((k) => k !== 'cost' && k !== 'maxT' && $(`[data-k="${k}"]`, $('#lbRules')) && +c()[k] > 0), def = SWEEPABLE[c().sig].filter((k) => all.includes(k));
      if (!gAxis || !all.includes(gAxis[0]) || !all.includes(gAxis[1])) gAxis = [def[0] || all[0], def[1] || all.find((k) => k !== (def[0] || all[0]))];
      const opt = (v) => all.map((k) => `<option value="${k}" ${k === v ? 'selected' : ''}>${NUMS[k][0]}</option>`).join('');
      const bar = `<div class="lb-hb"><label>Waagerecht <select data-ax="0">${opt(gAxis[0])}</select></label><label>Senkrecht <select data-ax="1">${opt(gAxis[1])}</select></label>${grid ? `<div class="seg" id="lbZ"><button data-z="is" class="${st.z !== 'oos' ? 'on' : ''}">Bis ${+st.split.slice(0, 4) - 1}</button><button data-z="oos" class="${st.z === 'oos' ? 'on' : ''}">Gegenprobe</button></div>` : ''}</div>`;
      const wire = () => { $$('[data-ax]', o).forEach((s) => s.onchange = () => { gAxis[+s.dataset.ax] = s.value; if (gAxis[0] === gAxis[1]) gAxis[1 - +s.dataset.ax] = all.find((k) => k !== s.value); grid = null; heat(o); }); };
      if (!grid) {
        o.innerHTML = bar + '<p class="note"><span class="spin"></span> <span id="lbGp">Rechne Varianten …</span></p>'; wire(); if (gridBusy) return; gridBusy = true; const my = seq, ax = gAxis.slice();
        Depot.ask('calc', { op: 'sweep', ...base(), px: ax[0], xs: axisVals(ax[0]), py: ax[1], ys: axisVals(ax[1]) }, (m) => { const p = $('#lbGp'); if (p && m.note) p.textContent = `Rechne Varianten … ${Math.round(m.prog * 100)} %`; }).then((g) => { gridBusy = false; if (!alive) return; if (my === seq && ax.join() === gAxis.join()) grid = g; if (st.tab === 'varianten') heat($('#lbTab')); }).catch(() => { gridBusy = false; }); return;
      }
      const z = st.z === 'oos' ? 'oos' : 'is', F = grid.flat(), mx = Math.max(0.02, ...F.map((x) => Math.abs(x[z].avg))), pos = F.filter((x) => x.is.avg > 0).length, both = F.filter((x) => x.is.avg > 0 && x.oos.avg > 0).length;
      o.innerHTML = bar + `<p class="lb-lead">${pos} von ${F.length} Varianten waren bis ${+st.split.slice(0, 4) - 1} im Plus, ${both} davon auch in der Gegenprobe.</p><div class="scroll"><table class="lb-heat lb-grid"><thead><tr><th></th>${grid[0].map((x) => `<th>${lab(gAxis[0], x.x)}</th>`).join('')}</tr></thead><tbody>${grid.map((r) => `<tr><th>${lab(gAxis[1], r[0].y)}</th>${r.map((x) => `<td class="${x[z].avg >= 0 ? 'p' : 'm'}${x.x === +c()[gAxis[0]] && x.y === +c()[gAxis[1]] ? ' cur' : ''}" style="--a:${(6 + Math.abs(x[z].avg) / mx * 64).toFixed(0)}%" data-x="${x.x}" data-y="${x.y}" title="${x[z].n} Trades">${x[z].n ? r2(x[z].avg) : '–'}</td>`).join('')}</tr>`).join('')}</tbody></table></div><p class="note">Ø R pro Trade. Tippe eine Zelle an, um sie zu übernehmen. Gut ist eine große grüne Fläche. Ein einzelnes grünes Feld zwischen roten ist fast immer Zufall.</p>`;
      wire(); $$('#lbZ button', o).forEach((b) => b.onclick = () => { st.z = b.dataset.z; save(); heat(o); });
      $$('td[data-x]', o).forEach((t) => t.onclick = () => { c()[gAxis[0]] = +t.dataset.x; c()[gAxis[1]] = +t.dataset.y; st.name = 'Eigene Regel'; save(); rules(); const g = grid; seq++; if (busy) again = true; else calc(); grid = g; });
    };
    const keep = () => { const v = verdict(R), y = R.all; st.saved.unshift({ id: J.uid(), at: Date.now(), name: st.name, market: st.market, sess: st.sess, split: st.split, cfg: { ...c() }, v: v[0], vt: v[1], n: y.n, avg: y.avg, oos: R.oos.avg, wr: y.wr, pf: y.pf, dd: y.dd }); st.saved = st.saved.slice(0, 40); J.store.save('labor'); saved(); J.toast('Test gemerkt. Er steht unten in der Vergleichsliste.', 'good'); };
    const strat = () => { const y = R.all, name = `${st.name} ${st.market}`, L = describe(c(), st.sess, st.market); if (App.strategies.some((s) => s.name === name)) { J.toast('Diese Strategie gibt es schon in deiner Liste.'); return; } App.strategies.push({ id: 'lab' + J.uid(), name, desc: `Strategie-Labor ${R.year[0].k}–${R.year[R.year.length - 1].k}: ${y.n} Trades, Trefferquote ${num(y.wr, 1)} %, Ø ${r2(y.avg, 3)}R, Profit-Faktor ${y.pf == null ? '–' : num(y.pf, 2)}, größter Rückschlag −${num(y.dd, 1)}R. Gegenprobe ab ${st.split.slice(0, 4)}: ${r2(R.oos.avg, 3)}R. Urteil: ${verdict(R)[1]}.`, rules: L.join('\n') }); App.saveStrategies(); J.toast('Gespeichert. Die Regeln stehen jetzt als Checkliste im Order-Ticket.', 'good'); };
    const jarvis = async () => { const o = $('#lbJo'); o.innerHTML = '<p class="note"><span class="spin"></span> Jarvis prüft …</p>'; try { const s = (x) => ({ trades: x.n, trefferquote: +x.wr.toFixed(1), schnittR: +x.avg.toFixed(3), pf: x.pf && +x.pf.toFixed(2), maxDD: +x.dd.toFixed(1) }); const t = await Jarvis.think(`${Jarvis.persona()}\n\nBewerte diesen Backtest kritisch wie ein Quant, auf Deutsch, höchstens 160 Wörter: Ist der Vorteil echt oder Zufall? Größte Schwäche? Dann 2 konkrete nächste Tests. Keine Kauf- oder Verkaufsempfehlung.\n\n${JSON.stringify({ markt: st.market, regeln: describe(c(), st.sess, st.market), gesamt: s(R.all), bis: s(R.is), gegenprobe: s(R.oos), besserAlsWuerfeln: R.rnd && R.rnd.better, jahre: R.year.map((y) => [y.k, y.n, +y.avg.toFixed(3)]), kostenInR: R.costR })}`); o.innerHTML = J.md(typeof t === 'string' ? t : t.text || ''); } catch (e) { o.innerHTML = `<p class="note">${esc(Jarvis.err(e))}</p>`; } };
    const saved = () => { const o = $('#lbSaved'); if (!st.saved.length) { o.hidden = true; return; } o.hidden = false; o.innerHTML = `<h3>Gemerkte Tests</h3><div class="scroll"><table class="lb-tr"><thead><tr><th>Regel</th><th>Markt</th><th>Urteil</th><th class="r">Trades</th><th class="r">Ø R</th><th class="r">Gegenprobe</th><th class="r">Treffer</th><th class="r">Rückschlag</th><th></th></tr></thead><tbody>${st.saved.map((s) => `<tr class="click" data-id="${s.id}"><td><b>${esc(s.name)}</b></td><td>${s.market} · ${SN[s.sess]}</td><td><span class="lb-chip ${s.v}">${esc(s.vt)}</span></td><td class="r">${num(s.n, 0)}</td><td class="r ${cls(s.avg)}">${r2(s.avg, 3)}</td><td class="r ${cls(s.oos)}">${r2(s.oos, 3)}</td><td class="r">${num(s.wr, 1)} %</td><td class="r">−${num(s.dd, 1)}R</td><td><button class="btn sm ghost" data-del="${s.id}" aria-label="Test löschen">✕</button></td></tr>`).join('')}</tbody></table></div>`;
      $$('[data-del]', o).forEach((b) => b.onclick = (e) => { e.stopPropagation(); st.saved = st.saved.filter((s) => s.id !== b.dataset.del); J.store.save('labor'); saved(); });
      $$('tr[data-id]', o).forEach((r) => r.onclick = () => { const s = st.saved.find((x) => x.id === r.dataset.id); Object.assign(st, { market: s.market, sess: s.sess, split: s.split, cfg: { ...LabCore.DEF, ...s.cfg }, name: s.name }); save(); head(); rules(); go(); el.scrollIntoView({ behavior: 'smooth' }); }); };
    $$('#lbMk button').forEach((b) => b.onclick = () => { if (st.market === b.dataset.m) return; st.market = b.dataset.m; const m = MK.find((x) => x[0] === st.market); st.sess = m[3]; c().cost = m[2]; save(); head(); rules(); go(); });
    $$('#lbTpl button').forEach((b) => b.onclick = () => useTpl(+b.dataset.i));
    const ti = TPL.findIndex((t) => t[0] === st.name); if (ti >= 0) $$('#lbTpl button')[ti].classList.add('on');
    head(); rules(); saved(); go();
    return () => { alive = false; if (off) off(); if (gridBusy) Depot.stop('calc'); };
  };
  J.laborDescribe = describe; J.laborOpenTrade = openTrade; J.laborTpl = TPL; J.laborMk = MK; J.laborNews = newsDays;
}
