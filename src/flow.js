/* Datenkreis: Live-Grafik des Systems (Systemkarte im Dashboard).
   Ein Ring aus kleinen Punkten ist der Kern. Links kommen Datenpakete aus den echten Quellen herein
   (Kursarchiv, News, Kalender, …; Farbe = deren Ampel, Menge = je frischer, desto mehr), kreisen ein Stück
   mit und gehen rechts an ihr Ziel (Dashboard, Jarvis, Journal, HUD). Echte Ereignisse erzeugen Pakete:
   EdgeFlow.pulse('jarvis'|'hud'|'journal'|'dash'|'fehler'). Läuft nur, solange die Grafik sichtbar ist. */
const EdgeFlow = (() => {
  const COL = { ok: [48, 194, 122], warnung: [240, 165, 42], fehler: [255, 79, 98], unbekannt: [139, 144, 160], lokal: [111, 141, 255], pausiert: [154, 160, 173] };
  const TARGETS = [
    { k: 'dash', n: 'Dashboard', c: [111, 141, 255] },
    { k: 'jarvis', n: 'Jarvis', c: [242, 193, 78] },
    { k: 'journal', n: 'Journal', c: [180, 120, 255] },
    { k: 'hud', n: 'Jarvis-HUD', c: [64, 200, 230] }
  ];
  const queue = [];
  const SHORT = { 'Marktdaten & News': 'News', 'Wirtschaftskalender': 'Kalender', 'Quartalszahlen': 'Quartale', 'Fundamentaldaten': 'Bilanzen', 'COT-Daten': 'COT', 'Kursarchiv': 'Kurse', 'Jarvis-HUD': 'HUD', 'Dashboard': 'Dash' };
  const label = (n, g) => (g.narrow && SHORT[n]) || n;
  const pulse = (k, n = 1) => { for (let i = 0; i < n; i++) queue.push(k); };

  function mount(cv) {
    if (!cv || cv.__flow) return; cv.__flow = true;
    const ctx = cv.getContext('2d');
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let W = 0, H = 0, dpr = 1, vis = true, last = performance.now(), spin = 0, raf = 0;
    let sources = [{ n: 'Daten', a: 'unbekannt', rate: 0.6 }];
    const parts = [], RING = 84;
    const glow = new Float32Array(RING);
    async function loadSources() {
      try {
        const S = await EdgeSys.load(); const own = S && S.projekte && S.projekte.find((p) => p.id === 'edge-lab');
        if (own) sources = own.punkte.filter((x) => x.art === 'daten').map((x) => ({ n: x.name, a: x.ampel, rate: x.alter_h == null ? 0.5 : Math.max(0.15, 1.4 - Math.min(1.25, x.alter_h / (x.max_h || 24))) }));
      } catch { }
    }
    loadSources(); setInterval(loadSources, 5 * 60000);
    const ink = () => { const c = getComputedStyle(cv).color.match(/\d+/g) || [128, 128, 128]; return c.slice(0, 3).map(Number); };
    const size = () => { const r = cv.getBoundingClientRect(); dpr = Math.min(2, devicePixelRatio || 1); W = r.width; H = r.height; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); };
    const geo = () => {
      const narrow = W < 560, cx = W / 2, cy = H / 2, R = narrow ? Math.min(H * 0.28, W * 0.17) : Math.min(H * 0.34, W * 0.16);
      if (narrow) return { cx, cy, R, narrow, sx: W * 0.24, tx: W * 0.76, srcY: (i, n) => H * (0.12 + 0.76 * (n === 1 ? 0.5 : i / (n - 1))), tgtY: (i) => H * (0.2 + 0.6 * i / (TARGETS.length - 1)) };
      const srcY = (i, n) => H * (0.14 + 0.72 * (n === 1 ? 0.5 : i / (n - 1)));
      return { cx, cy, R, sx: Math.max(96, W * 0.17), tx: W - Math.max(96, W * 0.17), srcY, tgtY: (i) => H * (0.2 + 0.6 * i / (TARGETS.length - 1)) };
    };
    function spawn(srcIdx, tgtKey, err) {
      const g = geo(), s = sources[srcIdx % sources.length];
      const ti = Math.max(0, TARGETS.findIndex((t) => t.k === tgtKey));
      const t = tgtKey ? ti : Math.floor(Math.random() * TARGETS.length);
      const enterA = Math.PI + (Math.random() - 0.5) * 1.3;
      parts.push({ ph: 0, t: 0, si: srcIdx % sources.length, ti: t, enterA, travel: 1.3 + Math.random() * 1.8, sp: 0.55 + Math.random() * 0.35,
        c: err ? COL.fehler : COL[s.a] || COL.unbekannt, tc: err ? COL.fehler : TARGETS[t].c, big: !!tgtKey });
      if (parts.length > 260) parts.shift();
    }
    const bez = (p0, p1, p2, p3, t) => { const u = 1 - t; return u * u * u * p0 + 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t * p3; };
    const acc = [];
    function frame(now) {
      raf = 0; if (!vis || !cv.isConnected) return;
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (cv.clientWidth !== Math.round(W) || cv.clientHeight !== Math.round(H)) size();
      const g = geo(), I = ink(), dark = I[0] > 150;
      spin += dt * 0.25;
      // neue Pakete: Grundrauschen aus den Quellen + echte Ereignisse aus der Warteschlange
      sources.forEach((s, i) => { acc[i] = (acc[i] || 0) + dt * s.rate * 0.9; while (acc[i] >= 1) { acc[i]--; spawn(i, null); } });
      while (queue.length) { const k = queue.shift(); if (k === 'fehler') for (let j = 0; j < 4; j++) spawn(Math.floor(Math.random() * sources.length), 'dash', true); else spawn(Math.floor(Math.random() * sources.length), k); }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
      // Leitbahnen
      ctx.lineWidth = 1;
      sources.forEach((s, i) => { const y = g.srcY(i, sources.length), ex = g.cx + Math.cos(Math.PI) * g.R; ctx.strokeStyle = `rgba(${I},.07)`; ctx.beginPath(); ctx.moveTo(g.sx, y); ctx.bezierCurveTo(g.sx + (ex - g.sx) * 0.5, y, ex - 40, g.cy, ex, g.cy); ctx.stroke(); });
      TARGETS.forEach((t, i) => { const y = g.tgtY(i), ex = g.cx + g.R; ctx.strokeStyle = `rgba(${I},.07)`; ctx.beginPath(); ctx.moveTo(ex, g.cy); ctx.bezierCurveTo(ex + 40, g.cy, g.tx - (g.tx - ex) * 0.5, y, g.tx, y); ctx.stroke(); });
      // Ring aus Punkten
      for (let k = 0; k < RING; k++) {
        glow[k] *= 0.93;
        const a = k / RING * Math.PI * 2 + spin, wave = 0.5 + 0.5 * Math.sin(a * 3 - now / 700);
        const x = g.cx + Math.cos(a) * g.R, y = g.cy + Math.sin(a) * g.R, gl = Math.min(1, glow[k]);
        ctx.fillStyle = `rgba(${I},${0.16 + 0.18 * wave + 0.5 * gl})`;
        ctx.beginPath(); ctx.arc(x, y, 1.4 + 1.6 * gl, 0, 7); ctx.fill();
      }
      // Kern
      const S = EdgeSys.cached && EdgeSys.cached(), core = COL[(S && S.gesamt) || 'unbekannt'];
      const br = 0.5 + 0.5 * Math.sin(now / 900);
      const rg = ctx.createRadialGradient(g.cx, g.cy, 0, g.cx, g.cy, g.R * 0.8);
      rg.addColorStop(0, `rgba(${core},${0.32 + 0.12 * br})`); rg.addColorStop(1, `rgba(${core},0)`);
      ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(g.cx, g.cy, g.R * 0.8, 0, 7); ctx.fill();
      ctx.fillStyle = `rgb(${core})`; ctx.beginPath(); ctx.arc(g.cx, g.cy, 3.5 + br, 0, 7); ctx.fill();
      ctx.font = '600 12px Inter, system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = `rgba(${I},.85)`;
      ctx.fillText(String(parts.length), g.cx, g.cy + 22); if (!g.narrow) { ctx.font = '11px Inter, system-ui, sans-serif'; ctx.fillStyle = `rgba(${I},.5)`; ctx.fillText('Pakete im Kreis', g.cx, g.cy + 36); }
      // Pakete
      ctx.globalCompositeOperation = dark ? 'lighter' : 'source-over';
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i]; let x, y, c = p.c, al = 0.9;
        if (p.ph === 0) { // herein
          p.t += dt * p.sp; const sy = g.srcY(p.si, sources.length), ex = g.cx + Math.cos(p.enterA) * g.R, ey = g.cy + Math.sin(p.enterA) * g.R;
          x = bez(g.sx, g.sx + (ex - g.sx) * 0.5, ex - 40, ex, Math.min(1, p.t)); y = bez(sy, sy, ey, ey, Math.min(1, p.t));
          if (p.t >= 1) { p.ph = 1; p.t = 0; p.a = p.enterA; glow[Math.floor(((p.a - spin) / (Math.PI * 2) % 1 + 1) % 1 * RING)] += 1; }
        } else if (p.ph === 1) { // im Kreis: zum Ausgang rechts (Winkel 0) laufen
          p.a += dt * p.travel; const target = Math.PI * 2 * Math.ceil(p.a / (Math.PI * 2));
          x = g.cx + Math.cos(p.a) * g.R; y = g.cy + Math.sin(p.a) * g.R;
          glow[Math.floor(((p.a - spin) / (Math.PI * 2) % 1 + 1) % 1 * RING)] += 0.08;
          const mix = Math.max(0, 1 - (target - p.a) / Math.PI); c = c.map((v, j) => Math.round(v + (p.tc[j] - v) * mix));
          if (target - p.a < 0.02) { p.ph = 2; p.t = 0; }
        } else { // hinaus zum Ziel
          p.t += dt * p.sp; const ty = g.tgtY(p.ti), ex = g.cx + g.R; c = p.tc;
          x = bez(ex, ex + 40, g.tx - (g.tx - ex) * 0.5, g.tx, Math.min(1, p.t)); y = bez(g.cy, g.cy, ty, ty, Math.min(1, p.t));
          al = 0.9 * (1 - Math.max(0, p.t - 0.85) / 0.15);
          if (p.t >= 1) { TARGETS[p.ti].hit = now; parts.splice(i, 1); continue; }
        }
        const r = p.big ? 3.2 : 2;
        ctx.fillStyle = `rgba(${c},${al * 0.25})`; ctx.beginPath(); ctx.arc(x, y, r * 2.6, 0, 7); ctx.fill();
        ctx.fillStyle = `rgba(${c},${al})`; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
      }
      ctx.globalCompositeOperation = 'source-over';
      // Beschriftung Quellen (links) und Ziele (rechts)
      ctx.font = (g.narrow ? '11px' : '12px') + ' Inter, system-ui, sans-serif';
      sources.forEach((s, i) => { const y = g.srcY(i, sources.length); ctx.textAlign = 'right'; ctx.fillStyle = `rgba(${I},.75)`; ctx.fillText(label(s.n, g), g.sx - 12, y + 4); ctx.fillStyle = `rgb(${COL[s.a] || COL.unbekannt})`; ctx.beginPath(); ctx.arc(g.sx - 4, y, 3, 0, 7); ctx.fill(); });
      TARGETS.forEach((t, i) => { const y = g.tgtY(i), hit = t.hit ? Math.max(0, 1 - (now - t.hit) / 600) : 0;
        ctx.fillStyle = `rgba(${t.c},${0.35 + 0.65 * hit})`; ctx.beginPath(); ctx.arc(g.tx + 4, y, 3.5 + 3 * hit, 0, 7); ctx.fill();
        ctx.textAlign = 'left'; ctx.fillStyle = `rgba(${I},.75)`; ctx.fillText(label(t.n, g), g.tx + 14, y + 4); });
      if (!calm) raf = requestAnimationFrame(frame);
    }
    const io = new IntersectionObserver((es) => { vis = es.some((e) => e.isIntersecting); if (vis && !raf) { last = performance.now(); raf = requestAnimationFrame(frame); } });
    io.observe(cv); size(); raf = requestAnimationFrame(frame);
  }

  /* echte Ereignisse */
  if (window.J && J.on) J.on('orb', (s) => { if (s === 'think') pulse('jarvis', 3); });
  addEventListener('error', () => pulse('fehler'));
  const wrap = (name, k) => { if (typeof App === 'undefined') return; const o = App[name]; if (typeof o !== 'function') return; App[name] = function () { pulse(k, 2); return o.apply(this, arguments); }; };
  wrap('saveJournal', 'journal'); wrap('saveSessions', 'journal'); wrap('renderStart', 'dash');
  return { mount, pulse };
})();
window.EdgeFlow = EdgeFlow;
