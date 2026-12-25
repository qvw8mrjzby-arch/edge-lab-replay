/* Datenkreis 3D: Live-Grafik des Systems (Systemkarte im Dashboard).
   Ein schräg liegender Ring aus Punkten dreht sich im Raum (Perspektive, Tiefe: hinten kleiner und blasser).
   Links liegen die Datenquellen, rechts die Ziele. Im festen Takt startet reihum aus jeder Quelle ein Paket,
   gleitet in den Ring, läuft vorne oder hinten um ihn herum und geht an sein Ziel – mit weichem Schweif.
   Farbe = Ampel der Quelle, Takt = je frischer die Daten, desto dichter. Echte Ereignisse erzeugen größere
   Pakete: EdgeFlow.pulse('jarvis'|'hud'|'journal'|'dash'|'fehler'). Läuft nur, solange sichtbar. */
const EdgeFlow = (() => {
  const COL = { ok: [48, 194, 122], warnung: [240, 165, 42], fehler: [255, 79, 98], unbekannt: [139, 144, 160], lokal: [111, 141, 255], pausiert: [154, 160, 173] };
  const ERR = [180, 140, 255]; // Fehler-Pakete violett – unabhängig vom Akzent (Rot ist Akzentfarbe)
  const TARGETS = [
    { k: 'dash', n: 'Dashboard', c: [111, 141, 255] },
    { k: 'jarvis', n: 'Jarvis', c: [242, 186, 60] },
    { k: 'journal', n: 'Journal', c: [168, 120, 255] },
    { k: 'hud', n: 'Jarvis-HUD', c: [40, 190, 225] }
  ];
  const SHORT = { 'Marktdaten & News': 'News', 'Wirtschaftskalender': 'Kalender', 'Quartalszahlen': 'Quartale', 'Fundamentaldaten': 'Bilanzen', 'COT-Daten': 'COT', 'Kursarchiv': 'Kurse', 'Jarvis-HUD': 'HUD', 'Dashboard': 'Dash' };
  const queue = [];
  const pulse = (k, n = 1) => { for (let i = 0; i < n; i++) queue.push(k); };
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const lerp = (a, b, t) => a + (b - a) * t;
  const mixC = (a, b, t) => a.map((v, i) => Math.round(lerp(v, b[i], t)));

  function mount(cv) {
    if (!cv || cv.__flow) return; cv.__flow = true;
    const ctx = cv.getContext('2d');
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let W = 0, H = 0, dpr = 1, vis = true, last = performance.now(), raf = 0, yaw = 0, clock = 0, rr = 0;
    const PLATZ = [{ n: 'Daten', a: 'unbekannt', fresh: 0.5 }];
    let sources = PLATZ;
    const parts = [], RING = 300;
    // feiner Staub um den Ring (feste Pseudo-Zufallswerte, damit nichts flackert)
    const DUST = Array.from({ length: 360 }, (_, i) => { const h = (n) => { const x = Math.sin(i * 127.1 + n * 311.7) * 43758.5453; return x - Math.floor(x); }; return [h(1) * Math.PI * 2, 1 + (h(2) - 0.5) * 0.12, (h(3) - 0.5) * 0.08, 0.4 + h(4) * 0.6]; });
    const glow = new Float32Array(RING);
    async function loadSources() {
      if (!cv.isConnected) return aus();
      try {
        const S = await EdgeSys.load(); const own = S && S.projekte && S.projekte.find((p) => p.id === 'edge-lab');
        // keine Daten-Punkte (z. B. Projekt pausiert) → Platzhalter behalten, sonst teilt step() durch 0
        const L = own && (own.punkte || []).filter((x) => x.art === 'daten').map((x) => ({ n: x.name, a: x.ampel, fresh: x.alter_h == null ? 0.5 : Math.max(0.15, 1 - Math.min(0.85, x.alter_h / ((x.max_h || 24) * 1.5))) }));
        sources = L && L.length ? L : PLATZ;
        for (let i = parts.length - 1; i >= 0; i--) if (parts[i].si >= sources.length) parts.splice(i, 1);
      } catch { }
    }
    // Aufräumen, sobald das Canvas nicht mehr im Dokument ist (neues renderStart hängt ein neues ein)
    let io = null; const iv = setInterval(loadSources, 5 * 60000);
    function aus() { clearInterval(iv); if (io) io.disconnect(); if (raf) cancelAnimationFrame(raf); raf = 0; }
    loadSources();
    const ink = () => { const c = getComputedStyle(cv).color.match(/\d+/g) || [128, 128, 128]; return c.slice(0, 3).map(Number); };
    const size = () => { const r = cv.getBoundingClientRect(); dpr = Math.min(2, devicePixelRatio || 1); W = r.width; H = r.height; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); };

    /* ---------- 3D: Welt-Einheiten, Ring mit Radius 1 in der XZ-Ebene, gekippt um TILT ---------- */
    const TILT0 = 1.12, CAM = 4.2;
    let TILT = TILT0, spinV = 0, tiltV = 0, drag = null, dragged = false;
    /* Farbe: Gold (Standard), Rot oder Ampel (bunt wie vorher) – wird gemerkt */
    const FARBEN = { gold: [242, 186, 60], rot: [255, 64, 72] };
    let farbe = 'gold'; try { farbe = localStorage.getItem('elr.flowFarbe') || 'gold'; } catch { }
    if (!FARBEN[farbe] && farbe !== 'ampel') farbe = 'gold';
    const akzent = () => FARBEN[farbe];
    const box = document.createElement('div'); box.className = 'dz-flow-box'; cv.parentNode.insertBefore(box, cv); box.appendChild(cv);
    const knoepfe = document.createElement('div'); knoepfe.className = 'dz-flow-farben';
    knoepfe.innerHTML = [['gold', 'Gold'], ['rot', 'Rot'], ['ampel', 'Ampelfarben']].map(([k, t]) => `<button type="button" data-f="${k}" title="${t}" aria-label="Farbe: ${t}"></button>`).join('');
    box.appendChild(knoepfe);
    const knopfZeigen = () => knoepfe.querySelectorAll('button').forEach((b) => b.classList.toggle('an', b.dataset.f === farbe));
    knoepfe.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; farbe = b.dataset.f; knopfZeigen(); try { localStorage.setItem('elr.flowFarbe', farbe); } catch { } if (calm) { draw(performance.now()); } });
    knopfZeigen();
    /* Drehen: waagerecht ziehen dreht den Ring, senkrecht (Maus/Stift) kippt ihn; Doppelklick = zurück */
    cv.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, t: e.pointerType }; cv.setPointerCapture(e.pointerId); cv.classList.add('zieht'); });
    cv.addEventListener('pointermove', (e) => { if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY;
      yaw += dx * 0.008; spinV = dx * 0.5; if (drag.t !== 'touch') { TILT = Math.max(0.12, Math.min(Math.PI - 0.12, TILT - dy * 0.008)); tiltV = -dy * 0.5; }
      if (Math.abs(dx) + Math.abs(dy) > 2) dragged = true; if (calm) draw(performance.now()); });
    const los = () => { drag = null; cv.classList.remove('zieht'); };
    cv.addEventListener('pointerup', los); cv.addEventListener('pointercancel', los);
    cv.addEventListener('dblclick', () => { TILT = TILT0; spinV = tiltV = 0; });
    let narrow = false, S = 1, CX = 0, CY = 0, SX = 2.5;
    const layout = () => { narrow = W < 560; SX = narrow ? 1.75 : 2.55; const pad = narrow ? 74 : 150; S = Math.min(H * (narrow ? 0.36 : 0.42), (W / 2 - pad) / SX); CX = W / 2; CY = H * 0.5; };
    // Punkt auf dem Ring (Winkel a, in Weltkoordinaten), Ring dreht sich nicht – die Punkte darauf schon (yaw)
    const ring = (a, r = 1) => { const x = Math.cos(a) * r, z = Math.sin(a) * r; return [x, -z * Math.cos(TILT), z * Math.sin(TILT)]; };
    const proj = (p) => { const k = CAM / (CAM + p[2]); return [CX + p[0] * S * k, CY + p[1] * S * k, k, p[2]]; };
    const srcP = (i, n) => [-SX, lerp(-0.78, 0.78, n === 1 ? 0.5 : i / (n - 1)), 0];
    const tgtP = (i) => [SX, lerp(-0.62, 0.62, i / (TARGETS.length - 1)), 0];
    const bez3 = (a, b, c, d, t) => { const u = 1 - t; return a.map((_, i) => u * u * u * a[i] + 3 * u * u * t * b[i] + 3 * u * t * t * c[i] + t * t * t * d[i]); };
    const ENTRY = Math.PI, EXIT = 0;

    let next = 0, rr0 = 0;
    function spawn(si, tk, err) {
      if (!sources.length) return;
      const s = sources[si % sources.length];
      const ti = tk ? Math.max(0, TARGETS.findIndex((t) => t.k === tk)) : (rr0++ % TARGETS.length);
      parts.push({ si: si % sources.length, ti, seg: 0, t: 0, dir: (rr0 + si) % 2 ? 1 : -1, trail: [],
        c: err ? ERR : (COL[s.a] || COL.unbekannt), tc: err ? ERR : TARGETS[ti].c, big: !!tk, err: !!err });
      if (parts.length > 240) parts.shift();
    }
    function step(dt) {
      clock += dt; yaw += dt * 0.18;
      if (!drag) { yaw += spinV * dt * 0.016; TILT = Math.max(0.12, Math.min(Math.PI - 0.12, TILT + tiltV * dt * 0.016)); spinV *= Math.pow(0.04, dt); tiltV *= Math.pow(0.04, dt); }
      // geordneter Takt: reihum je Quelle, Abstand nach Frische
      const fr = sources.length ? sources.reduce((a, s) => a + s.fresh, 0) / sources.length : 0.5;
      const every = lerp(0.42, 0.13, fr);
      if (clock >= next) { next = clock + every; spawn(rr % Math.max(1, sources.length), null); rr++; }
      while (queue.length) { const k = queue.shift(); if (k === 'fehler') for (let j = 0; j < 3; j++) spawn(j * 2, 'dash', true); else spawn(rr++ % Math.max(1, sources.length), k); }
      for (const g of glow.keys()) glow[g] *= 0.94;
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i], dur = p.seg === 1 ? 1.5 : 1.25;
        p.t += dt / dur;
        if (p.t >= 1) { p.t = 0; p.seg++; if (p.seg === 3) { TARGETS[p.ti].hit = performance.now(); parts.splice(i, 1); continue; } }
        const e = ease(p.t); let w, col = p.c; const ak = farbe !== 'ampel' && !p.err ? akzent() : null;
        if (p.seg === 0) { const a = srcP(p.si, sources.length), b = ring(ENTRY); w = bez3(a, [a[0] + 0.9, a[1], 0], [b[0] - 0.6, b[1], b[2]], b, e); }
        else if (p.seg === 1) { const ang = ENTRY + p.dir * Math.PI * e; w = ring(ang); col = ak ? ak : mixC(p.c, p.tc, e); const k = Math.round((((ang - yaw) / (2 * Math.PI)) % 1 + 1) % 1 * RING) % RING; glow[k] = Math.min(1.4, glow[k] + 0.35); }
        else { const a = ring(EXIT), b = tgtP(p.ti); w = bez3(a, [a[0] + 0.6, a[1], a[2]], [b[0] - 0.9, b[1], 0], b, e); col = ak ? mixC(ak, [255, 255, 255], 0.25 * e) : p.tc; }
        if (ak && p.seg === 0) col = ak;
        p.w = w; p.col = col;
        p.trail.unshift(w); if (p.trail.length > 12) p.trail.pop();
      }
    }
    function draw(now) {
      const I = ink(), dark = I[0] > 150;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
      const St = EdgeSys.cached && EdgeSys.cached(), core = farbe === 'ampel' ? COL[(St && St.gesamt) || 'unbekannt'] : akzent();
      const tint = farbe === 'ampel' ? I : mixC(I, core, dark ? 0.55 : 0.45);
      // Bodenschatten
      const sh = proj([0, 0.95, 0]);
      const gs = ctx.createRadialGradient(sh[0], sh[1] + S * 0.05, 0, sh[0], sh[1] + S * 0.05, Math.max(0, S * 1.05));
      gs.addColorStop(0, `rgba(${I},${dark ? 0.06 : 0.07})`); gs.addColorStop(1, `rgba(${I},0)`);
      ctx.save(); ctx.translate(sh[0], sh[1] + S * 0.05); ctx.scale(1, 0.18); ctx.translate(-sh[0], -(sh[1] + S * 0.05));
      ctx.fillStyle = gs; ctx.beginPath(); ctx.arc(sh[0], sh[1] + S * 0.05, S * 1.05, 0, 7); ctx.fill(); ctx.restore();
      // Leitbahnen (ganz zart)
      ctx.lineWidth = 1; ctx.strokeStyle = farbe === 'ampel' ? `rgba(${I},.07)` : `rgba(${core},${dark ? 0.16 : 0.22})`;
      const line = (pts) => { ctx.beginPath(); pts.forEach((q, i) => { const P = proj(q); i ? ctx.lineTo(P[0], P[1]) : ctx.moveTo(P[0], P[1]); }); ctx.stroke(); };
      sources.forEach((_, i) => { const a = srcP(i, sources.length), b = ring(ENTRY); line(Array.from({ length: 24 }, (_, j) => bez3(a, [a[0] + 0.9, a[1], 0], [b[0] - 0.6, b[1], b[2]], b, j / 23))); });
      TARGETS.forEach((_, i) => { const a = ring(EXIT), b = tgtP(i); line(Array.from({ length: 24 }, (_, j) => bez3(a, [a[0] + 0.6, a[1], a[2]], [b[0] - 0.9, b[1], 0], b, j / 23))); });
      // alles Tiefen-sortiert zeichnen: Ringpunkte, Kern, Pakete
      const D = [];
      for (let k = 0; k < RING; k++) {
        const a = k / RING * Math.PI * 2 + yaw, P = proj(ring(a));
        const wave = 0.5 + 0.5 * Math.sin(a * 4 - now / 900);
        D.push({ z: P[3], f: () => { const depth = (P[2] - 0.8) / 0.4, gl = Math.min(1, glow[k]);
          ctx.fillStyle = gl > 0.05 ? `rgba(${mixC(I, core, 0.4)},${0.25 + 0.6 * gl})` : `rgba(${tint},${(0.12 + 0.2 * wave) * (0.45 + 0.55 * depth)})`;
          ctx.beginPath(); ctx.arc(P[0], P[1], (0.85 + 1.4 * gl) * P[2], 0, 7); ctx.fill(); } });
      }
      // zweiter, feiner Innenring (Orbit) für Tiefe
      for (let k = 0; k < 150; k++) {
        const a = k / 150 * Math.PI * 2 - yaw * 1.6, P = proj(ring(a, 0.62));
        D.push({ z: P[3], f: () => { ctx.fillStyle = `rgba(${core},${0.10 + 0.16 * (P[2] - 0.8) / 0.4})`; ctx.beginPath(); ctx.arc(P[0], P[1], 0.7 * P[2], 0, 7); ctx.fill(); } });
      }
      for (const d of DUST) {
        const a = d[0] + yaw * 0.85, x = Math.cos(a) * d[1], z = Math.sin(a) * d[1], P = proj([x, -z * Math.cos(TILT) + d[2], z * Math.sin(TILT)]);
        D.push({ z: P[3], f: () => { ctx.fillStyle = `rgba(${tint},${0.16 * d[3] * (0.4 + 0.6 * (P[2] - 0.8) / 0.4)})`; ctx.fillRect(P[0] - 0.6, P[1] - 0.6, 1.2 * P[2], 1.2 * P[2]); } });
      }
      const C = proj([0, 0, 0]), br = 0.5 + 0.5 * Math.sin(now / 1100);
      D.push({ z: 0, f: () => {
        const rg = ctx.createRadialGradient(C[0], C[1], 0, C[0], C[1], Math.max(0, S * 0.55));
        rg.addColorStop(0, `rgba(${core},${0.30 + 0.10 * br})`); rg.addColorStop(1, `rgba(${core},0)`);
        ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(C[0], C[1], S * 0.55, 0, 7); ctx.fill();
        const cg = ctx.createRadialGradient(C[0] - 2, C[1] - 2, 0, C[0], C[1], Math.max(0, 7 + br));
        cg.addColorStop(0, '#fff'); cg.addColorStop(0.35, `rgb(${core})`); cg.addColorStop(1, `rgba(${core},0)`);
        ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(C[0], C[1], 7 + br, 0, 7); ctx.fill(); } });
      for (const p of parts) {
        if (!p.w) continue; const P = proj(p.w);
        D.push({ z: P[3], f: () => {
          const r = (p.big ? 2.7 : 1.7) * P[2];
          for (let j = p.trail.length - 1; j > 0; j--) { const T = proj(p.trail[j]); ctx.fillStyle = `rgba(${p.col},${0.28 * (1 - j / p.trail.length)})`; ctx.beginPath(); ctx.arc(T[0], T[1], r * (1 - j / (p.trail.length + 2)), 0, 7); ctx.fill(); }
          ctx.fillStyle = `rgba(${p.col},.22)`; ctx.beginPath(); ctx.arc(P[0], P[1], r * 2.8, 0, 7); ctx.fill();
          ctx.fillStyle = `rgb(${p.col})`; ctx.beginPath(); ctx.arc(P[0], P[1], r, 0, 7); ctx.fill(); } });
      }
      D.sort((a, b) => b.z - a.z);
      if (dark) ctx.globalCompositeOperation = 'lighter';
      for (const d of D) d.f();
      ctx.globalCompositeOperation = 'source-over';
      // Beschriftungen
      const fs = narrow ? 11 : 12.5, lab = (n) => (narrow && SHORT[n]) || n;
      ctx.font = `500 ${fs}px Inter, system-ui, sans-serif`; ctx.textBaseline = 'middle';
      sources.forEach((s, i) => { const P = proj(srcP(i, sources.length)); ctx.textAlign = 'right'; ctx.fillStyle = `rgba(${I},.72)`; ctx.fillText(lab(s.n), P[0] - 12, P[1]);
        if (farbe === 'ampel') { ctx.fillStyle = `rgb(${COL[s.a] || COL.unbekannt})`; ctx.beginPath(); ctx.arc(P[0] - 3, P[1], 3, 0, 7); ctx.fill(); }
        else { ctx.fillStyle = `rgb(${core})`; ctx.beginPath(); ctx.arc(P[0] + 1, P[1], 3, 0, 7); ctx.fill();
          ctx.fillStyle = `rgb(${COL[s.a] || COL.unbekannt})`; ctx.beginPath(); ctx.arc(P[0] - 6, P[1], 1.8, 0, 7); ctx.fill(); } });
      TARGETS.forEach((t, i) => { const P = proj(tgtP(i)), hit = t.hit ? Math.max(0, 1 - (now - t.hit) / 700) : 0;
        if (hit) { ctx.strokeStyle = `rgba(${farbe === 'ampel' ? t.c : core},${0.6 * hit})`; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(P[0] + 4, P[1], 5 + 9 * (1 - hit), 0, 7); ctx.stroke(); }
        const tcol = farbe === 'ampel' ? t.c : core; ctx.fillStyle = `rgb(${tcol})`; ctx.beginPath(); ctx.arc(P[0] + 4, P[1], 3.5 + 1.5 * hit, 0, 7); ctx.fill();
        ctx.textAlign = 'left'; ctx.fillStyle = `rgba(${I},.72)`; ctx.fillText(lab(t.n), P[0] + 14, P[1]); });
      if (!dragged) { ctx.textAlign = 'left'; ctx.font = '500 10.5px Inter, system-ui, sans-serif'; ctx.fillStyle = `rgba(${I},.38)`; ctx.fillText('ziehen zum Drehen', 10, H - 12); }
      if (!narrow && St) { ctx.textAlign = 'center'; ctx.font = '500 11px Inter, system-ui, sans-serif'; ctx.fillStyle = `rgba(${I},.45)`; ctx.fillText(parts.length + ' Pakete unterwegs', C[0], H - 12); }
    }
    function frame(now) {
      raf = 0; if (!cv.isConnected) return aus(); if (!vis) return;
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      // fehlertolerant: ein Fehler in einem Bild darf die Animation nicht anhalten
      try { if (cv.clientWidth !== Math.round(W) || cv.clientHeight !== Math.round(H)) { size(); layout(); } step(dt); draw(now); }
      catch (e) { if (!frame.__err) { frame.__err = 1; console.warn('Datenkreis:', e); } }
      if (!calm) raf = requestAnimationFrame(frame);
    }
    io = new IntersectionObserver((es) => { vis = es.some((e) => e.isIntersecting); if (vis && !raf) { last = performance.now(); raf = requestAnimationFrame(frame); } });
    io.observe(cv); size(); layout();
    if (calm) { for (let i = 0; i < 60; i++) step(0.05); }
    raf = requestAnimationFrame(frame);
  }

  /* echte Ereignisse */
  if (window.J && J.on) J.on('orb', (s) => { if (s === 'think') pulse('jarvis', 2); });
  addEventListener('error', () => pulse('fehler'));
  const wrap = (name, k) => { if (typeof App === 'undefined') return; const o = App[name]; if (typeof o !== 'function') return; App[name] = function () { pulse(k); return o.apply(this, arguments); }; };
  wrap('saveJournal', 'journal'); wrap('saveSessions', 'journal'); wrap('renderStart', 'dash');
  return { mount, pulse };
})();
window.EdgeFlow = EdgeFlow;
