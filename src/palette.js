/* Befehlspalette (Dez 2026): Strg+K / ⌘K oder Lupe oben – zu jeder Seite, Aktie, Handbuch-Kapitel und Aktion springen.
   Letzte Einträge zuerst (localStorage 'elr.pal'), alles lokal, nichts wird gesendet. */
'use strict';
const Palette = (() => {
  let box = null, list = [], sel = 0, stocks = null, open = false;
  const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ß/g, 'ss');
  const recent = () => { try { return JSON.parse(localStorage.getItem('elr.pal') || '[]'); } catch { return []; } };
  const remember = id => { try { localStorage.setItem('elr.pal', JSON.stringify([id].concat(recent().filter(x => x !== id)).slice(0, 8))); } catch { } };
  const nav = h => { if (location.hash === h) { try { const v = h.slice(1); if (typeof J !== 'undefined' && J.V[v]) J.again(v); } catch { } } else location.hash = h; };
  // Unterseite eines Bereichs öffnen (Tab vorher im Zustand setzen, dann neu zeichnen)
  const sub = (view, key, tab, extra) => () => { try { J.S[key] = J.S[key] || {}; J.S[key].tab = tab; Object.assign(J.S[key], extra || {}); J.store.save(key); } catch { } if (J.live(view)) J.hide(view); if (location.hash === '#' + view) J.show(view); else location.hash = '#' + view; };
  const later = (h, f, ms = 700) => () => { nav(h); setTimeout(() => { try { f(); } catch { } }, ms); };

  const items = () => {
    const L = [];
    const NAV = (typeof J !== 'undefined' && J.NAV_ALL) || [];
    for (const [grp, pages] of NAV) for (const [v, n] of pages) L.push({ id: 'p:' + v, t: n, g: 'Seite', k: grp, run: () => nav('#' + v) });
    L.push({ id: 'p:brain', t: 'Universum (Second Brain)', g: 'Seite', k: 'schwarzes Loch Wissen Leben', run: () => nav('#brain') });
    const A = [
      ['a:new', 'Neue Backtest-Session starten', 'replay zufälliger tag üben', later('#backtests', () => NewSess.open())],
      ['a:resume', 'Letzte Session fortsetzen', 'weitermachen replay', later('#charts', () => Start.resume())],
      ['a:mode', 'Hell / Dunkel umschalten', 'design dark light modus theme', () => { if (typeof Mode !== 'undefined') Mode.set(!Mode.on()); }],
      ['a:lab', 'Strategie automatisch testen', 'labor backtest orb sweep ifvg vwap regeln', () => nav('#labor')],
      ['a:team', 'Agenten-Team: was soll ich als Nächstes tun?', 'agenten hinweise muster fehler trainer jarvis', () => nav('#agenten')],
      ['a:jagd', 'Strategie-Jäger starten', 'agenten suche varianten backtest automatisch', later('#agenten', () => { const b = document.getElementById('agJagd'); if (b) b.scrollIntoView({ behavior: 'smooth' }); })],
      ['a:split', 'Bildschirm teilen', 'kacheln tabs gleichzeitig nebeneinander fenster', () => { const b = document.getElementById('jvSplit'); if (b) b.click(); }],
      ['a:rat', 'Trade-Rat fragen', 'agenten swing trade wahrscheinlich einstieg stop ziel', () => nav('#rat')],
      ['a:pos', 'Positionsgröße berechnen', 'kontrakte lots risiko stop rechner', sub('rechner', 'rechner', 'pos')],
      ['a:ev', 'Erwartungswert & Breakeven-Trefferquote', 'kelly profit faktor rechner', sub('rechner', 'rechner', 'ev')],
      ['a:ser', 'Verlustserien berechnen', 'pechstraehne drawdown wahrscheinlichkeit', sub('rechner', 'rechner', 'ser')],
      ['a:piv', 'Pivot-Punkte & Fibonacci', 'level vortag retracement extension', sub('rechner', 'rechner', 'piv')],
      ['a:spec', 'Kontrakt-Spezifikationen (Tick-Werte)', 'nq es mnq mes punktwert tick', sub('rechner', 'rechner', 'spec')],
      ['a:scr', 'Aktien-Screener', 'aktien filter guenstig qualitaet dividende', sub('aktie', 'aktie', 'sc')],
      ['a:wl', 'Aktien-Watchlist & Kaufzonen', 'merken kaufzone limit', sub('aktie', 'aktie', 'wl')],
      ['a:cmp', 'Aktien vergleichen', 'vergleich nebeneinander', sub('aktie', 'aktie', 'vg')],
      ['a:brief', 'Morning Briefing', 'heute markt plan', () => nav('#briefing')],
    ];
    for (const [id, t, k, run] of A) L.push({ id, t, g: 'Aktion', k, run });
    try { for (const c of (typeof HB !== 'undefined' ? HB : [])) { L.push({ id: 'h:' + c.id, t: c.titel, g: 'Handbuch', k: c.kurz || '', run: () => nav('#handbuch-' + c.id) }); for (const a of c.abschnitte || []) if (a.id && a.titel) L.push({ id: 'h:' + a.id, t: a.titel, g: 'Handbuch · ' + c.titel, k: '', run: () => nav('#handbuch-' + a.id), minor: 1 }); } } catch { }
    for (const [s, n] of stocks || []) L.push({ id: 's:' + s, t: n + ' (' + s + ')', g: 'Aktie', k: s + ' aktie analyse', run: sub('aktie', 'aktie', 'an', { sym: s }), minor: 1 });
    return L;
  };
  const score = (it, q) => {
    if (!q) return it.minor ? -1 : 1;
    const hay = norm(it.t + ' ' + it.k + ' ' + it.g), tt = norm(it.t), toks = norm(q).split(/\s+/).filter(Boolean);
    if (!toks.every(w => hay.includes(w))) return -1;
    let s = 10; if (tt.startsWith(toks[0])) s += 30; else if (tt.split(/[\s(·-]+/).some(w => w.startsWith(toks[0]))) s += 18;
    if (it.g === 'Seite') s += 6; if (it.g === 'Aktion') s += 4; if (it.minor) s -= 4;
    if (it.id.startsWith('s:') && norm(it.id.slice(2)) === norm(q)) s += 60;
    return s;
  };
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const draw = () => {
    const q = box.querySelector('input').value.trim(), all = items(), rec = recent();
    let L = all.map(it => ({ it, s: score(it, q) + (rec.includes(it.id) ? 25 - rec.indexOf(it.id) * 2 : 0) })).filter(x => x.s >= 0).sort((a, b) => b.s - a.s).slice(0, q ? 40 : 14).map(x => x.it);
    if (q.length > 2) L.push({ id: 'jv', t: `Jarvis fragen: „${q}“`, g: 'Jarvis', k: '', run: () => { nav('#copilot'); setTimeout(() => { const i = document.getElementById('jin'), f = document.getElementById('jf'); if (i && f) { i.value = q; f.requestSubmit ? f.requestSubmit() : f.dispatchEvent(new Event('submit', { cancelable: true })); } }, 800); } });
    list = L; sel = Math.min(sel, Math.max(0, L.length - 1));
    const ul = box.querySelector('.pal-list');
    ul.innerHTML = L.length ? L.map((it, i) => `<li class="${i === sel ? 'on' : ''}" data-i="${i}" role="option" aria-selected="${i === sel}"><span class="pal-g">${esc(it.g)}</span><b>${esc(it.t)}</b>${rec.includes(it.id) && !q ? '<em>zuletzt</em>' : ''}</li>`).join('') : '<li class="pal-none">Nichts gefunden</li>';
    ul.querySelectorAll('li[data-i]').forEach(li => { li.onmousemove = () => { if (sel !== +li.dataset.i) { sel = +li.dataset.i; mark(); } }; li.onclick = () => run(+li.dataset.i); });
  };
  const mark = () => box.querySelectorAll('li[data-i]').forEach(li => { const on = +li.dataset.i === sel; li.classList.toggle('on', on); li.setAttribute('aria-selected', on); if (on) li.scrollIntoView({ block: 'nearest' }); });
  const run = i => { const it = list[i]; if (!it) return; close(); remember(it.id); try { it.run(); } catch (e) { console.error(e); } };
  const show = () => {
    if (!box) {
      box = document.createElement('div'); box.id = 'palette'; box.hidden = true;
      box.innerHTML = `<div class="pal-bg"></div><div class="pal-box" role="dialog" aria-label="Suchen und springen"><div class="pal-in"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.6-3.6"/></svg><input placeholder="Seite, Aktie, Rechner, Handbuch … oder Jarvis fragen" autocomplete="off" spellcheck="false" aria-label="Suche"><kbd>esc</kbd></div><ul class="pal-list" role="listbox"></ul><div class="pal-ft"><span><kbd>↑</kbd><kbd>↓</kbd> wählen</span><span><kbd>↵</kbd> öffnen</span><span><kbd>Strg</kbd><kbd>K</kbd> überall</span></div></div>`;
      document.body.appendChild(box);
      box.querySelector('.pal-bg').onclick = close;
      const inp = box.querySelector('input'); inp.oninput = () => { sel = 0; draw(); };
    }
    if (!stocks && typeof J !== 'undefined' && J.getJSON) J.getJSON('fund/index.json', 6).then(I => { stocks = (I.list || []).map(r => [r[0], r[1]]); if (open) draw(); }).catch(() => { stocks = []; });
    open = true; box.hidden = false; document.body.classList.add('pal-open');
    const inp = box.querySelector('input'); inp.value = ''; sel = 0; draw(); setTimeout(() => inp.focus(), 0);
  };
  const close = () => { if (!box) return; open = false; box.hidden = true; document.body.classList.remove('pal-open'); };
  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && (e.key === 'k' || e.key === 'K')) { e.preventDefault(); e.stopPropagation(); open ? close() : show(); return; }
    if (!open) return;
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); e.stopPropagation(); sel = Math.min(list.length - 1, sel + 1); mark(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); e.stopPropagation(); sel = Math.max(0, sel - 1); mark(); }
    else if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); const it = list[sel]; if ((e.ctrlKey || e.metaKey) && it && /^p:/.test(it.id) && it.id !== 'p:brain') { close(); remember(it.id); if (!App.sicht.includes(it.id.slice(2))) Kacheln.dazu(it.id.slice(2)); } else run(sel); }
    else e.stopPropagation();
  }, true);
  // Lupe in der Jarvis-Leiste oben
  const addBtn = () => {
    const m = document.getElementById('jvMode'); if (!m || document.getElementById('jvSearch')) return !!m;
    const b = document.createElement('button'); b.type = 'button'; b.id = 'jvSearch'; b.className = 'jvt-mode jvt-search'; b.title = 'Suchen & springen (Strg+K)'; b.setAttribute('aria-label', 'Suchen und springen');
    b.innerHTML = '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.6-3.6"/></svg><span>Suchen</span><kbd>' + (/Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Strg') + ' K</kbd>';
    b.onclick = show; m.parentNode.insertBefore(b, m); return true;
  };
  if (!addBtn()) { let n = 0; const iv = setInterval(() => { if (addBtn() || ++n > 40) clearInterval(iv); }, 500); }
  return { show, close, items };
})();
