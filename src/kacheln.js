/* Geteilter Bildschirm (Dez 2026) – bis zu vier Bereiche gleichzeitig, wie die Kacheln im Jarvis-HUD.
   Strg-Klick, Mittelklick, das Plus in der Seitenleiste oder langes Drücken nimmt einen Bereich dazu, ein normaler Klick macht wieder eine Ansicht daraus.
   Alle Kacheln laufen in derselben App mit denselben Daten: Schließt im Chart ein Trade, steht er sofort im Journal daneben. Nichts wird doppelt geladen oder doppelt gespeichert.
   Braucht mindestens 861 px Breite (PC, iPad quer). Darunter bleibt alles bei einer Ansicht, die Teilung wird gemerkt und kommt zurück, sobald Platz ist. */
'use strict';
const Kacheln = (() => {
  const MAX = 4, KEY = 'elr.kacheln', HUD = /[?&]hud=1/.test(location.search);
  const mq = window.matchMedia('(min-width: 861px) and (min-height: 501px)');
  const Z = Object.assign({ list: [], fa: 0.5, fb: 0.5, hoch: false }, store.get(KEY, null) || {});
  const VORLAGEN = [
    ['Backtesten', ['charts', 'agenten', 'journal'], { fa: 0.62, fb: 0.5 }],
    ['Vorbereiten', ['briefing', 'news', 'edge'], { fa: 0.5, fb: 0.5 }],
    ['Strategie prüfen', ['labor', 'strategien'], { fa: 0.64 }],
    ['Auswerten', ['journal', 'stats', 'analyse', 'agenten'], { fa: 0.5, fb: 0.5 }]
  ];
  const kann = () => mq.matches && !HUD;
  const an = () => App.sicht.length > 1;
  const E = (id) => document.getElementById(id);
  const sec = (v) => E('view-' + v);
  const sauber = (l) => [...new Set((Array.isArray(l) ? l : []).filter((v) => VIEWS.includes(v)))].slice(0, MAX);
  const grenz = (x) => { x = +x; return isFinite(x) ? Math.max(0.2, Math.min(0.8, x)) : 0.5; };
  const name = (v) => { const s = sec(v); return v === 'start' ? 'Dashboard' : (s && s.getAttribute('aria-label')) || v; };
  const icon = (v) => { const s = document.querySelector('#mainNav a[data-view="' + v + '"] svg'); return s ? s.outerHTML : ''; };
  let erster = true, klick = { wo: null, t: 0 }, merke = Z.merke || null, rueck = false, wartet = null, griffe = [], ro = null, menu = null, malt = false, tFrisch = 0;

  const sichern = () => { if (an()) Z.list = App.sicht.slice(); else Z.list = []; Z.merke = merke; store.set(KEY, Z); };

  /* ---------- Welche Bereiche sind sichtbar, wenn v aufgerufen wird? ---------- */
  function plan(v) {
    const s = App.sicht;
    if (erster) { erster = false; const l = sauber(Z.list); if (l.length > 1) { if (kann() && l.includes(v)) return l; merke = l; rueck = true; } return [v]; }
    if (!kann()) return [v];
    if (s.length < 2) return [v];
    const frisch = Date.now() - klick.t < 1500 ? klick.wo : null;
    /* Menüpunkt = eine Ansicht. Nur beim Wechsel über die Reiter ganz oben (Dashboard, Jarvis) holt „Trading Terminal“ die Teilung zurück. */
    if (frisch === 'nav' || frisch === 'tab') { merke = s.slice(); rueck = frisch === 'tab'; return [v]; }
    if (s.includes(v)) return s;
    /* Link innerhalb einer Kachel öffnet in dieser Kachel, sonst in der aktiven */
    const o = s.includes(frisch) ? frisch : App.view;
    return s.map((x) => (x === o ? v : x));
  }
  function setz(l, v) {
    l = sauber(l); if (!l.length) return;
    if (!l.includes(v)) v = l[0];
    if (l.length < 2 && an()) merke = App.sicht.slice(); rueck = false;
    if (typeof Space !== 'undefined' && Space.open && !Space.leaving) Space.close();
    history.replaceState(null, '', '#' + v);
    UI.setViews(l, v);
    sichern(); zuMenu(true);
  }
  function dazu(v) {
    if (!VIEWS.includes(v)) return;
    if (!kann()) { App.toast(HUD ? 'Im HUD teilst du die Ansicht über die Reiter des HUD.' : 'Für zwei Ansichten nebeneinander ist hier zu wenig Platz. Das geht am PC oder am iPad im Querformat.'); return; }
    if (App.sicht.includes(v)) { raus(v); return; }
    if (App.sicht.length >= MAX) { App.toast('Vier Ansichten sind das Maximum. Schließ zuerst eine davon.', 'warn'); return; }
    setz(App.sicht.concat(v), v);
  }
  function raus(v) { if (!an()) return; const l = App.sicht.filter((x) => x !== v); setz(l, App.view === v ? l[0] : App.view); }
  function gross(v) { if (an()) setz([v], v); else if (merke) zurueck(); }
  function zurueck() { const l = sauber(merke); if (l.length > 1 && kann()) setz(l, l.includes(App.view) ? App.view : l[0]); }
  function fokus(v) {
    if (App.view === v || !App.sicht.includes(v)) return;
    UI.markActive(v);
    if (typeof J !== 'undefined') { if (J.updateTabs) J.updateTabs(v); if (J.live(v)) J.root = E('jt-' + v); }
    history.replaceState(null, '', '#' + v);
    vorn();
  }

  /* ---------- Aufteilung ---------- */
  const flaeche = (n) => {
    if (n === 2) return Z.hoch ? ['1/1/2/3', '2/1/3/3'] : ['1/1/3/2', '1/2/3/3'];
    if (n === 3) return Z.hoch ? ['1/1/2/3', '2/1/3/2', '2/2/3/3'] : ['1/1/3/2', '1/2/2/3', '2/2/3/3'];
    return ['1/1/2/2', '1/2/2/3', '2/1/3/2', '2/2/3/3'];
  };
  const teilt = () => { const n = App.sicht.length; return { x: n > 2 || !Z.hoch, y: n > 2 || Z.hoch }; };
  function raster() {
    const h = E('views'), t = teilt(), a = grenz(Z.fa), b = grenz(Z.fb);
    h.style.gridTemplateColumns = t.x ? `minmax(0,${a}fr) minmax(0,${1 - a}fr)` : 'minmax(0,1fr) 0px';
    h.style.gridTemplateRows = t.y ? `minmax(0,${b}fr) minmax(0,${1 - b}fr)` : 'minmax(0,1fr) 0px';
    h.style.columnGap = t.x ? '' : '0px'; h.style.rowGap = t.y ? '' : '0px';
  }
  function legen() {
    const h = E('views'), l = App.sicht, n = l.length, on = n > 1;
    document.body.classList.toggle('kk-an', on); h.classList.toggle('kk', on);
    for (const g of griffe) g.remove(); griffe = [];
    for (const k of [...h.querySelectorAll(':scope > .kk-kopf')]) if (!on || !l.includes(k.dataset.v)) k.remove();
    for (const v of VIEWS) { const s = sec(v); if (!on || !l.includes(v)) { s.style.gridArea = ''; s.classList.remove('kk-t', 'vorn'); } }
    const b = E('jvSplit'); if (b) { b.classList.toggle('on', on); b.setAttribute('aria-expanded', 'false'); }
    if (!on) { h.removeAttribute('style'); sec('charts').classList.remove('kk-schmal', 'kk-eng'); document.body.classList.remove('kk-ticket'); return; }
    raster();
    const F = flaeche(n);
    l.forEach((v, i) => { const s = sec(v), k = kopf(v); s.classList.add('kk-t'); s.style.gridArea = k.style.gridArea = F[i]; });
    vorn();
    requestAnimationFrame(setzGriffe);
  }
  function vorn() { if (!an()) return; for (const v of App.sicht) { const w = v === App.view; sec(v).classList.toggle('vorn', w); const k = document.querySelector('.kk-kopf[data-v="' + v + '"]'); if (k) k.classList.toggle('vorn', w); } }

  /* ---------- Kopfzeile je Kachel: Name, groß machen, schließen; ziehen tauscht den Platz ---------- */
  function kopf(v) {
    const h = E('views'); let k = h.querySelector(':scope > .kk-kopf[data-v="' + v + '"]'); if (k) return k;
    k = document.createElement('div'); k.className = 'kk-kopf'; k.dataset.v = v;
    k.innerHTML = `<div class="kk-n" title="Ziehen tauscht den Platz, Doppelklick macht groß">${icon(v)}<span>${esc(name(v))}</span></div>` +
      '<button type="button" data-k="g" title="Nur diese Ansicht" aria-label="Nur diese Ansicht zeigen"><svg viewBox="0 0 16 16"><path d="M9.5 2.5h4v4M13.5 2.5L9 7M6.5 13.5h-4v-4M2.5 13.5L7 9"/></svg></button>' +
      '<button type="button" data-k="x" title="Kachel schließen" aria-label="' + esc(name(v)) + ' schließen"><svg viewBox="0 0 16 16"><path d="M4 4l8 8M12 4l-8 8"/></svg></button>';
    k.addEventListener('pointerdown', (e) => { if (!e.target.closest('button')) fokus(v); });
    k.querySelector('[data-k="g"]').onclick = () => gross(v);
    k.querySelector('[data-k="x"]').onclick = () => raus(v);
    const n = k.querySelector('.kk-n'); n.ondblclick = () => gross(v);
    n.addEventListener('pointerdown', (e) => {
      if (e.button) return; const x0 = e.clientX, y0 = e.clientY; let zieht = false, ziel = null;
      const unter = (ev) => { for (const w of App.sicht) { const r = sec(w).getBoundingClientRect(); if (ev.clientX >= r.left && ev.clientX <= r.right && ev.clientY >= r.top - 40 && ev.clientY <= r.bottom) return w; } return null; };
      const zug = (ev) => {
        if (!zieht && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 8) return;
        if (!zieht) { zieht = true; try { n.setPointerCapture(e.pointerId); } catch (_) { /* egal */ } document.body.classList.add('kk-zug'); k.classList.add('zieht'); }
        const w = unter(ev); if (w === ziel) return;
        if (ziel) sec(ziel).classList.remove('ziel'); ziel = w !== v ? w : null; if (ziel) sec(ziel).classList.add('ziel');
      };
      const los = (ev) => {
        removeEventListener('pointermove', zug); removeEventListener('pointerup', los); removeEventListener('pointercancel', los);
        document.body.classList.remove('kk-zug'); k.classList.remove('zieht'); if (ziel) sec(ziel).classList.remove('ziel');
        if (zieht && ziel && ev.type === 'pointerup') { App.sicht = App.sicht.map((x) => (x === v ? ziel : x === ziel ? v : x)); legen(); sichern(); }
      };
      addEventListener('pointermove', zug); addEventListener('pointerup', los); addEventListener('pointercancel', los);
    });
    h.appendChild(k); return k;
  }

  /* ---------- Trennlinien ---------- */
  function setzGriffe() {
    for (const g of griffe) g.remove(); griffe = []; if (!an()) return;
    const h = E('views'), r = h.getBoundingClientRect(), l = App.sicht, n = l.length, t = teilt(); if (!r.width) return;
    const box = (v) => { const a = document.querySelector('.kk-kopf[data-v="' + v + '"]').getBoundingClientRect(), b = sec(v).getBoundingClientRect(); return { left: b.left - r.left, right: b.right - r.left, top: a.top - r.top, bottom: b.bottom - r.top }; };
    const A = box(l[0]), L = box(l[n - 1]), mach = (achse, stil, wert) => {
      const g = document.createElement('div'); g.className = 'kk-griff ' + achse; Object.assign(g.style, stil);
      g.tabIndex = 0; g.setAttribute('role', 'separator'); g.setAttribute('aria-orientation', achse === 'x' ? 'vertical' : 'horizontal'); g.setAttribute('aria-label', 'Größe der Kacheln ändern'); g.setAttribute('aria-valuenow', Math.round(Z[wert] * 100));
      const fertig = () => { sichern(); setzGriffe(); App.requestRender(); };
      g.addEventListener('keydown', (e) => { const d = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.key]; if (!d) return; e.preventDefault(); e.stopPropagation(); Z[wert] = grenz(Z[wert] + d * 0.02); raster(); fertig(); const q = griffe.find((x) => x.classList.contains(achse)); if (q) q.focus(); });
      g.ondblclick = () => { Z[wert] = 0.5; raster(); fertig(); };
      g.addEventListener('pointerdown', (e) => {
        e.preventDefault(); try { g.setPointerCapture(e.pointerId); } catch (_) { /* egal */ } g.classList.add('zieht'); document.body.classList.add('kk-zug');
        const zug = (ev) => { const R = h.getBoundingClientRect(); Z[wert] = grenz(achse === 'x' ? (ev.clientX - R.left) / R.width : (ev.clientY - R.top) / R.height); raster(); const B = box(l[0]); if (achse === 'x') g.style.left = B.right + 'px'; else g.style.top = (n === 3 && !Z.hoch ? box(l[1]).bottom : B.bottom) + 'px'; };
        const los = () => { removeEventListener('pointermove', zug); removeEventListener('pointerup', los); removeEventListener('pointercancel', los); document.body.classList.remove('kk-zug'); fertig(); };
        addEventListener('pointermove', zug); addEventListener('pointerup', los); addEventListener('pointercancel', los);
      });
      h.appendChild(g); griffe.push(g);
    };
    if (t.x) { const oben = n === 3 && Z.hoch ? box(l[1]) : A, y0 = oben.top; mach('x', { left: (n === 3 && Z.hoch ? oben.right : A.right) + 'px', top: y0 + 'px', height: (L.bottom - y0) + 'px' }, 'fa'); }
    if (t.y) { const li = n === 3 && !Z.hoch ? box(l[1]) : A; mach('y', { top: li.bottom + 'px', left: li.left + 'px', width: (L.right - li.left) + 'px' }, 'fb'); }
  }

  /* ---------- Nachbar-Kacheln aktuell halten: neuer Trade, neue Notiz, neue Strategie ---------- */
  const FOLGT = ['journal', 'stats', 'start', 'analyse', 'backtests', 'strategien', 'pass', 'shop', 'risk'];
  const tippt = (s) => { const a = document.activeElement; return !!(a && s.contains(a) && a.matches('input:not([type=checkbox]):not([type=radio]):not([type=range]), textarea, select, [contenteditable]')); };
  function frisch() {
    if (malt) return;
    if (typeof J !== 'undefined') J.emit('daten');
    if (!an()) return;
    clearTimeout(tFrisch);
    tFrisch = setTimeout(() => {
      let offen = false; malt = true;
      try {
        for (const v of App.sicht) {
          if (!FOLGT.includes(v)) continue;
          const s = sec(v); if (tippt(s) || (v === 'risk' && s.dataset.tipp)) { offen = true; continue; }
          const y = s.scrollTop; if (v === 'risk') J.again(v); else UI.renderView(v); s.scrollTop = y;
        }
      } catch (e) { console.error(e); } finally { malt = false; }
      if (offen) document.addEventListener('focusout', () => setTimeout(frisch, 50), { once: true });
    }, 300);
  }

  /* ---------- Menü „Teilen“ ---------- */
  const mini = (n, hoch) => { const R = { 1: [[0, 0, 20, 14]], 2: hoch ? [[0, 0, 20, 6], [0, 8, 20, 6]] : [[0, 0, 9, 14], [11, 0, 9, 14]], 3: hoch ? [[0, 0, 20, 6], [0, 8, 9, 6], [11, 8, 9, 6]] : [[0, 0, 9, 14], [11, 0, 9, 6], [11, 8, 9, 6]], 4: [[0, 0, 9, 6], [11, 0, 9, 6], [0, 8, 9, 6], [11, 8, 9, 6]] }[Math.min(4, n)]; return '<svg class="kk-mini" viewBox="-1 -1 22 16">' + R.map((q) => `<rect x="${q[0]}" y="${q[1]}" width="${q[2]}" height="${q[3]}" rx="1.6"/>`).join('') + '</svg>'; };
  function menuHtml() {
    const s = App.sicht, eig = (typeof J !== 'undefined' && J.S.flaechen) || [], namen = (l) => l.map(name).join(', ');
    const zeile = (art, i, t, l, hoch, weg) => `<div class="kk-v"><button type="button" data-${art}="${i}">${mini(l.length, hoch)}<span><b>${esc(t)}</b><small>${esc(namen(l))}</small></span></button>${weg ? `<button type="button" class="kk-weg" data-weg="${i}" aria-label="${esc(t)} löschen">✕</button>` : ''}</div>`;
    let h = '<div class="kk-mh"><b>Bildschirm teilen</b><span>' + (an() ? s.length + ' von ' + MAX + ' offen' : 'bis zu ' + MAX + ' Ansichten') + '</span></div>';
    if (an()) h += '<div class="kk-zeile">' + (s.length < 4 ? '<button type="button" class="btn sm" data-dreh>' + mini(s.length, !Z.hoch) + (Z.hoch ? 'Nebeneinander' : 'Übereinander') + '</button>' : '') + '<button type="button" class="btn sm" data-merken>Anordnung speichern</button><button type="button" class="btn sm" data-eins>Nur eine Ansicht</button></div><form class="kk-form" hidden><input maxlength="28" placeholder="Name, z. B. NY-Open" aria-label="Name der Anordnung"><button class="btn sm primary">Speichern</button></form>';
    else if (merke && sauber(merke).length > 1) h += '<div class="kk-vs">' + zeile('zurueck', 0, 'Letzte Teilung', sauber(merke), Z.hoch) + '</div>';
    if (eig.length) h += '<h5>Deine Anordnungen</h5><div class="kk-vs">' + eig.map((q, i) => zeile('eigen', i, q.n, sauber(q.l), q.hoch, true)).join('') + '</div>';
    h += '<h5>Vorschläge</h5><div class="kk-vs">' + VORLAGEN.map((q, i) => zeile('vorlage', i, q[0], q[1], false)).join('') + '</div><h5>Ansichten an und aus</h5><div class="kk-ls">';
    for (const [g, l] of (typeof J !== 'undefined' && J.NAV_ALL) || []) { const q = l.filter((x) => VIEWS.includes(x[0])); if (q.length) h += '<div><small>' + esc(g) + '</small>' + q.map(([v, n]) => `<button type="button" data-an="${v}" aria-pressed="${s.includes(v)}">${esc(n)}</button>`).join('') + '</div>'; }
    return h + '</div><p class="kk-hilfe">' + (matchMedia('(pointer: coarse)').matches ? 'Schneller: in der Seitenleiste länger auf einen Eintrag drücken.' : 'Schneller: Strg-Klick in der Seitenleiste. Alt + 1 bis 4 springt zwischen den Kacheln, Alt + Eingabe macht eine groß.') + '</p>';
  }
  function aufMenu() {
    if (!kann()) { dazu('charts'); return; }
    if (typeof J !== 'undefined') J.refreshState();
    if (!menu) { menu = document.createElement('div'); menu.id = 'kkMenu'; menu.setAttribute('role', 'dialog'); menu.setAttribute('aria-label', 'Bildschirm teilen'); document.body.appendChild(menu); menu.addEventListener('click', tippMenu); menu.addEventListener('submit', speichern); }
    menu.innerHTML = menuHtml(); menu.hidden = false; const b = E('jvSplit'); b.setAttribute('aria-expanded', 'true');
    const r = b.getBoundingClientRect(); menu.style.top = (r.bottom + 8) + 'px'; menu.style.right = Math.max(12, innerWidth - r.right) + 'px'; menu.style.maxHeight = (innerHeight - r.bottom - 20) + 'px';
  }
  function zuMenu(nurNeu) { if (!menu || menu.hidden) return; if (nurNeu) { const y = menu.scrollTop; menu.innerHTML = menuHtml(); menu.scrollTop = y; return; } menu.hidden = true; const b = E('jvSplit'); if (b) b.setAttribute('aria-expanded', 'false'); }
  function tippMenu(e) {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset, eig = J.S.flaechen;
    if (d.an) { if (App.sicht.length === 1 && App.sicht[0] === d.an) return; dazu(d.an); }
    else if ('dreh' in d) { Z.hoch = !Z.hoch; legen(); sichern(); zuMenu(true); }
    else if ('eins' in d) { setz([App.view], App.view); zuMenu(); }
    else if ('merken' in d) { const f = menu.querySelector('.kk-form'); f.hidden = !f.hidden; if (!f.hidden) f.querySelector('input').focus(); }
    else if (d.weg != null) { eig.splice(+d.weg, 1); J.store.save('flaechen'); zuMenu(true); }
    else {
      const q = d.vorlage != null ? { l: VORLAGEN[+d.vorlage][1], ...VORLAGEN[+d.vorlage][2], hoch: false } : d.eigen != null ? eig[+d.eigen] : d.zurueck != null ? { l: merke } : null; if (!q) return;
      if (q.fa) Z.fa = grenz(q.fa); if (q.fb) Z.fb = grenz(q.fb); if (q.hoch != null) Z.hoch = !!q.hoch;
      const l = sauber(q.l); zuMenu(); setz(l, l.includes(App.view) ? App.view : l[0]);
    }
  }
  function speichern(e) {
    e.preventDefault(); const n = menu.querySelector('.kk-form input').value.trim(); if (!n || !an()) return; const eig = J.S.flaechen, neu = { n, l: App.sicht.slice(), fa: Z.fa, fb: Z.fb, hoch: Z.hoch }, i = eig.findIndex((q) => q.n === n);
    if (i >= 0) eig[i] = neu; else eig.push(neu); if (eig.length > 12) eig.shift(); J.store.save('flaechen'); zuMenu(true); App.toast('Anordnung „' + n + '“ gespeichert.', 'good');
  }

  /* ---------- Bedienung ---------- */
  function init() {
    if (HUD) return;
    const tabs = E('jvTabs'), vor = E('jvSearch') || E('jvMode');
    if (tabs && vor && !E('jvSplit')) { const b = document.createElement('button'); b.type = 'button'; b.id = 'jvSplit'; b.className = 'jvt-mode jvt-search'; b.title = 'Bildschirm teilen: mehrere Ansichten gleichzeitig'; b.setAttribute('aria-label', 'Bildschirm teilen'); b.setAttribute('aria-haspopup', 'dialog'); b.setAttribute('aria-expanded', 'false'); b.innerHTML = '<svg viewBox="0 0 24 24"><rect x="3.5" y="4.5" width="17" height="15" rx="3"/><path d="M12 4.5v15"/></svg><span>Teilen</span>'; b.onclick = () => (menu && !menu.hidden ? zuMenu() : aufMenu()); vor.parentNode.insertBefore(b, vor); }
    document.addEventListener('pointerdown', (e) => { if (menu && !menu.hidden && !e.target.closest('#kkMenu') && !e.target.closest('#jvSplit')) zuMenu(); }, true);
    /* Seitenleiste: Plus je Eintrag, Strg-/Mittelklick, langes Drücken */
    const nav = E('mainNav');
    for (const a of nav.querySelectorAll('a[data-view]')) if (VIEWS.includes(a.dataset.view)) { const p = document.createElement('i'); p.className = 'kk-plus'; p.title = 'Daneben öffnen (Strg-Klick)'; p.setAttribute('aria-hidden', 'true'); a.appendChild(p); }
    let lang = 0, langWar = false;
    nav.addEventListener('click', (e) => {
      const a = e.target.closest('a[data-view]'); if (!a) return; const v = a.dataset.view;
      if (langWar) { langWar = false; e.preventDefault(); e.stopPropagation(); return; }
      if (VIEWS.includes(v) && kann() && (e.ctrlKey || e.metaKey || e.target.closest('.kk-plus'))) { e.preventDefault(); e.stopPropagation(); dazu(v); return; }
      if (e.ctrlKey || e.metaKey || e.shiftKey) return;
      klick = { wo: 'nav', t: Date.now() };
      if (an() && location.hash === '#' + v) { e.preventDefault(); setz([v], v); }
    }, true);
    nav.addEventListener('auxclick', (e) => { const a = e.target.closest('a[data-view]'); if (e.button === 1 && a && VIEWS.includes(a.dataset.view) && kann()) { e.preventDefault(); dazu(a.dataset.view); } }, true);
    nav.addEventListener('pointerdown', (e) => {
      if (e.button === 1 && kann()) e.preventDefault();
      langWar = false; clearTimeout(lang); const a = e.target.closest('a[data-view]'); if (!a || e.pointerType === 'mouse' || !kann() || !VIEWS.includes(a.dataset.view)) return;
      const x = e.clientX, y = e.clientY, weg = () => { clearTimeout(lang); removeEventListener('pointerup', weg); removeEventListener('pointercancel', weg); removeEventListener('pointermove', zug); }, zug = (ev) => { if (Math.hypot(ev.clientX - x, ev.clientY - y) > 10) weg(); };
      lang = setTimeout(() => { langWar = true; dazu(a.dataset.view); weg(); }, 480);
      addEventListener('pointerup', weg); addEventListener('pointercancel', weg); addEventListener('pointermove', zug);
    });
    nav.addEventListener('contextmenu', (e) => { if (langWar || matchMedia('(pointer: coarse)').matches) e.preventDefault(); });
    if (tabs) tabs.addEventListener('click', (e) => {
      const a = e.target.closest('a[data-tab]'); if (!a) return;
      if (a.dataset.tab === 'term') { const imUni = typeof Space !== 'undefined' && Space.open; if (!an() && rueck && merke && kann() && !imUni) { e.preventDefault(); zurueck(); } else if (an() && !imUni) e.preventDefault(); return; }
      klick = { wo: 'tab', t: Date.now() };
      const v = a.getAttribute('href').slice(1); if (an() && App.view === v) { e.preventDefault(); setz([v], v); rueck = true; }
    }, true);
    document.querySelector('header.top .brand')?.addEventListener('click', () => { klick = { wo: 'tab', t: Date.now() }; }, true);
    /* In welcher Kachel wurde geklickt? */
    const host = E('views');
    const woher = (e) => { if (!an()) return; const s = e.target.closest && e.target.closest('#views > .view'); if (!s) return; const v = s.id.slice(5); if (e.type === 'click') klick = { wo: v, t: Date.now() }; else fokus(v); };
    host.addEventListener('pointerdown', woher, true); host.addEventListener('focusin', woher); host.addEventListener('click', woher, true);
    document.addEventListener('click', (e) => { if (an() && e.target.closest('.modal, #jtmodal, #palette')) klick = { wo: App.view, t: Date.now() }; }, true);
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && menu && !menu.hidden) { zuMenu(); E('jvSplit').focus(); return; }
      if (!e.altKey || e.ctrlKey || e.metaKey || !kann()) return;
      const m = /^Digit([1-4])$/.exec(e.code); if (m && an() && App.sicht[m[1] - 1]) { e.preventDefault(); const v = App.sicht[m[1] - 1]; fokus(v); if (document.activeElement) document.activeElement.blur(); }
      else if (e.key === 'Enter' && (an() || merke)) { e.preventDefault(); gross(App.view); }
    });
    sec('risk').addEventListener('input', (e) => { if (/^r[ltpsr]$/.test(e.target.id)) sec('risk').dataset.tipp = '1'; });
    sec('risk').addEventListener('click', (e) => { if (e.target.closest('#rsave')) delete sec('risk').dataset.tipp; }, true);
    /* Order-Ticket im schmalen Chart: einklappbar über einen Knopf in der Replay-Leiste */
    const bar = E('replayBar'), t = document.createElement('div'); t.className = 'grp kk-handel';
    t.innerHTML = '<button type="button" class="btn sm act-only kk-buy" title="Kaufen mit den Werten aus dem Ticket (B)">Kaufen</button><button type="button" class="btn sm act-only kk-sell" title="Verkaufen mit den Werten aus dem Ticket (S)">Verkaufen</button><button type="button" class="btn sm" id="kkTicket" aria-expanded="false" aria-controls="side">Ticket</button>';
    bar.appendChild(t);
    t.querySelector('.kk-buy').onclick = () => UI.submit(1); t.querySelector('.kk-sell').onclick = () => UI.submit(-1);
    E('kkTicket').onclick = () => { const on = document.body.classList.toggle('kk-ticket'); E('kkTicket').setAttribute('aria-expanded', String(on)); };
    ro = new ResizeObserver((x) => { if (!an()) return; const r = x[0].contentRect, s = sec('charts'); s.classList.toggle('kk-schmal', r.width < 980); s.classList.toggle('kk-eng', r.width < 700 && r.height > r.width * 0.7); if (r.width >= 980) document.body.classList.remove('kk-ticket'); });
    ro.observe(sec('charts'));
    addEventListener('resize', () => { if (an()) requestAnimationFrame(setzGriffe); });
    /* iPad gedreht oder Fenster schmal gezogen: Teilung parken und später zurückholen */
    const wechsel = () => {
      if (!kann() && an()) { wartet = App.sicht.slice(); const v = App.view; UI.setViews([v], v); zuMenu(); }
      else if (kann() && wartet) { const l = wartet; wartet = null; if (l.includes(App.view)) UI.setViews(l, App.view); }
    };
    mq.addEventListener ? mq.addEventListener('change', wechsel) : mq.addListener(wechsel);
    for (const k of ['saveJournal', 'saveSessions', 'saveStrategies']) { const f = App[k]; App[k] = function (...a) { const r = f.apply(this, a); frisch(); return r; }; }
  }
  /* nach jedem Bereichswechsel über die Adresse merken */
  const nach = () => { if (kann()) sichern(); };
  return { init, plan, legen: () => { legen(); nach(); }, dazu, raus, gross, zurueck, setz, fokus, an, kann, frisch, VORLAGEN, Z };
})();
