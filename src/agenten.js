/* Agenten-Team (Dez 2026) – Seite #agenten: Elf Agenten mit je einer klaren Aufgabe (dazu Aufpasser und Jäger) lesen dein Journal, prüfen sich gegenseitig und sagen, was als Nächstes dran ist.
   Rechenkern: agenten-core.js (getestet mit test-agenten.js). Alles läuft auf deinem Gerät, ohne KI-Key. Jarvis kann die Ergebnisse zusätzlich in Worte fassen, wenn ein Key da ist.
   Muster-Sucher → Gegenredner → Trainer → Chef ist eine echte Kette: Was der Gegenredner umwirft, landet nicht bei „Als Nächstes“.
   Aufpasser: beobachtet das laufende Replay, sieht nur den Stand bis zur aktuellen Kerze. Jäger: sucht im Hintergrund mit dem Labor-Rechenkern in einem eigenen Arbeiter. */
'use strict';
{
  const { esc, num } = J;
  const C = AgCore, HUD = /[?&]hud=1/.test(location.search);
  const r2 = (v, d = 2) => (v > 0 ? '+' : v < 0 ? '−' : '') + num(Math.abs(v), d), R = (v, d) => r2(v, d) + 'R', cls = (v) => (v > 0 ? 'up' : v < 0 ? 'dn' : '');
  const TEAM = [
    ['zahlen', 'Statistiker', 'Hast du gerade einen Vorteil oder ist es noch Zufall?'],
    ['muster', 'Muster-Sucher', 'Vergleicht Uhrzeit, Wochentag, Markt, Richtung und mehr'],
    ['kritik', 'Gegenredner', 'Versucht jedes Muster umzuwerfen'],
    ['ausstieg', 'Ausstiegs-Prüfer', 'Hätte ein anderes Ziel mehr gebracht?'],
    ['risiko', 'Risiko-Prüfer', 'Stops, Größe und normaler Rückschlag'],
    ['disziplin', 'Disziplin', 'Checkliste, Notizen, Strategie-Angabe'],
    ['strategie', 'Strategie-Vergleich', 'Welche Regel trägt, welche kostet?'],
    ['trainer', 'Trainer', 'Welche Session bringt dir jetzt am meisten?'],
    ['fehler', 'Fehler-Finder', 'Teuerstes Verhalten aus der Analyse'],
    ['termine', 'Termin-Wächter', 'Nächste wichtige Zahlen im echten Markt'],
    ['daten', 'Daten-Wächter', 'Sind Kurse und Verzeichnis aktuell?']
  ];
  const teile = (t) => { try { const p = Core.localParts(t.entryT, App.settings.tz), blind = App.isBlind() && t.replay === App.replay.id; return { h: p.h, wd: blind ? null : p.wd }; } catch (e) { return null; } };
  const eigene = () => App.ownJournal().filter((j) => j.status === 'closed' || j.status == null);
  const zeigen = (ids, was) => ({ l: ids.length === 1 ? 'Trade ansehen' : ids.length + ' Trades ansehen', f: () => UI.showTradeIds(ids, was) });
  const pause = () => new Promise((r) => setTimeout(r, 0));

  /* Session-Dialog mit Strategie und Markt vorbereiten – gestartet wird erst, wenn du auf Start drückst */
  const session = (strat, sym) => { const S = App.settings.newSess, a = 'ar:' + sym; if (strat) App.settings.ticket.setup = strat; if (sym && J.laborMk.some((m) => m[0] === sym)) S.market = a; App.saveSettings(); App.renderStratSelects(); UI.fillTicket(); NewSess.open(); };
  const zuLabor = (cfg, name, markt, sess) => { J.refreshState(); const st = J.S.labor; if (cfg) Object.assign(st, { market: markt, sess, cfg: { ...LabCore.DEF, ...cfg }, name, split: '2024-01-01' }); J.store.save('labor'); if (J.live('labor')) J.again('labor'); location.hash = '#labor'; };

  /* ---------- Alle Agenten einmal durchlaufen. melde(id, zustand, ergebnis) nach jedem Schritt ---------- */
  async function lauf(melde, lebt) {
    const T = eigene(), X = {}, P = [], sag = (von, an, t) => P.push({ von, an, t }), todo = [];
    const schritt = async (id, f) => { melde(id, 'an'); await pause(); if (!lebt()) return; let o; try { o = await f(); } catch (e) { console.error('[Agent ' + id + ']', e); o = { s: 'leer', L: ['Konnte nicht rechnen: ' + (e.message || e)] }; } if (lebt()) melde(id, 'da', o); return o; };
    const w = (n) => (n === 1 ? 'Trade' : 'Trades');
    await schritt('zahlen', () => {
      const k = X.k = C.kern(T); if (k.n < 10) return { s: 'leer', L: [k.n ? `Erst ${k.n} ${w(k.n)} mit Stop. Ab 10 rechne ich los.` : 'Noch keine Trades mit Stop-Loss im Journal.'] };
      const g = k.lo > 0 ? 'Der Vorteil ist messbar.' : k.hi < 0 ? 'Du verlierst messbar.' : 'Vom Zufall noch nicht zu unterscheiden.';
      sag('Statistiker', 'alle', `${k.n} Trades, im Schnitt ${R(k.m)}. ${g}`);
      return { s: k.lo > 0 ? 'gut' : k.hi < 0 ? 'schlecht' : 'info', z: R(k.m), zk: cls(k.m), L: [`${g} Mit 95 % Sicherheit liegt dein Schnitt zwischen ${R(k.lo)} und ${R(k.hi)}.`, k.lo <= 0 && k.brauch ? (k.brauch - k.n > 5000 ? 'Der Schnitt ist so nah an null, dass auch Tausende Trades keinen Beweis bringen würden.' : `Bleibt der Schnitt so, brauchst du rund ${num(k.brauch - k.n, 0)} weitere Trades für einen klaren Beleg.`) : `Trefferquote ${num(k.wr, 0)} %, Summe ${R(k.sum, 0)}.`] };
    });
    await schritt('muster', () => {
      const m = X.m = C.muster(T, teile); if (m.zuWenig) return { s: 'leer', L: [`Für Vergleiche fehlen noch ${m.zuWenig} Trades mit Stop.`] };
      if (!m.L.length) return { s: 'leer', L: ['Noch keine Gruppe mit mindestens 15 Trades.'] };
      const top = X.top = C.oben(m, 3); sag('Muster-Sucher', 'Gegenredner', `${m.geprueft} Gruppen verglichen. Am auffälligsten: ${top[0].dim} ${top[0].k} mit ${R(top[0].m)} statt ${R(top[0].rest)}. Prüf das.`);
      return { s: 'info', z: String(m.geprueft), zt: 'Gruppen', L: top.map((g) => ({ h: `<b>${esc(g.dim)}: ${esc(g.k)}</b> <span class="${cls(g.m)}">${R(g.m)}</span> bei ${g.n} Trades, sonst ${R(g.rest)}`, a: zeigen(g.ids, g.dim + ': ' + g.k) })) };
    });
    await schritt('kritik', () => {
      const m = X.m; if (!m || m.zuWenig || !m.L.length) return { s: 'leer', L: ['Wartet auf Muster.'] };
      const E = X.E = X.top.map((g) => ({ g, k: C.kritik(m.T, g) })), haelt = E.filter((e) => e.k.urteil === 'hält');
      for (const e of E) sag('Gegenredner', 'Muster-Sucher', `${e.g.dim} ${e.g.k}: ${e.k.urteil}. ${(e.k.P.find((p) => !p[1]) || e.k.P[0])[2].replace(/^./, (c) => c.toUpperCase())}.`);
      for (const { g } of haelt) todo.push(g.m < 0 && g.z < 0 ? { w: 70, t: g.dim === 'Checkliste' ? 'Nur noch mit voller Checkliste einsteigen' : `${g.dim} „${g.k}“ erst mal weglassen`, d: `${g.n} Trades mit ${R(g.m)} im Schnitt, sonst ${R(g.rest)}. Der Gegenredner konnte es nicht widerlegen.`, a: zeigen(g.ids, g.dim + ': ' + g.k) } : g.z > 0 ? { w: 45, t: `Mehr davon: ${g.dim} „${g.k}“`, d: `${R(g.m)} im Schnitt bei ${g.n} Trades, sonst ${R(g.rest)}. Hält der Prüfung stand.`, a: zeigen(g.ids, g.dim + ': ' + g.k) } : { w: 30, t: `${g.dim} „${g.k}“ ist deine schwächere Seite`, d: `${R(g.m)} bei ${g.n} Trades, sonst ${R(g.rest)}.`, a: zeigen(g.ids, g.dim + ': ' + g.k) });
      return { s: haelt.length ? 'gut' : 'info', z: haelt.length + ' von ' + E.length, zt: 'halten', L: E.map(({ g, k }) => ({ h: `<b class="ag-u ${k.urteil === 'hält' ? 'ja' : k.urteil === 'fällt' ? 'nein' : ''}">${k.urteil}</b> <b>${esc(g.dim)}: ${esc(g.k)}</b><small>${k.k === 3 ? 'Alle drei Prüfungen bestanden: ' + esc(k.P[0][2]) + ', ' + esc(k.P[1][2]) + ', ' + esc(k.P[2][2]) : esc(k.P.filter((p) => !p[1]).map((p) => p[2]).join(', ')).replace(/^./, (c) => c.toUpperCase())}.</small>` })) };
    });
    await schritt('ausstieg', () => {
      const a = X.a = C.ausstieg(T); if (a.zuWenig) return { s: 'leer', L: [`Braucht noch ${a.zuWenig} Trades mit Stop und ohne Teilausstieg.`] }; const L = [], b = a.best;
      if (b && b.sicher) { L.push(`Ein festes Ziel bei ${num(b.x, 2)}R hätte auf den älteren Trades ${R(b.alt)} mehr gebracht und auf den ${b.nNeu} neueren ebenfalls ${R(b.neu)}.`); sag('Ausstiegs-Prüfer', 'Chef', `Ziel ${num(b.x, 2)}R schlägt deinen Ausstieg auch in der Gegenprobe.`); todo.push({ w: 60, t: `Ziel bei ${num(b.x, 2)}R testen`, d: `Hätte in der Gegenprobe ${R(b.neu)} mehr pro Trade gebracht.` }); }
      else if (b) L.push(b.alt > 0.05 ? `Ziel ${num(b.x, 2)}R sah auf älteren Trades besser aus, auf den neueren reicht es nicht. Lass dein Ziel, wie es ist.` : 'Kein näheres Ziel hätte klar mehr gebracht. Dein Ausstieg passt.');
      if (a.verschenkt && a.verschenkt.n) L.push({ h: `${a.verschenkt.n} von ${a.verschenkt.von} Verlierern waren vorher mindestens 1R im Plus.`, a: zeigen(a.verschenkt.ids, 'Verlierer, die über 1R im Plus waren') });
      if (a.mae90 != null) L.push(`90 % deiner Gewinner liefen nie weiter als ${num(a.mae90, 2)}R gegen dich.`);
      return { s: b && b.sicher ? 'warn' : 'info', L };
    });
    await schritt('risiko', () => {
      const r = X.r = C.risiko(T); if (!r.n) return { s: 'leer', L: ['Noch keine Trades.'] }; const L = [];
      if (r.ohne) L.push({ h: `${r.ohne} ${w(r.ohne)} ohne Stop-Loss${r.ohneNeu ? `, davon ${r.ohneNeu} unter den letzten 20` : ', in den letzten 20 keiner mehr'}.`, a: zeigen(r.ohneIds, 'Ohne Stop-Loss') }); else L.push('Jeder Trade hatte einen Stop-Loss.');
      if (r.ohneNeu) { todo.push({ w: 80, t: 'Kein Einstieg ohne Stop', d: `${r.ohneNeu} deiner letzten 20 Trades liefen ohne Stop-Loss.`, a: zeigen(r.ohneIds, 'Ohne Stop-Loss') }); sag('Risiko-Prüfer', 'Chef', `${r.ohneNeu} der letzten 20 Trades ohne Stop. Das geht vor.`); }
      if (r.gross) L.push({ h: `${r.gross} ${w(r.gross)} mit mehr als dem 1,6-Fachen deines üblichen Risikos.`, a: zeigen(r.grossIds, 'Ungewöhnlich großes Risiko') });
      if (r.ueber) L.push({ h: `${r.ueber} ${w(r.ueber)} mit mehr als 1,25R Verlust.`, a: zeigen(r.ueberIds, 'Mehr als 1,25R verloren') });
      if (r.dd95) L.push(`In 100 Trades ist ein Rückschlag von ${num(r.dd50, 0)}R normal, in 5 % der Fälle werden es über ${num(r.dd95, 0)}R. Bei 1 % Risiko je Trade wären das rund ${num(r.dd95, 0)} % vom Startkapital.`);
      return { s: r.ohneNeu || r.gross ? 'warn' : 'gut', L };
    });
    await schritt('disziplin', () => {
      const d = X.d = C.disziplin(T); if (!d.n) return { s: 'leer', L: ['Noch keine Trades.'] }; const L = [];
      if (d.unterschied != null) { L.push({ h: `Alle Regeln erfüllt: <span class="${cls(d.ja.m)}">${R(d.ja.m)}</span> (${d.ja.n} Trades). Regeln offen: <span class="${cls(d.nein.m)}">${R(d.nein.m)}</span> (${d.nein.n}).`, a: zeigen(d.neinIds, 'Regeln nicht erfüllt') }); } else L.push(d.mitListe ? `Checkliste bei ${d.mitListe} Trades genutzt. Ab 10 mit und 10 ohne volle Liste vergleiche ich.` : 'Noch keine Checkliste genutzt. Wähle im Ticket eine Strategie, dann erscheint sie.');
      if (d.ohneNotiz) L.push({ h: `${d.ohneNotiz} der letzten ${d.von} Trades ohne Notiz.`, a: zeigen(d.ohneNotizIds, 'Letzte Trades ohne Notiz') }); else L.push(`Zu allen letzten ${d.von} Trades gibt es eine Notiz.`);
      if (d.ohneStrategie) L.push({ h: `${d.ohneStrategie} der letzten ${d.von} ohne Strategie. Die fehlen dem Trainer.`, a: zeigen(d.ohneStrategieIds, 'Letzte Trades ohne Strategie') });
      if (d.ohneNotiz >= 5) todo.push({ w: 32, t: 'Notizen nachtragen', d: `${d.ohneNotiz} der letzten ${d.von} Trades haben keine. Ohne Grund lässt sich später nichts lernen.`, a: zeigen(d.ohneNotizIds, 'Letzte Trades ohne Notiz') });
      return { s: d.ohneNotiz >= 5 || d.ohneStrategie >= 5 ? 'warn' : 'gut', L };
    });
    await schritt('strategie', () => {
      const S = X.S = C.strategien(T); if (!S.length) return { s: 'leer', L: ['Kein Trade hat eine Strategie. Wähle im Order-Ticket eine aus.'] };
      const K = { Vorteil: 'up', Nachteil: 'dn', offen: 'wn', 'zu wenig': 'mut' }; sag('Strategie-Vergleich', 'Trainer', S.slice(0, 3).map((s) => `${s.name}: ${s.urteil}`).join(', ') + '.');
      return { s: 'info', L: [{ h: `<div class="ag-tab"><table><thead><tr><th>Strategie</th><th>Trades</th><th>Ø R</th><th>Spanne</th><th>Urteil</th></tr></thead><tbody>${S.slice(0, 8).map((s) => `<tr><td>${esc(s.name)}</td><td>${s.n}</td><td class="${cls(s.m)}">${r2(s.m)}</td><td>${s.n > 1 ? `${r2(s.lo, 1)} bis ${r2(s.hi, 1)}` : '–'}</td><td class="${K[s.urteil]}">${s.urteil}${s.fehlt && s.fehlt <= 2000 ? ` <small>noch ${num(s.fehlt, 0)}</small>` : ''}</td></tr>`).join('')}</tbody></table></div>` }] };
    });
    await schritt('trainer', () => {
      const t = C.trainer(X.S || []), s = t.s; let L, a;
      if (t.art === 'start') { L = ['Starte eine Session und wähle dabei eine Strategie. Danach plane ich mit.']; a = { l: 'Session starten', f: () => session() }; todo.push({ w: 50, t: 'Erste Session mit Strategie', d: 'Ohne Strategie am Trade kann das Team nichts vergleichen.', a }); }
      else if (t.art === 'weiter') { L = [`${s.name} auf ${s.markt}: ${s.urteil === 'zu wenig' ? `erst ${s.n} Trades, ab 30 gibt es ein erstes Urteil` : `im Plus mit ${R(s.m)}, noch rund ${num(s.fehlt, 0)} Trades bis zum klaren Urteil`}.`]; a = { l: 'Session vorbereiten', f: () => session(s.name, s.markt) }; todo.push({ w: 40, t: `Weiter mit „${s.name}“`, d: L[0], a }); }
      else if (t.art === 'weg') { L = [`${s.name} verliert messbar (${R(s.m)} bei ${s.n} Trades). Regeln ändern, bevor du weiter Zeit hineinsteckst.`]; a = { l: 'Im Labor prüfen', f: () => zuLabor() }; todo.push({ w: 65, t: `„${s.name}“ pausieren`, d: L[0], a }); }
      else if (t.art === 'halten') { L = [`${s.name} hat einen messbaren Vorteil. Jetzt sauber weiterspielen und nichts verändern.`]; a = { l: 'Session vorbereiten', f: () => session(s.name, s.markt) }; todo.push({ w: 35, t: `„${s.name}“ genau so weiterspielen`, d: L[0], a }); }
      else { L = ['Keine deiner Strategien ist nah an einem klaren Urteil. Teste Varianten im Labor oder schick den Jäger los.']; a = { l: 'Labor öffnen', f: () => zuLabor() }; todo.push({ w: 38, t: 'Regeln schärfen', d: L[0], a }); }
      sag('Trainer', 'Chef', L[0]); return { s: t.art === 'weg' ? 'warn' : 'info', L: [{ h: esc(L[0]), a }] };
    });
    await schritt('fehler', () => {
      const res = Core.analyzeMistakes(T, App.sessions, App.analysisOpts()), f = res.befunde[0]; if (!T.length) return { s: 'leer', L: ['Noch keine Trades.'] }; if (!f) return { s: 'gut', L: [`Keine auffälligen Fehler in ${res.n} Trades.`] };
      const kost = f.kostenUsd > 0 || f.kostenR > 0 ? App.costTxt(f) : ''; if (f.schwere === 'hoch') todo.push({ w: 55, t: f.titel, d: f.tipp, a: zeigen(f.tradeIds, f.titel) }); sag('Fehler-Finder', 'Chef', `${f.titel}, ${f.anzahl} Trades${kost ? ', geschätzt ' + kost : ''}.`);
      return { s: f.schwere === 'gering' ? 'info' : 'warn', z: kost, zk: 'dn', L: [{ h: `<b>${esc(f.titel)}</b> bei ${f.anzahl} Trades. ${esc(f.tipp)}`, a: zeigen(f.tradeIds, f.titel) }, res.befunde.length > 1 ? { h: `${res.befunde.length - 1} weitere Befunde.`, a: { l: 'Analyse öffnen', f: () => { location.hash = '#analyse'; } } } : null].filter(Boolean) };
    });
    await schritt('termine', async () => {
      const c = await J.getJSON('calendar.json'), jetzt = Date.now(), L = (c.events || []).filter((e) => e.impact === 'High' && /^(USD|EUR)$/.test(e.country) && Date.parse(e.date) > jetzt).sort((a, b) => Date.parse(a.date) - Date.parse(b.date)).slice(0, 3);
      if (!L.length) return { s: 'gut', L: ['Im Kalender steht kein wichtiger Termin für Dollar oder Euro.'] };
      const min = (Date.parse(L[0].date) - jetzt) / 6e4; return { s: min < 60 ? 'warn' : 'info', L: L.map((e) => ({ h: `<b>${new Date(e.date).toLocaleString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Berlin' })}</b> ${esc(e.title)} (${esc(e.country)})` })) };
    });
    await schritt('daten', async () => {
      const L = []; let s = 'gut'; try { const i = await Depot.index(); if (i) { const id = 'NAS100', l = Depot.list(id), m = l[l.length - 1]; L.push(`Archiv NAS100: ${l.length} Monate, zuletzt ${m ? m[0] : '–'}.`); } else { s = 'warn'; L.push('Das Kurs-Verzeichnis ist gerade nicht erreichbar.'); } } catch (e) { s = 'warn'; L.push('Das Kurs-Verzeichnis ist gerade nicht erreichbar.'); }
      const d = EdgeSys.cached && EdgeSys.cached(), own = d && d.projekte && d.projekte.find((x) => x.id === 'edge-lab'); if (own) { const alt = (own.punkte || []).filter((x) => x.art === 'daten' && x.ampel && x.ampel !== 'ok'); if (alt.length) { s = 'warn'; L.push(...alt.slice(0, 3).map((x) => x.name + ': ' + x.text)); } else L.push('Alle Datenquellen dieser App sind frisch.'); }
      const f = EdgeSys.errors(2).length; L.push(f ? `${f} abgefangene Fehler auf diesem Gerät in 2 Tagen.` : 'Keine Fehler auf diesem Gerät in 2 Tagen.'); return { s, L };
    });
    if (!lebt()) return null; todo.sort((a, b) => b.w - a.w); return { todo: todo.slice(0, 3), P, X, n: T.length };
  }

  /* ---------- Aufpasser: läuft auch ohne offene Seite, meldet im Chart aber nur, wenn du es einschaltest ---------- */
  const lage = () => { if (!App.replay.active || !App.engine) return null; const id = App.replay.id, g = J.S.risk || {}; return C.wache({ offen: App.engine.open(), zu: App.journal.filter((j) => j.replay === id), konto: App.balance(), grenzen: { risiko: +g.maxRiskPct || 0, serie: +g.maxLossStreak || 0, trades: +g.maxTrades || 0 } }); };
  const gemeldet = new Set(); let wachId = null;
  if (!HUD) setInterval(() => { try { if (!App.replay || !App.replay.active) return; if (wachId !== App.replay.id) { wachId = App.replay.id; gemeldet.clear(); } if (!(J.S.agenten && J.S.agenten.melden)) return; for (const x of lage() || []) if (!gemeldet.has(x.id)) { gemeldet.add(x.id); App.toast('Aufpasser: ' + x.t, 'warn'); } } catch (e) { /* nie das Replay stören */ } }, 1200);

  /* ---------- Jäger: läuft weiter, auch wenn die Seite zu ist ---------- */
  const JG = { an: false, p: 0, txt: '', err: '' };
  const melden = () => J.emit('jagd');
  async function jagd(markt) {
    if (JG.an) return; JG.an = true; JG.p = 0; JG.err = ''; JG.txt = 'Kurse werden geladen'; melden();
    const M = markt === 'alle' ? J.laborMk.map((m) => m[0]) : [markt], TPL = J.laborTpl, split = '2024-01-01', Z = [], ges = M.length * TPL.length; let k = 0;
    try {
      if (!(await Depot.index())) throw new Error('Das Kurs-Verzeichnis ist gerade nicht erreichbar. Mit Internet nochmal versuchen.');
      for (const id of M) {
        const mk = J.laborMk.find((m) => m[0] === id), sess = mk[3];
        const base = { market: id, list: Depot.list(id), sess, day: (Archive.inst(id) || {}).sess || { tz: 'UTC', hour: 0 }, news: J.laborNews(), split };
        for (const t of TPL) {
          if (!JG.an) return; const c = { ...LabCore.DEF, ...t[2], cost: mk[2] }, weit = c.tgt === 'r' || c.tgt === 'liq', px = weit ? 'rr' : 'exit', xs = weit ? [1, 1.5, 2, 3] : [90, 150, 240, 380], ys = ['off', 'with', 'against'];
          JG.txt = `${mk[1]}: ${t[0]}`; melden();
          const g = await Depot.ask('jagd', { op: 'sweep', ...base, cfg: c, px, xs, py: 'trend', ys }, (m) => { if (m.prog != null) { JG.p = (k + m.prog) / ges; melden(); } });
          for (const row of g) for (const z of row) Z.push({ markt: id, sess, vorlage: t[0], cfg: { ...c, [px]: z.x, trend: z.y }, is: z.is, oos: z.oos }); k++; JG.p = k / ges; melden();
        }
      }
      const W = C.jagdWahl(Z, 10); J.refreshState(); J.S.agenten.jagd = { at: Date.now(), markt, geprueft: W.geprueft, zufall: W.zufall, haelt: W.haelt, W: W.W.map((z) => ({ ...z, is: { n: z.is.n, avg: +z.is.avg.toFixed(4), t: +z.is.t.toFixed(2) }, oos: { n: z.oos.n, avg: +z.oos.avg.toFixed(4), t: +z.oos.t.toFixed(2) } })) }; J.store.save('agenten');
      if (!J.live('agenten')) App.toast(`Strategie-Jäger fertig: ${W.haelt} von ${W.W.length} Kandidaten bestehen die Gegenprobe.`, 'good');
    } catch (e) { if (e.name !== 'AbortError') JG.err = e.message || String(e); }
    finally { JG.an = false; Depot.stop('jagd'); melden(); }
  }
  const halt = () => { JG.an = false; Depot.stop('jagd'); melden(); };

  J.V.agenten = (el) => { const { $, $$ } = J.im(el);
    const st = J.S.agenten; let alive = true, lf = 0, letzt = null, sig = '', tN = 0; st.jm = st.jm || 'NAS100';
    el.innerHTML = `<div class="ag"><div class="page-hd ag-hd"><div><h1>Agenten-Team</h1><p class="mut" id="agSub">Liest dein Journal</p></div><button class="btn" id="agNeu">Neu prüfen</button></div>
      <div class="card ag-live" id="agLive" hidden></div>
      <div class="card ag-chef"><h3>Als Nächstes</h3><ol id="agTodo"><li class="ag-wart">Das Team rechnet noch.</li></ol><div class="ag-cf"><button class="btn sm" id="agJ">Jarvis erklären lassen</button><label class="ag-sw"><input type="checkbox" id="agMeld" ${st.melden ? 'checked' : ''}> Aufpasser meldet sich im Chart</label></div><div class="md" id="agJo"></div></div>
      <div class="ag-grid">${TEAM.map(([id, n, r]) => `<section class="card ag-k" data-id="${id}" data-s="wart"><header><i></i><div><b>${n}</b><small>${r}</small></div><span class="ag-z"></span></header><div class="ag-b"></div></section>`).join('')}</div>
      <div class="card ag-jagd" id="agJagd"><header><div><h3>Strategie-Jäger</h3><p class="mut">Testet 132 Regel-Varianten je Markt auf Minuten-Kerzen seit 2020. Ausgesucht wird nur auf 2020 bis 2023, geprüft auf allem danach.</p></div><div class="ag-jc"><select id="agJm" aria-label="Markt">${J.laborMk.map((m) => `<option value="${m[0]}">${m[1]}</option>`).join('')}<option value="alle">Alle fünf Märkte</option></select><button class="btn pri" id="agJgo">Losschicken</button></div></header><div id="agJs"></div></div>
      <details class="card ag-prot"><summary>Was die Agenten sich gesagt haben <span id="agPn"></span></summary><ol id="agP"></ol></details></div>`;
    const AK = []; const akt = (a) => (a ? ` <button type="button" class="ag-a" data-a="${AK.push(a) - 1}">${esc(a.l)}</button>` : '');
    const karte = (id, z, o) => { const k = $(`.ag-k[data-id="${id}"]`); if (!k) return; if (z === 'an') { k.dataset.s = 'an'; return; } k.dataset.s = o.s; $('.ag-z', k).innerHTML = o.z ? `<b class="${o.zk || ''}">${esc(o.z)}</b>${o.zt ? ' ' + esc(o.zt) : ''}` : ''; $('.ag-b', k).innerHTML = o.L.map((x) => (typeof x === 'string' ? `<p>${esc(x)}</p>` : `<div class="ag-p">${x.h}${akt(x.a)}</div>`)).join(''); };
    const start = async () => {
      const my = ++lf; AK.length = 0; const r = await lauf((id, z, o) => { if (my === lf && alive) karte(id, z, o); }, () => alive && my === lf); if (!r || !alive || my !== lf) return; letzt = r;
      $('#agSub').textContent = r.n ? `${TEAM.length} Agenten haben ${r.n} Trades aus deinem Journal geprüft` : 'Sobald du Trades hast, legt das Team los';
      $('#agTodo').innerHTML = r.todo.length ? r.todo.map((t) => `<li><div><b>${esc(t.t)}</b><p>${esc(t.d)}</p></div>${t.a ? `<button type="button" class="btn sm" data-a="${AK.push(t.a) - 1}">${esc(t.a.l)}</button>` : ''}</li>`).join('') : '<li class="ag-wart">Nichts Dringendes. Spiel deine nächste Session.</li>';
      $('#agPn').textContent = r.P.length; $('#agP').innerHTML = r.P.map((p) => `<li><b>${esc(p.von)}</b> an ${esc(p.an)}<span>${esc(p.t)}</span></li>`).join('');
    };
    el.onclick = (e) => { const b = e.target.closest('[data-a]'); if (b && AK[+b.dataset.a]) AK[+b.dataset.a].f(); };
    $('#agNeu').onclick = start;
    $('#agMeld').onchange = (e) => { st.melden = e.target.checked; J.store.save('agenten'); if (!st.melden) gemeldet.clear(); J.toast(st.melden ? 'Der Aufpasser meldet sich ab jetzt im Chart.' : 'Der Aufpasser bleibt still und zeigt Hinweise nur hier.'); };
    $('#agJ').onclick = async () => {
      const o = $('#agJo'); if (!letzt) return; if (!Jarvis.brain()) { await Jarvis.ready; if (!Jarvis.brain()) { o.innerHTML = J.keyForm || `<p class="note">${esc(Jarvis.err({ code: 'nobrain' }))}</p>`; return; } }
      o.innerHTML = '<p class="note"><span class="spin"></span> Jarvis liest mit</p>'; const x = letzt.X;
      const ctx = { alsNaechstes: letzt.todo.map((t) => [t.t, t.d]), gesamt: x.k, muster: (x.E || []).map((e) => ({ was: e.g.dim + ' ' + e.g.k, schnittR: +e.g.m.toFixed(2), sonst: +e.g.rest.toFixed(2), trades: e.g.n, urteil: e.k.urteil })), strategien: (x.S || []).slice(0, 6).map((s) => ({ name: s.name, trades: s.n, schnittR: +s.m.toFixed(2), urteil: s.urteil })), protokoll: letzt.P.map((p) => p.von + ': ' + p.t) };
      try { const t = await Jarvis.think(`${Jarvis.persona()}\n\nDein Agenten-Team hat mein Backtest-Journal geprüft. Erkläre mir auf Deutsch in höchstens 150 Wörtern, was das für meine nächsten Sessions heißt. Nutze nur diese Zahlen, erfinde nichts dazu. Was der Gegenredner nicht mit „hält“ bewertet hat, ist unbewiesen, sag das auch so. Schließe mit genau einer konkreten Aufgabe.\n\n${JSON.stringify(ctx)}`, { onText: ({ text }) => { if (alive) o.innerHTML = J.md(text); } }); if (alive) o.innerHTML = J.md(typeof t === 'string' ? t : t.text || ''); } catch (e) { if (alive) o.innerHTML = `<p class="note">${esc(Jarvis.err(e))}</p>`; }
    };
    /* Aufpasser-Anzeige */
    const live = () => { const L = lage(), o = $('#agLive'); if (!o) return; const s = L ? 'x' + L.map((x) => x.id + x.t).join() : ''; if (s === sig) return; sig = s; o.hidden = !L; if (L) { o.dataset.s = L.length ? 'warn' : 'gut'; o.innerHTML = `<i></i><div><b>Aufpasser</b>${L.length ? L.map((x) => `<p>${esc(x.t)}</p>`).join('') : '<p>Session läuft, alles im Rahmen deiner Regeln.</p>'}</div>`; } };
    const iv = setInterval(live, 800); live();
    /* Jäger-Anzeige */
    $('#agJm').value = st.jm; $('#agJm').onchange = (e) => { st.jm = e.target.value; J.store.save('agenten'); };
    $('#agJgo').onclick = () => (JG.an ? halt() : jagd($('#agJm').value));
    let zuletzt = null; const jz = () => {
      const o = $('#agJs'); if (!o) return; $('#agJgo').textContent = JG.an ? 'Anhalten' : 'Losschicken'; $('#agJgo').classList.toggle('pri', !JG.an); $('#agJm').disabled = JG.an;
      if (JG.an) { if (!$('#agJb')) o.innerHTML = '<div class="ag-lauf"><span id="agJt"></span><div><i id="agJb"></i></div></div>'; $('#agJt').textContent = `${num(JG.p * 100, 0)} % · ${JG.txt}`; $('#agJb').style.width = (JG.p * 100).toFixed(1) + '%'; zuletzt = null; return; }
      if (JG.err) { o.innerHTML = `<p class="note">${esc(JG.err)}</p>`; return; }
      const q = J.S.agenten.jagd; if (!q) { o.innerHTML = '<p class="note">Du kannst dabei weiter im Chart üben. Der Jäger rechnet im Hintergrund.</p>'; return; } if (zuletzt === q) return; zuletzt = q;
      const mn = (id) => (J.laborMk.find((m) => m[0] === id) || [])[1] || id, tr = { off: '', with: ', nur mit Trend', against: ', nur gegen Trend' };
      o.innerHTML = `<p class="ag-fazit"><b>${q.haelt} von ${q.W.length} Kandidaten bestehen die Gegenprobe.</b> ${q.W.length ? `${num(q.geprueft, 0)} Varianten geprüft. Rein zufällig würden im Schnitt ${num(q.zufall, 1)} bestehen${q.haelt <= Math.ceil(q.zufall) ? ', das Ergebnis ist also noch kein Beweis' : ''}.` : 'Keine Variante war auf den älteren Jahren im Plus.'} <span class="mut">Stand ${J.dt(q.at)}</span></p>${q.W.length ? `<div class="ag-tab"><table><thead><tr><th>Regel</th><th>Markt</th><th>Bis 2023</th><th>Ab 2024</th><th>Trades</th><th></th><th></th></tr></thead><tbody>${q.W.map((z, i) => `<tr><td><b>${esc(z.vorlage)}</b><small>${z.cfg.tgt === 'r' || z.cfg.tgt === 'liq' ? 'Ziel ' + num(z.cfg.rr, 1) + 'R' : 'raus nach ' + z.cfg.exit + ' Min.'}${tr[z.cfg.trend] || ''}</small></td><td>${esc(mn(z.markt))}</td><td class="${cls(z.is.avg)}">${R(z.is.avg, 3)}</td><td class="${cls(z.oos.avg)}">${R(z.oos.avg, 3)}</td><td>${num(z.is.n + z.oos.n, 0)}</td><td class="${z.haelt ? 'up' : 'mut'}">${z.haelt ? 'besteht' : 'fällt durch'}</td><td><button type="button" class="btn sm" data-lab="${i}">Im Labor</button></td></tr>`).join('')}</tbody></table></div>` : ''}`;
      $$('[data-lab]', o).forEach((b) => b.onclick = () => { const z = q.W[+b.dataset.lab]; zuLabor(z.cfg, z.vorlage + ' (Jäger)', z.markt, z.sess); });
    };
    const off1 = J.on('jagd', jz), off2 = J.on('daten', () => { clearTimeout(tN); tN = setTimeout(() => { if (alive) start(); }, 1200); }); jz(); start();
    return () => { alive = false; clearInterval(iv); clearTimeout(tN); off1(); off2(); el.onclick = null; };
  };
  /* Für Jarvis-Fragen („Was soll ich als Nächstes üben?“) */
  J.teamCtx = async () => { const r = await lauf(() => {}, () => true); return r && { alsNaechstes: r.todo.map((t) => t.t + ': ' + t.d), protokoll: r.P.map((p) => p.von + ' an ' + p.an + ': ' + p.t) }; };
  J.agentenJagd = JG;
}
