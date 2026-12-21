/* Systemzentrale im Edge Lab
   - EdgeSys.load(): Ampel aller Projekte vom Systemwächter (Repo Visual-Netz-, alle 3 Std. geprüft)
   - Fehlerprotokoll: fängt Fehler auf diesem Gerät ab (localStorage 'elr.errlog', höchstens 40), damit nichts still kaputtgeht
   - Jarvis kennt die Systemlage: Jarvis.persona() bekommt eine kurze Zeile dazu
   - Bewegung: Zahlen zählen hoch, Karten blenden gestaffelt ein, Jarvis-Orb schimmert beim Denken */
const EdgeSys = (() => {
  const URL_ = 'https://raw.githubusercontent.com/qvw8mrjzby-arch/Visual-Netz-/HEAD/system/status.json';
  const WORT = { ok: 'alles läuft', warnung: 'läuft, mit Warnungen', fehler: 'braucht Aufmerksamkeit', unbekannt: 'noch nicht geprüft', pausiert: 'pausiert', lokal: 'läuft lokal' };
  let cache = null, pending = null;
  async function load() {
    if (cache && Date.now() - cache.at < 10 * 60000) return cache.d;
    if (pending) return pending;
    pending = (async () => {
      try { const r = await fetch(URL_ + '?t=' + Math.floor(Date.now() / 600000), { cache: 'no-store' }); if (r.ok) cache = { at: Date.now(), d: await r.json() }; } catch { }
      pending = null; try { if (cache && window.JarvisBridge) JarvisBridge.schedule(1500); } catch { }
      return cache && cache.d;
    })();
    return pending;
  }
  /* ---------- Fehlerprotokoll ---------- */
  const KEY = 'elr.errlog';
  const errs = () => { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; } };
  function logErr(msg, where) {
    msg = String(msg || 'Unbekannter Fehler').slice(0, 300);
    if (/ResizeObserver loop|Script error\.?$|AbortError|Failed to fetch|NetworkError|Load failed/i.test(msg)) return;
    const L = errs(), t = Date.now(), last = L[L.length - 1];
    if (last && last.m === msg && t - last.t < 60000) { last.n = (last.n || 1) + 1; }
    else L.push({ t, m: msg, w: String(where || location.hash || '').slice(0, 120), v: (document.querySelector('meta[name="elr-build"]') || {}).content || '' });
    try { localStorage.setItem(KEY, JSON.stringify(L.slice(-40))); } catch { }
  }
  addEventListener('error', (e) => { if (e && e.message) logErr(e.message, (e.filename ? e.filename.split('/').pop() : '') + ':' + (e.lineno || '')); });
  addEventListener('unhandledrejection', (e) => { const r = e && e.reason; if (r && (r.code || r.status)) return; logErr(r && (r.message || r), 'Promise'); });
  const recent = (days = 7) => errs().filter((x) => Date.now() - x.t < days * 864e5);

  /* ---------- Jarvis kennt die Systemlage ---------- */
  function summary() {
    const S = cache && cache.d; const p = [];
    if (S && S.projekte) {
      const own = S.projekte.find((x) => x.id === 'edge-lab');
      p.push('Systemlage (Wächter, ' + new Date(S.erstellt).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) + '): insgesamt ' + (WORT[S.gesamt] || S.gesamt) + '.');
      if (own) p.push('Daten dieser App: ' + own.punkte.filter((x) => x.art === 'daten').map((x) => x.name + ' ' + x.text).join('; ') + '.');
      if ((S.hinweise || []).length) p.push('Hinweise: ' + S.hinweise.slice(0, 4).join('; ') + '.');
    }
    const e = recent(); if (e.length) p.push('Auf diesem Gerät ' + e.length + ' abgefangene Fehler in 7 Tagen, zuletzt: ' + e[e.length - 1].m + '.');
    return p.join(' ');
  }
  const hookPersona = () => {
    if (!window.Jarvis || !Jarvis.persona || Jarvis.persona.__sys) return;
    const orig = Jarvis.persona;
    Jarvis.persona = function () { const s = summary(); return orig.apply(this, arguments) + (s ? '\n' + s + ' Wenn der Nutzer nach dem System, den Daten oder Fehlern fragt, nutze genau diese Angaben; erwähne sie sonst nur, wenn Daten veraltet sind und das die Antwort betrifft.' : ''); };
    Jarvis.persona.__sys = true;
  };
  hookPersona(); load();

  /* ---------- Bewegung ---------- */
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  function countUp(root) {
    if (!root || calm()) return;
    root.querySelectorAll('.dz-v b').forEach((b) => {
      const txt = b.textContent, m = txt.match(/^([^\d-]*)(-?[\d.]+)(.*)$/); if (!m) return;
      const end = parseInt(m[2].replace(/\./g, ''), 10); if (!isFinite(end) || end < 2) return;
      const t0 = performance.now(), dur = 700 + Math.min(600, end * 4);
      const step = (now) => { const k = Math.min(1, (now - t0) / dur), v = Math.round(end * (1 - Math.pow(1 - k, 3))); b.textContent = m[1] + v.toLocaleString('de-DE') + m[3]; if (k < 1) requestAnimationFrame(step); else b.textContent = txt; };
      requestAnimationFrame(step);
    });
  }
  function enter(root) {
    if (!root || calm()) return;
    const items = [...root.querySelectorAll('.dz-actions > *, .dz-tile, .dz > .card, .dz-two > .card, .dz-prog, .dz-progress')];
    items.forEach((el, i) => { el.style.setProperty('--sys-i', Math.min(i, 14)); el.classList.add('sys-in'); });
  }
  function animate(root) { enter(root); countUp(root); }
  /* Jarvis-Orb: Denk-Schimmer */
  if (window.J && J.on) J.on('orb', (s) => { const f = document.getElementById('jvFab'); if (f) f.classList.toggle('sys-think', s === 'think'); });

  /* Sofort-Antwort für Systemfragen im Copilot (Markdown) */
  // nur eindeutige Statusfragen; „Erklär mir mein Trading-System“, „systematisch“, „Systemvoraussetzungen“ gehen an die KI
  const SYS_Q = [
    /\bsystem-?status\b/, /\bstatus (vom|des|deines|von deinem|von meinem) system/, /\bstatus der (app|daten)\b/,
    /\b(l(ä|ae)uft|funktioniert) (denn |eigentlich |gerade |noch )?alles\b/, /\b(l(ä|ae)uft|funktioniert) (das|dein) system\b/, /\bist (im system )?alles (ok|okay|gut|in ordnung)\b/, /^\s*alles (ok|okay|gut)\s*\??\s*$/,
    /\bwie (alt|aktuell|frisch) sind (die |deine |meine )?(daten|kurse|news)\b/, /\bdaten-?stand\b/,
    /\bfehler-?(protokoll|liste|log)\b/, /\b(gibt|gab) es (gerade |aktuell |heute )?(fehler|probleme) (im system|in der app|auf (dem|diesem) ger(ä|ae)t)\b/, /\b(gibt|gab) es (gerade |aktuell |heute )?(fehler|probleme)\s*\?*\s*$/,
    /\b(l(ä|ae)uft|funktioniert) die automatik\b/, /\bsystemlage\b/];
  const isSysQ = (t) => { t = String(t || '').toLowerCase(); return t.length < 160 && SYS_Q.some((r) => r.test(t)); };
  async function answer(t) {
    const S = await load(); const e = recent(); const z = [];
    if (!S || !S.projekte) z.push('Die Systemzentrale erreiche ich gerade nicht (kein Internet oder GitHub hängt).');
    else {
      const own = S.projekte.find((x) => x.id === 'edge-lab');
      const min = Math.round((Date.now() - Date.parse(S.erstellt)) / 60000);
      z.push('**System: ' + (WORT[S.gesamt] || S.gesamt) + '** · geprüft vor ' + (min < 90 ? min + ' Min.' : Math.round(min / 60) + ' Std.'));
      z.push(S.projekte.map((p) => '- ' + p.name + ': ' + (WORT[p.ampel] || p.ampel)).join('\n'));
      if (own) z.push('**Daten dieser App**\n' + own.punkte.filter((x) => x.art === 'daten').map((x) => '- ' + x.name + ': ' + x.text + (x.ampel !== 'ok' ? ' ⚠️' : '')).join('\n'));
      if ((S.hinweise || []).length) z.push('**Achtung**\n' + S.hinweise.slice(0, 4).map((h) => '- ' + h).join('\n'));
    }
    z.push(e.length ? '**Dieses Gerät:** ' + e.length + ' abgefangene Fehler in 7 Tagen, zuletzt „' + e[e.length - 1].m + '“. Details: Dashboard → System.' : '**Dieses Gerät:** keine Fehler in den letzten 7 Tagen.');
    return z.join('\n\n');
  }
  const cached = () => cache && cache.d;
  return { load, cached, summary, isSysQ, answer, errors: recent, clearErrors: () => { try { localStorage.removeItem(KEY); } catch { } }, animate, WORT };
})();
window.EdgeSys = EdgeSys;
