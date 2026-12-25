"""Geteilter Bildschirm und Agenten-Team (Playwright, headless). Lokaler Server liefert site/index.html und die echten Daten aus dem Repo.
Prüft: normaler Betrieb unverändert, Teilen per Strg-Klick/Plus/Menü, höchstens 4, Links in Kacheln, gemeinsame Daten live, Zustand bleibt getrennt,
Neuladen, schmales Fenster, Vollbild, Universum, Tippen wird nicht gestört, Handy ohne Teilung, Agenten ohne Trades."""
import http.server, os, threading
from playwright.sync_api import sync_playwright
HIER = os.path.dirname(os.path.abspath(__file__)); WURZEL = os.path.dirname(HIER)
class H(http.server.SimpleHTTPRequestHandler):
    def translate_path(self, p):
        p = p.split('?')[0].split('#')[0]
        return HIER + '/site/index.html' if p in ('/', '/index.html') else WURZEL + p
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), H); threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = 'http://127.0.0.1:%d/' % srv.server_port
errs, bad, gut = [], [], 0
def ok(n, c, x=''):
    global gut
    if c: gut += 1
    else: bad.append(n); print('FEHLER', n, x)
def seite(b, w=1600, h=950, touch=False, hash='#charts', ctx=None):
    c = ctx or b.new_context(viewport={'width': w, 'height': h}, has_touch=touch, is_mobile=touch and w < 861, service_workers='block'); pg = c.new_page()
    pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' and 'Failed to load' not in m.text and 'ERR_' not in m.text else None)
    pg.on('pageerror', lambda e: errs.append('PAGEERROR %s' % e)); pg.route(lambda u: '127.0.0.1' not in u, lambda r: r.abort())
    pg.add_init_script("try{localStorage.setItem('elr.onboarded','1')}catch(e){}")
    pg.goto(URL + hash); pg.wait_for_function('() => typeof App !== "undefined" && App.base && App.base.length && !document.getElementById("boot")'); pg.wait_for_timeout(300); return pg
S = lambda pg: pg.evaluate('() => [App.sicht, App.view, location.hash]')
sichtbar = lambda pg: pg.evaluate('() => VIEWS.filter(v => { const s = document.getElementById("view-" + v); return s.offsetParent !== null && s.getBoundingClientRect().width > 50; })')
TRADES = '''(n) => { let s = 5; const R = () => { s = s * 16807 % 2147483647; return s / 2147483647; }, L = []; let t = 1.6e9; for (let i = 0; i < n; i++) { t += 3600 * (3 + Math.floor(R() * 30)); const w = R() < .42, r = w ? 1.95 : -1.03; L.push({ id: 't' + i, sym: 'NAS100', src: 'Archiv', replay: 'r' + Math.floor(i / 3), side: R() < .5 ? 1 : -1, type: 'market', qty: 1, entryT: t, entryPrice: 18000, exitT: t + 1800, exitPrice: 18010, avgExit: 18010, sl: 17980, slFinal: 17980, tp: 18040, reason: w ? 'TP' : 'SL', pnl: r * 500, gross: r * 500 + 15, fees: 15, r, risk: 500, points: r * 20, maeR: w ? R() : 1, mfeR: w ? 2 : R() * 1.9, plannedR: 2, setup: R() < .5 ? 'ORB' : 'IFVG', note: '', pv: 20, tick: .25, status: 'closed' }); } App.journal = L; App.saveJournal(); }'''
with sync_playwright() as p:
    b = p.chromium.launch()
    # 1 Ohne Teilung: genau ein Bereich, nichts Neues im Weg
    pg = seite(b)
    for v in pg.evaluate('() => VIEWS'):
        pg.evaluate('(v) => { location.hash = "#" + v; }', v); pg.wait_for_timeout(180 if v != 'news' else 600)
        if sichtbar(pg) != [v] or pg.evaluate('() => document.querySelectorAll(".kk-kopf, .kk-griff").length || document.body.classList.contains("kk-an")'): ok('Einzelansicht ' + v, False, sichtbar(pg))
    ok('alle Bereiche einzeln', True); pg.evaluate(TRADES, 90); pg.evaluate('() => { location.hash = "#stats"; }'); pg.wait_for_timeout(150)
    # 2 Dazunehmen
    pg.click('#mainNav a[data-view=charts]'); pg.click('#mainNav a[data-view=journal]', modifiers=['Control']); pg.wait_for_timeout(250)
    ok('Strg-Klick nimmt dazu', S(pg) == [['charts', 'journal'], 'journal', '#journal'] and sichtbar(pg) == ['charts', 'journal'], S(pg))
    pg.hover('#mainNav a[data-view=rechner]'); pg.click('#mainNav a[data-view=rechner] .kk-plus'); pg.wait_for_timeout(250); ok('Plus nimmt dazu', S(pg)[0] == ['charts', 'journal', 'rechner'], S(pg))
    pg.click('#mainNav a[data-view=agenten]', button='middle'); pg.wait_for_timeout(500); ok('Mittelklick nimmt dazu', len(S(pg)[0]) == 4)
    pg.click('#mainNav a[data-view=stats]', modifiers=['Control']); pg.wait_for_timeout(100); ok('höchstens 4', len(S(pg)[0]) == 4)
    R = pg.evaluate('() => App.sicht.map(v => { const r = document.getElementById("view-" + v).getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; })')
    ok('keine Überlappung', all(a[2] <= c[0] + 1 or c[2] <= a[0] + 1 or a[3] <= c[1] + 1 or c[3] <= a[1] + 1 for i, a in enumerate(R) for c in R[i + 1:]), R)
    pg.click('.kk-kopf[data-v=rechner] [data-k=x]'); pg.wait_for_timeout(100); ok('schließen', S(pg)[0] == ['charts', 'journal', 'agenten'], S(pg))
    # 3 Fokus: Tastatur gehört der aktiven Kachel
    pg.click('#view-charts canvas >> nth=0', position={'x': 120, 'y': 120}); ok('Klick macht aktiv', S(pg)[1:] == ['charts', '#charts'], S(pg)); pg.keyboard.press('Alt+2'); ok('Alt+2', S(pg)[1] == 'journal', S(pg)); pg.keyboard.press('Alt+1')
    # 4 Gemeinsame Daten live: Trade im Chart schließen → Journal, Agenten daneben
    n0 = pg.evaluate('() => App.journal.length'); pg.evaluate('() => { App.startReplayAt(Math.floor(App.base.length * .6), { blind: false }); App.settings.ticket.slPts = 10; UI.submit(1); }'); pg.wait_for_timeout(650)
    ok('Kaufen-Knopf im schmalen Chart', pg.is_visible('.kk-sell')); pg.click('.kk-sell'); pg.wait_for_timeout(150); ok('Verkaufen handelt', pg.evaluate('() => App.engine.open().length') == 2)
    pg.evaluate('() => App.engine.open()[0].sl = null'); pg.wait_for_timeout(1100); ok('Aufpasser sieht fehlenden Stop', 'ohne Stop-Loss' in pg.inner_text('#agLive'), pg.inner_text('#agLive'))
    vorher = pg.inner_text('#view-journal'); pg.evaluate('() => App.closeAll()'); pg.wait_for_timeout(900); ok('Journal neben dem Chart aktualisiert sich', pg.evaluate('() => App.journal.length') == n0 + 2 and pg.inner_text('#view-journal') != vorher)
    pg.wait_for_timeout(1800); ok('Agenten rechnen neu', str(n0 + 2) in pg.inner_text('#agSub'), pg.inner_text('#agSub'))
    # 4b Blind-Modus: Datum steht auch in den Nachbar-Kacheln nirgends
    pg.evaluate('() => { App.forceStopReplay(); App.startReplayAt(Math.floor(App.base.length * .6), { blind: true }); }'); pg.wait_for_timeout(500); pg.evaluate('() => UI.submit(1)'); pg.wait_for_timeout(600); pg.evaluate('() => { App.advanceTo(App.cursor + 4); App.closeAll(); }'); leck = []
    d = pg.evaluate('() => { const p = Core.localParts(App.nowT(), App.settings.tz), z = (x) => String(x).padStart(2, "0"); return [z(p.d) + "." + z(p.m) + "." + p.y, z(p.d) + "." + z(p.m) + "." + String(p.y).slice(2), p.y + "-" + z(p.m) + "-" + z(p.d)]; }')
    for v in ['journal', 'agenten', 'stats', 'start', 'backtests', 'analyse']: pg.evaluate('(v) => Kacheln.setz(["charts", v], "charts")', v); pg.wait_for_timeout(900); t = pg.inner_text('#view-' + v); leck += [v for x in d if x in t]
    ok('Blind-Modus dicht', not leck, leck); pg.evaluate('() => { App.forceStopReplay(); Kacheln.setz(["charts", "journal", "agenten"], "charts"); }'); pg.wait_for_timeout(700)
    # 5 Tippen wird nicht gestört
    pg.click('#jxQ'); pg.keyboard.type('OR'); pg.evaluate('() => App.saveJournal()'); pg.wait_for_timeout(500); pg.keyboard.type('B'); pg.wait_for_timeout(300); ok('Suchfeld behält Eingabe', pg.input_value('#jxQ') == 'ORB', pg.input_value('#jxQ')); pg.fill('#jxQ', ''); pg.wait_for_timeout(250)
    # 6 Links
    pg.click('#view-agenten .ag-a >> nth=0'); pg.wait_for_timeout(300); ok('Link in offene Kachel', S(pg)[0] == ['charts', 'journal', 'agenten'] and S(pg)[1] == 'journal' and pg.evaluate('() => !!UI.idFilter'), S(pg))
    pg.evaluate('() => App.forceStopReplay()')
    pg.evaluate('() => Kacheln.setz(["journal", "agenten"], "agenten")'); pg.wait_for_timeout(900); pg.click('#view-agenten >> text=Analyse öffnen'); pg.wait_for_timeout(200); ok('Link öffnet in derselben Kachel', S(pg)[0] == ['journal', 'analyse'], S(pg))
    # 7 Tauschen, Trennlinie, Menü, Anordnung speichern
    pg.evaluate('() => Kacheln.setz(["charts", "news", "journal"], "charts")'); pg.wait_for_timeout(500)
    a = pg.locator('.kk-kopf[data-v=charts] .kk-n').bounding_box(); z = pg.locator('#view-journal').bounding_box(); pg.mouse.move(a['x'] + 60, a['y'] + 12); pg.mouse.down(); pg.mouse.move(a['x'] + 90, a['y'] + 30, steps=3); pg.mouse.move(z['x'] + 200, z['y'] + 120, steps=5); pg.mouse.up(); ok('Ziehen tauscht', S(pg)[0] == ['journal', 'news', 'charts'], S(pg))
    g = pg.locator('.kk-griff.x').bounding_box(); w0 = pg.locator('#view-journal').bounding_box()['width']; pg.mouse.move(g['x'] + 11, g['y'] + 200); pg.mouse.down(); pg.mouse.move(g['x'] + 211, g['y'] + 200, steps=4); pg.mouse.up(); ok('Trennlinie', abs(pg.locator('#view-journal').bounding_box()['width'] - w0 - 200) < 14)
    pg.click('#jvSplit'); pg.click('#kkMenu [data-merken]'); pg.fill('.kk-form input', 'NY-Open'); pg.keyboard.press('Enter'); pg.wait_for_timeout(100); ok('Anordnung gespeichert', pg.evaluate('() => App.settings.jt.flaechen[0].n') == 'NY-Open')
    pg.click('#kkMenu [data-vorlage="2"]'); pg.wait_for_timeout(300); ok('Vorschlag', S(pg)[0] == ['labor', 'strategien']); pg.click('#jvSplit'); pg.click('#kkMenu [data-eigen="0"]'); pg.wait_for_timeout(300); ok('Eigene Anordnung', S(pg)[0] == ['journal', 'news', 'charts'], S(pg))
    # 8 Neuladen behält alles, normaler Klick macht eine Ansicht, Reiter oben holt zurück
    pg.reload(); pg.wait_for_function('() => typeof App !== "undefined" && App.sicht.length'); pg.wait_for_timeout(500); ok('Neuladen', S(pg)[0] == ['journal', 'news', 'charts'], S(pg))
    pg.click('#jvTabs [data-tab=dash]'); pg.wait_for_timeout(200); ok('Dashboard allein', S(pg)[0] == ['start']); pg.click('#jvtTerm'); pg.wait_for_timeout(300); ok('Trading Terminal holt die Teilung zurück', S(pg)[0] == ['journal', 'news', 'charts'], S(pg))
    pg.click('#mainNav a[data-view=journal]'); pg.wait_for_timeout(200); ok('Klick aufs Menü = eine Ansicht', S(pg)[0] == ['journal'], S(pg)); pg.keyboard.press('Alt+Enter'); pg.wait_for_timeout(200); ok('Alt+Enter zurück', len(S(pg)[0]) == 3)
    # 9 Vollbild, Universum, schmales Fenster
    pg.evaluate('() => App.setFullscreen(true)'); pg.wait_for_timeout(300); r = pg.locator('#view-charts').bounding_box(); ok('Vollbild füllt alles', sichtbar(pg) == ['charts'] and r['width'] > 1590 and r['height'] > 940, r); pg.evaluate('() => App.setFullscreen(false)'); pg.wait_for_timeout(300); ok('danach wieder geteilt', len(sichtbar(pg)) == 3, sichtbar(pg))
    pg.click('#jvTabs [data-tab=brain]'); pg.wait_for_timeout(500); ok('Universum', pg.evaluate('() => Space.open')); pg.evaluate('() => Space.enter("journal")'); pg.wait_for_function('() => !Space.open', timeout=8000); pg.wait_for_timeout(200); ok('zurück aus dem Universum', len(S(pg)[0]) == 3, S(pg))
    pg.set_viewport_size({'width': 820, 'height': 1180}); pg.wait_for_timeout(400); ok('Hochformat: eine Ansicht', len(sichtbar(pg)) == 1, sichtbar(pg)); pg.set_viewport_size({'width': 1180, 'height': 820}); pg.wait_for_timeout(500); ok('Querformat: Teilung zurück', len(sichtbar(pg)) == 3, sichtbar(pg))
    # 10 Zustand mehrerer Bereiche bleibt getrennt und wird gespeichert, auch wenn der Abgleich dazwischenfunkt
    pg.set_viewport_size({'width': 1700, 'height': 1000}); pg.evaluate('() => Kacheln.setz(["labor"], "labor")'); pg.wait_for_timeout(700); pg.evaluate('() => Kacheln.setz(["labor", "rat", "risk", "rechner"], "labor")'); pg.wait_for_timeout(900)
    pg.click('#lbMk [data-m=GER40]'); pg.click('#rtM [data-m="ar:XAUUSD"]'); pg.wait_for_timeout(900); ok('Labor und Rat speichern', pg.evaluate('() => [App.settings.jt.labor.market, App.settings.jt.rat.sym]') == ['GER40', 'ar:XAUUSD'])
    pg.evaluate('() => { App.settings = deepMerge(App.settings, { jt: JSON.parse(JSON.stringify(Object.assign({}, App.settings.jt, { funded: [{ id: "f", name: "Neu", phase: "x" }] }))) }); Kacheln.setz(["labor", "rat", "research"], "labor"); }'); pg.wait_for_timeout(500); pg.click('#lbMk [data-m=US500]'); pg.wait_for_timeout(900)
    ok('nach Abgleich weiter gespeichert', pg.evaluate('() => [App.settings.jt.labor.market, J.S.labor.market, J.S.funded.length]') == ['US500', 'US500', 1], pg.evaluate('() => [App.settings.jt.labor.market, J.S.labor.market, J.S.funded.length]'))
    # 11 Jeder Jarvis-Bereich läuft neben anderen, nichts läuft waagerecht über
    V = pg.evaluate('() => VIEWS')
    for i in range(0, len(V), 4):
        q = V[i:i + 4]; pg.evaluate('(l) => Kacheln.setz(l, l[0])', q); pg.wait_for_timeout(1300)
        o = pg.evaluate('() => App.sicht.filter(v => v !== "charts").map(v => { const s = document.getElementById("view-" + v), r = s.getBoundingClientRect(); let w = null; for (const e of s.querySelectorAll("button, input, select, h1, h2, h3, p")) { if (!e.offsetParent) continue; const q = e.getBoundingClientRect(); if (q.right > r.right + 2 && q.width) { let k = e.parentElement, sc = false; while (k && k !== s) { if (/auto|scroll|hidden|clip/.test(getComputedStyle(k).overflowX)) { sc = true; break; } k = k.parentElement; } if (!sc) { w = v + ": " + (e.id || e.textContent.trim().slice(0, 24)); break; } } } return w; }).filter(Boolean)')
        ok('Kacheln ' + ', '.join(q), not o and sichtbar(pg) and len(sichtbar(pg)) == len(q), o)
    pg.context.close()
    # 12 Agenten: leeres Journal, Jäger auf echten Daten
    pg = seite(b, hash='#agenten'); pg.wait_for_timeout(1500); t = pg.inner_text('#jt-agenten'); ok('Agenten ohne Trades', 'Erste Session mit Strategie' in t and 'NaN' not in t and 'undefined' not in t, t[:300])
    pg.click('#agJgo'); pg.click('#mainNav a[data-view=charts]'); pg.wait_for_function('() => J.S.agenten.jagd', timeout=240000); pg.click('#mainNav a[data-view=agenten]'); pg.wait_for_timeout(400); j = pg.evaluate('() => J.S.agenten.jagd'); ok('Jäger rechnet im Hintergrund fertig', j['geprueft'] == 132 and 0 < len(j['W']) <= 10, j['geprueft']); print('  Jäger NAS100:', j['haelt'], 'von', len(j['W']), 'bestehen')
    pg.click('[data-lab="0"]'); pg.wait_for_function('() => document.querySelector("#lbK")', timeout=60000); z = j['W'][0]; e = pg.evaluate('() => document.querySelector("#lbK").innerText'); ok('Labor zeigt dieselben Trades', '{:,}'.format(z['is']['n'] + z['oos']['n']).replace(',', '.') + ' Trades' in e, [z, e]); pg.context.close()
    # 13 Handy: alles wie bisher
    pg = seite(b, 390, 844, True, '#start'); ok('Handy ohne Teilen-Knopf', not pg.is_visible('#jvSplit')); pg.evaluate('() => Kacheln.dazu("journal")'); ok('Handy bleibt bei einer Ansicht', len(S(pg)[0]) == 1); pg.evaluate('() => { location.hash = "#agenten"; }'); pg.wait_for_timeout(1200); ok('Handy: Agenten passen in die Breite', pg.evaluate('() => document.documentElement.scrollWidth') <= 391, pg.evaluate('() => document.documentElement.scrollWidth')); pg.context.close()
    # 14 iPad quer: langes Drücken
    pg = seite(b, 1180, 820, True); pg.evaluate('''() => { const a = document.querySelector('#mainNav a[data-view=journal]'), r = a.getBoundingClientRect(); a.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch', clientX: r.left + 9, clientY: r.top + 9 })); }'''); pg.wait_for_timeout(700); ok('Langes Drücken nimmt dazu', S(pg)[0] == ['charts', 'journal'], S(pg))
    b.close()
ok('keine Konsolenfehler', not errs, errs[:6]); print(gut, 'ok,', len(bad), 'Fehler'); raise SystemExit(1 if bad else 0)
