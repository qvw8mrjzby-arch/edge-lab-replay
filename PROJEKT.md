# Edge Lab Replay – Projektnotiz (Übergabe für neue Chats)

Stand: 08.11.2026, Version 5.3. Besitzer: Eliano. Live: https://qvw8mrjzby-arch.github.io/edge-lab-replay/

## Was die App ist
Kostenloses Backtesting-Terminal im Browser (PWA, als App installierbar). Vanilla JS + Canvas, keine Bibliotheken.
Bereiche: Übersicht · Charts · Journal · Backtests · Statistik · Analyse · Strategien · Handbuch · TradingView.

## Funktionen (Kurzfassung)
- Bar-Replay ohne Lookahead, 1/2/4 Charts, eigene Timeframes, Vollbild (G), Blind-Modus (Datum versteckt).
- „Neue Backtest-Session“: zufälliger historischer Tag aus dem Archiv oder Binance, Start NY/London/Asien.
- Indikatoren: Session-VWAP + σ-Bänder, Anchored VWAP, 4 EMAs, Volume Profile (POC/VAH/VAL), Vortages-Levels, RTH-Levels (IB, ON-H/L, OR), Sessions, Delta/CVD, Footprint mit Imbalances (nur mit Trade-Daten), Wirtschaftstermine (CPI, NFP, FOMC 2020-01 bis 2026-10).
- Orders: Market/Limit/Stop, SL/TP ziehbar, Positions-Werkzeug (Shift+B/S), Größe nach Risiko, Teilausstieg/Break-even/Trailing, Slippage/Gebühren, Prop-Regeln.
- Journal mit Fotos (Auto-Screenshots bei Ein-/Ausstieg + Uploads), Backtest-Notizen, Strategien mit Regel-Checkliste, Statistik inkl. Monte-Carlo, Fehler-Analyse (13+ Regeln), Trading-Handbuch (10 Kapitel).
- Pass (neu in 5.1, `src/pass.js`): XP nur für Prozess (Trades mit Notiz/Stop, Regel-Checkliste je Session, Auswertung, Disziplin, Routine/Serien), nie für Gewinn. 30 Level mit Designs, Avataren, Rahmen, Titeln, 15 Abzeichen. XP wird immer aus Journal/Sessions neu berechnet; lokal gespeichert nur Höchststand und Meldungsstand (`elr.pass`), Auswahl (Theme/Avatar/Rahmen/Titel) in `settings.pass` (Sync). Wochenziele (5.2): 3 Ziele pro Woche (Mo–So) aus einem Pool von 7, nie „mehr Trades“, je +40 XP, alle drei +60, rückwirkend aus den Daten berechnet. Test: `python3 test-pass.py`.
- Shop (neu in 5.3, `src/shop.js`): Payout wie bei einem Funded-Account. Jede beendete Backtest-Session ist ein Prop-Konto; ist das Ziel erreicht, kein Regelverstoß (Max-DD, Tagesverlust), mindestens 3 Trades, jeder mit Stop-Loss und der größte Trade höchstens 50 % des Gewinns (Konsistenzregel), kann man das Payout einmal anfordern. Auszahlung 80 % des Gewinns (höchstens bis 2x Ziel), 1 Coin je 1 % des Ziels (80 bis 160 Coins). Challenge-Grenzen gegen Schummeln: Ziel mindestens 3 %, Max-DD höchstens 8 % des Startkapitals, Tageslimit gesetzt. Coins nur für den Shop (24 Dinge: 6 Designs, 6 Avatare, 3 Rahmen, 4 Titel, 5 Kerzenfarben inkl. Standard); der Pass bleibt davon getrennt. Gespeichert in `settings.shop` (claims, owned, candles, wird synchronisiert); Guthaben = Auszahlungen minus Preise, immer neu berechnet. Nicht gekaufte Shop-Dinge setzt `Pass.state()` zurück. Tests: `node test-shop.js`, `python3 test-shop.py`.
- Speicher: IndexedDB lokal; Sync über Supabase (Konto & Sync in den Einstellungen).
- Session fortsetzen nach Neuladen, Update-Hinweis, Rückgängig beim Löschen.

## Jarvis-Terminal (neu, 18.11.2026 – zuerst als Test unter /beta/)
- Seitenleiste wie im Jarvis-Terminal (Tablet/PC), Handy behält die untere Leiste + „Mehr“-Menü. Standard-Design jetzt „Terminal“ (Navy, Inter, Akzent #6f8dff); Shop-Designs unverändert.
- Neue Bereiche (src/jt-*.js, Styles src/jt.css, alles unter .jt gekapselt): Marktüberblick, Morning Briefing, Markt-Explorer, News Intelligence, Makroökonomie, Handels-Desk, Funded-Tracker, Risk Command, Quant Lab, Marktregime, Research Desk, Intelligence Copilot. Alle alten Bereiche bleiben.
- Desk-Trades gehen ins Journal (src 'desk'); Funded-Konten, Risiko-Regeln, Notizen, Watchlist in App.settings.jt (synchronisiert). Briefings/Chat lokal. KI-Key (Gemini/OpenRouter) nur lokal in localStorage 'jt.ai'.
- Daten: data/agg/<ID>-{1d,1h,15m,5m}.json aus dem Archiv (tools/build-agg.mjs, läuft in daten.yml); Yahoo-Tageskerzen, News (RSS) und Kalender (Forex Factory) über tools/fetch-markets.mjs + .github/workflows/markt.yml (stündlich) → data/markets/, data/news.json, data/calendar.json.
- Jarvis denkt mit Claude (wenn in claude.ai geöffnet) oder mit Elianos kostenlosem Gemini-Key; Stimme: Claude-TTS oder Gerätestimme (speechSynthesis), Mikrofon per SpeechRecognition.
- Jarvis in den alten Bereichen (src/jt-hooks.js): Knopf „Jarvis“ in der Chart-Leiste (liest nur Kerzen bis zur Replay-Kerze, Blind-Modus ohne Datum), „Jarvis bewerten“ im Trade-Fenster (mit Chart-Fotos bei Gemini), „Letzte 20 Trades bewerten“ im Journal, Coaching in Statistik, „Fehler erklären“ in Analyse.
- Second Brain (src/jt-space.js): Startszene beim Öffnen ohne #-Unterseite (#brain) – schwarzes Loch im Gargantua-Stil, Wissens-Netz aus echten Daten (Journal, Sessions, Strategien, Notizen, Märkte, Funded, Briefings, Handbuch, Pass), Home-Glas-Dashboard, Pages, Suche; Klick aufs Loch/„Terminal öffnen“ = Eintauchen ins Terminal.
- Glas-Design (`data-glass` am html, Standard an, `elr.glass` = '0' schaltet aus): halbtransparente Flächen + backdrop-filter über einem weichgezeichneten Bild des schwarzen Lochs (wird im Browser erzeugt).
- Jarvis-Hülle: Glas-Tableiste oben (#jvTabs, body.jv-tabs) mit „Second Brain“ (#brain), „Jarvis“ (#copilot, Vollbild ohne Seitenleiste: body.jv-full) und „Trading Terminal“ (letzte Terminal-Seite). Goldener Jarvis-Orb unten rechts (#jvFab).
- Deploy: `beta/index.html` = Testversion. Nach OK: src/site/index.html ins Wurzelverzeichnis kopieren, sw.js-Cache-Version erhöhen.

## Apple-Look (23.11.2026 – zuerst als Test unter /beta/)
- Nur Optik, keine Funktion geändert: `src/apple.css` (wird von build.py nach jt.css eingebunden) und `src/apple.js` (Lichtpunkt auf Karten folgt der Maus, nur mit Maus/Trackpad).
- Terminal-Hintergrund weichgezeichnet und abgedunkelt (#app::before), große Seitentitel überall, Karten 18px-Radius mit Lichtkante, iOS-Segmente, Seitenleiste mit macOS-Auswahl und Gruppen in Großbuchstaben, Hover: Karten leuchten, Kacheln heben sich, Knöpfe heben sich/sinken beim Drücken, Tabellenzeilen heben sich ab, sanftes Einblenden beim Bereichswechsel.
- Nebenbei behoben: Marktüberblick warf „Cannot set properties of null“, wenn die Watchlist fertig lud, nachdem man die Seite verlassen hatte (jt-views.js renderW).

## Weißer Apple-Look + Dashboard (23.11.2026 – Beta)
- Helles Design ist Standard: `src/light.css` (alles unter `:root[data-light]`), gesetzt in `J.initHooks` (jt-hooks.js) aus `elr.light` (≠ '0'). Umschalter: Einstellungen → Konto & Risiko → „Helles Design“ (apple.js); aus = dunkles Glas-Design wie vorher, Shop-Designs wirken nur dort, gekaufte Kerzenfarben (data-candles) auch im hellen Modus.
- Start ohne # ist jetzt das Dashboard (#start) statt des schwarzen Lochs. Tabs oben: Dashboard · Trading Terminal · Jarvis · Universum (Second Brain, jetzt Nebensache; in der Seitenleiste ganz unten).
- Dashboard (`src/dash.js`, hängt sich an App.renderStart): Begrüßung, 6 Kacheln (Trades, Sessions, Strategien, Notizen & Briefings, Pass, Funded) mit 8-Wochen-Verlauf, Aktivität 30 Tage, „Zuletzt gemacht“ (Zeit = wann du gehandelt hast, nicht Replay-Zeit); darunter die bisherigen Kennzahlen/Kontokurve/Sessions.
- Hell = helles Milchglas über farbigem, weichem Hintergrund; Dunkel = bisheriges Glas-Design. Schnellschalter Sonne/Mond oben in der Jarvis-Leiste (#jvMode, Logik `Mode` in apple.js), zusätzlich in den Einstellungen.
- Achtung: backdrop-filter auf header.top nur ab Tablet – auf dem Handy liegt #mainNav (position fixed) im Kopf und würde sonst nach oben springen.

## Journal+ und „Heute“ (23.11.2026, Beta)
- `src/journal-plus.js` + `src/plus.css` (hängen sich an UI.journalList/renderJournal/openTrade/renderStats):
  Journal-Ansichten Tage (gruppiert, Tagesnetto, Mini-Balken) · Tabelle (alt) · Kalender (Monat, Wochensummen, Klick = Tagesfilter) · Tagebuch (Bias, Verfassung, Plan, Level, Regeln, Tagesnote, Rückblick, Lektion; gespeichert in App.settings.diary[JJJJ-MM-TT], synchronisiert).
  Suche, Long/Short, Merkmal-Filter, Kennzahlen zur aktuellen Auswahl. Trade-Fenster: Ausführung 1–5 ★ (`j.grade`), Gefühle und Ausführung/Fehler als Merkmale (`j.tags`).
  Statistik: Wochentag × Uhrzeit (Heatmap), Gefühle & Ausführung (Netto je Merkmal), Nach Bewertung. Ansicht in localStorage 'elr.jview'.
- Dashboard: Karte „Heute“ mit Börsenzeiten (Tokio, London, New York; offen/zu + Countdown) und High/Medium-Terminen aus data/calendar.json.
- KI (`src/jt-ai.js`, nutzt Jarvis.think wie der Copilot): Dashboard-Karte „Jarvis-Insight“ (einmal pro Tag automatisch, Cache localStorage 'jx.insight', „Neu auswerten“, „Wochenrückblick“), Journal-Knopf „KI-Auswertung“ (aktuelle Filterauswahl), Tagebuch „Plan prüfen“ / „Tag auswerten“ (Antwort im Tagebuch, „Als Lektion übernehmen“). jt-hooks.js exportiert J.deepStats (jetzt mit nachMerkmal, nachAusfuehrungSterne) und J.jvAsk; Coaching, Trade-Bewertung und „Letzte 20“ bekommen Merkmale/Sterne bzw. Tagebuch (J.diaryCtx).
- Klassennamen-Fallen: `.short` (Nav-Labels) und `.pos` (Positionsliste) sind global belegt – eigene Klassen jx-/dz- verwenden.

## Clean-Glas, KI-Fix, Termine (23.11.2026 abends, Claude Code – zuerst /beta/)
- `src/clean.css` (von build.py als letztes eingebunden, nur `:root[data-light] body …`): ruhiger Hintergrund (2 zarte Farbschleier statt 4 Flecken), einheitliches Milchglas, Hover ohne Hochspringen (nur Rand/Fläche/Schatten + weißer Lichtpunkt), Knöpfe ohne Sprung, weiche Zeilen-Hervorhebung. Dunkler Modus unverändert.
- KI (`src/jt-brain.js`): Zeitlimit 40 s pro Anfrage (`fetchT`), Gemini-Ausweich-Kette bei 404/429/5xx/Timeout/leerer Antwort: gemerktes Modell → gemini-3.5-flash-lite → gemini-flash-latest → gemini-flash-lite-latest → gemini-3.5-flash → gemini-3.1-flash-lite (funktionierendes wird gemerkt), danach der andere Anbieter (OpenRouter/Gemini), falls Key da. Standard-Modell jetzt gemini-3.5-flash-lite (2.5-flash ist abgeschaltet). `JV.lastModel`, Copilot-Chip zeigt das Modell. Neue Fehlertexte (timeout, empty, alle am Limit).
- Key auf allen Geräten (`jt-ai.js` Key-Karte, Häkchen standardmäßig an): `a.sync` → `App.settings.jt.settings.aiSync` (Supabase, RLS). `JV.ai()` nimmt den synchronisierten Key, wenn lokal keiner da ist. Geht nur mit Anmeldung unter Konto & Sync.
- `src/econ.js`: CPI/NFP ab Nov 2026 bis Dez 2027 (BLS-Zeitpläne), FOMC Dez 2026 + 2027 (Fed, 2027 vorläufig). LAST = 2027-12; test-econ.js angepasst (95/95/66).
- Build unter Windows: `set PYTHONUTF8=1` vor `python build.py` (sonst cp1252-Fehler).
- Dashboard v2 (`src/dash.js`, Styles am Ende von `src/clean.css`): Aktionsleiste oben (Backtest-Session starten → NewSess.open, Weitermachen → Start.resume, Journal, Jarvis), „Wie läuft's?“ (7 Tage vs. Woche davor: Sessions, Trades, R, Trefferquote, Disziplin, Stop-Quote, Serie aktiver Tage), „Level & Wochenziele“ aus Pass.last. `Dash.mount(el, go)` setzt dasselbe Dashboard ins Second-Brain-Home (`jt-space.js`, Panel `home` 1240 px, dunkles Glas `.bs-dash`); Aktionen tauchen dort ins Terminal ein und öffnen dann den Dialog. Heute-Karte jetzt per Klasse `.dz-today` (keine doppelte ID).
- Installierte App (display-mode standalone): frischer Start öffnet immer #start (`jt-hooks.js`).
- 23.11.2026: Clean-Glas, KI-Fix, Termine, Dashboard v2 live auf index.html; sw.js Cache v15.
- 23.11.2026: Charts frei in alle Richtungen ziehen (chart.js onMove pan: ab 12 px vertikal wird v.auto aus), Badge „↺ Auto“ setzt zurück; Cache v16.

## Daten
- Archiv: `data/<ID>/<JJJJ-MM>.csv.gz` (t,o,h,l,c,v; t = Unix-Sek. UTC), Index `data/index.json`. IDs: NAS100, US500, US30, XAUUSD, GER40 (Dukascopy-Bid-Kurse, Index-CFDs, Delta geschätzt). Wird von der GitHub Action `.github/workflows/daten.yml` (Skript `tools/fetch-data.mjs`) alle 3 Stunden aktualisiert.
- Krypto live von Binance (echtes Taker-Volumen, Footprint per „Trades laden“).
- CSV-Import: TradingView-Export, Databento, NinjaTrader, data.binance.vision, deutsche CSVs.

## Supabase (Projekt „edge-lab“, ref pyrdgaqifsodbhaoxwcn, eu-central-1)
- Replay-Sync: Tabelle `public.elr_items` (user_id, kind, id, data jsonb, deleted, updated_at per Trigger) + privater Bucket `elr-photos` (Ordner = user_id). RLS: nur eigene Daten. Setup-Skript: `tools/supabase-setup.sql` (bereits ausgeführt).
- Daneben existiert Elianos separates Edge-Lab-Journal (Tabellen trades/strategies/settings, Bucket shots) – NICHT anfassen.
- Client nutzt nur den Publishable Key (in src/sync.js), kein SDK.

## Code
- Quellen in `src/`: core.js (Rechenlogik, Engine, Indikatoren, Analyse-Kern), chart.js (Canvas), app.js, notes.js, start.js, data.js, photos.js, storage.js, sync.js, econ.js, analysis.js, handbook.js, ui.js, template.html.
- Bauen: `cd src && python3 build.py` → `src/site/index.html`. Deploy: `src/site/index.html` und `src/site/sw.js` ins Repo-Wurzelverzeichnis kopieren; bei jeder Veröffentlichung die Cache-Version in sw.js erhöhen (aktuell edge-lab-replay-v14).
- Tests (Playwright/Chromium headless, Netz gemockt): `node test-shop.js`, `python3 test-shop.py`, `node test-core.js`, `node test-analysis.js`, `node test-sync.js`, `node test-econ.js`, `python3 test-ui.py`, `python3 test-live.py`, `python3 test-v3.py`, `python3 test-v4.py`, `python3 test-econ.py`, `python3 test-sync.py`, `python3 test-perf.py`. Bauplan-Historie: `src/SPEC-v2.md` … `SPEC-v5.md`.
- Wichtigste Regel: kein Lookahead im Replay.

## Offene Ideen (später, wenn Limit es erlaubt)
- Pass: Wochenrückblick, weitere Verhaltens-Abzeichen aus der Fehler-Analyse, Inhalte für Level 30–50.
- Automatischer Strategie-Test (Regeln als Code, über alle Archivjahre).
- Echte NQ-Orderflow-Daten über Databento (125 $ Startguthaben) – Import ist schon eingebaut, nur Datei holen.
- Wirtschaftstermine nach Oktober 2026 nachtragen (src/econ.js).

## Arbeitsweise mit Eliano
- Immer auf Deutsch. Agenten nur nach Rückfrage bzw. wenn er es sagt. Bei langen Chats Zusammenfassung anbieten und neuen Chat empfehlen.

## Second Brain – alle Lebensbereiche (Nov 2026)
- `J.S.brain.areas` (synchronisiert über App.settings.jt → Supabase), nie im öffentlichen Repo.
- Einspielen per privatem Link `…/#brainimport=<base64url-JSON>` (der Teil nach # geht nie an den Server); danach wird der Hash auf `#brain` gesetzt.
- Jeder Bereich: `{id, name, sub, summary, facts[], next[], links[{t,url}], notes[{t,d}], go?}` → eigener Cluster im schwarzen Loch, Glas-Panel mit Stand / nächsten Schritten / Notizen, „Jarvis dazu fragen“.
- Home-Panel „Dein Leben“, Pages „Dein Leben“, Suche über alle Bereiche; Jarvis bekommt die Bereiche als Kontext (Gemini) bzw. Werkzeug `second_brain` (Claude).
- Live auf index.html; sw.js Cache v11.
- 23.11.2026: Apple-Look, heller Glas-Modus als Standard, Hell/Dunkel-Schalter, Dashboard als Start live auf index.html; sw.js Cache v12.
- 23.11.2026: Journal+, Heute-Karte und KI-Auswertung live; sw.js Cache v13.
- 23.11.2026: KI-Fix: Gemini-Key direkt in den KI-Karten eintragbar (J.keyForm), automatischer Modell-Wechsel bei abgeschaltetem Modell (gemini-flash-latest u. a.), klarere Fehler; Cache v14.

## Jarvis-Bruecke (24.11.2026 - live, Cache v18)
- Weg 2 (Standard, weil Edge die lokale Netzwerk-Erlaubnis nicht abfragt): Jarvis oeffnet Edge Lab per window.open, schickt postMessage {type:"jarvis-hello"}; Edge Lab antwortet nur Jarvis-Origins (127.0.0.1/localhost:8650, *.ts.net) mit {type:"edgelab-summary", body}; Jarvis speichert per POST /edgelab mit X-Jarvis.
- `src/jarvis-bridge.js` (letzte Datei im Build): schickt am Desktop eine Zusammenfassung (Woche/Vorwoche, Gesamt, Level/Wochenziele, 12 neueste Sessions; keine Notizen/Fotos/Keys) per POST text/plain an `http://127.0.0.1:8650/edgelab` (Jarvis-HUD-Server, prueft Origin, speichert `jarvis/tools/edgelab-daten.json`). Ausloeser: renderStart, saveSessions, saveJournal, alle 5 Min, Tab sichtbar. Aus: localStorage `elr.jarvis`=`0`.
- Deep-Link `#session-<id>` (ui.js route) oeffnet die Session im Backtests-Bereich.
- Build unter Windows: `PYTHONUTF8=1 python build.py`.

## Demo-Trades (25.11.2026 - live, Cache v20)
- `src/demo.js` + `src/demo.css`, Bereiche #demo (Handel → Live-Trades: Import, Trades, Kalender) und #livestats (Live-Statistik: KPIs, Kontokurve, Drawdown, Tages-P&L, Verteilung, Wochentag×Uhrzeit, Session, Haltedauer, Monat, Live vs. Backtest, beste/schlechteste Trades, Jarvis). Daten in `J.S.demo` = App.settings.jt.demo (trades, start, pv, tz), synchronisiert, getrennt von Journal/Pass.
- Import: TradingView „Handelsverlauf“ (deutsch/englisch, eine Zeile je Ein-/Ausstieg, Netto G&V übernommen, Punktwert daraus abgeleitet), Paper Trading „History“/„Order History“ (Fills → Trades flach→flach, Wende wird geteilt, Gebühren anteilig), „Balance History“ (Action-Text), einfache Trade-Listen. Doppelte per ID erkannt. Zeitzone wählbar.
- Punktwerte für Futures (NQ 20, MNQ 2, ES 50 …) überschreibbar unter „Konto & Punktwerte“, P&L wird aus den Fills neu berechnet.
- Trade-Fenster: Stop/Ziel (→ R), Strategie, Sterne, Merkmale, Notiz, Screenshot-Link. Auswertung: KPIs, Kontokurve, Kalender, nach Symbol/Seite/Wochentag/Stunde/Strategie/Merkmal/Sterne, Hinweise, CSV-Export, Jarvis-Auswertung.

## Quartalszahlen (25.11.2026 - live, Cache v22)
- `src/earnings.js` (Styles in `src/demo.css`), Bereich #earnings (Markt → Quartalszahlen). Daten: `data/earnings.json` aus `tools/fetch-earnings.mjs`, Action `.github/workflows/earnings.yml` (werktags 06:17/13:17/22:17 UTC, Wochenende 09:17).
- Quellen: Nasdaq (Gewinn- und Verlustrechnung quartalsweise + jährlich für Geschäftsjahresende → Q/GJ-Label, bereinigter EPS vs. Konsens, Termine, Earnings-Kalender 14 Tage ab 20 Mrd. $), Yahoo (Kursreaktion Aktie und ^NDX: Schluss Vortag → Schluss Folgetag). SEC (data.sec.gov) liefert von GitHub aus 403 – bleibt als erster Versuch im Skript.
- Firmen: NVDA MSFT AAPL AMZN GOOGL META AVGO TSLA NFLX COST AMD PLTR JPM. Karte je Firma, Detail-Tabelle, Jarvis-Analyse je Firma und „Saison & NAS100“.
- Jarvis-Werkzeuge `quartalszahlen` (J.earnCtx) und `live_trades` (J.liveCtx) in jt-brain.js, plus automatischer Kontext bei passenden Fragen.
- 25.11.2026 Clean-Glas für Live-Trades/Live-Statistik/Quartalszahlen: `src/demo.css` nur mit Theme-Variablen (--up/--dn/--acc/--ink/--line) und color-mix-Transparenz, Canvas-Kurven lesen --bull/--bear (Pass-Designs wirken mit); Cache v23.
- 25.11.2026 Shop-Fix (Cache v24): `ShopCore.wallet` rechnet zeitlich (Payouts +, Käufe −) und kann nie ins Minus. Käufe über das damalige Guthaben hinaus (Doppelkauf auf zwei Geräten, beim Sync zusammengelegt) werden als `forgiven` geführt statt spätere Payouts aufzufressen. Anlass: Eliano 459 verdient / 540 ausgegeben → Payout +92 (24.11.) war unsichtbar. „Ausgegeben“ zeigt jetzt tatsächlich bezahlte Coins. Bekannte Test-Fehler in test-shop.py (Chart-Farbe/Standard-Farbe im hellen Design) bestanden schon vorher.
- 27.11.2026 Vollbild-Fix (Cache v25): Ab Tablet (min-width 861px) blieb im Vollbild die Seitenleisten-Spalte (252 px) im #app-Grid stehen, der Chart war nur so breit. Fix: `body.fs #app { grid-template-columns: minmax(0, 1fr); }` in template.html.

## News Intelligence 2.0 (09.12.2026 – live, Cache v26)
- `src/news-hub.js` + `src/news-hub.css` (nach jt-views2.js im Build) ersetzen `J.V.news`. Kein Lookahead betroffen (nur Live-Bereich).
- Weltraum-Hero (immer dunkel): Punkt-Planet auf Canvas ohne Bibliotheken aus `data/globe.json` (Natural Earth 1:50m über world-atlas, ~10.800 Landpunkte mit Länder-ID), echte Tag/Nacht-Seite (Sonnenstand aus UTC), Brennpunkte als Lichtsäulen mit Puls, Bögen zur Wall Street, Mond auf Umlaufbahn, Sternenfeld. Ziehen = drehen, Antippen/Chips = Region filtern, +/− Zoom, Drehen an/aus. Pausiert, wenn unsichtbar.
- Einordnung jeder Meldung (Schlagworte, `NewsHub.classify`): Ort (echte Koordinaten, Regeln wie im Marktradar), Schärfe (kritisch/beobachten/ruhig), fundamentale Treiber (Zinsen, Inflation, Arbeitsmarkt, Konjunktur, Geopolitik, Handel, Earnings, Energie, Tech, Krypto, Politik), Ton, betroffene Märkte, Wichtigkeit 0–100.
- Seitenleiste: Nächste Termine mit Countdown + Warnung 45 Min. vor High-Impact, Fundamentale Lage je Markt (Krisen-News zählen für Gold/Öl als stützend), Markt-Puls aus data/markets mit Risk-on/off (6 Signale), Themen-Radar, Jarvis (Meldungen einordnen, Fundamental-Briefing). Detailfenster je Meldung mit „Warum wichtig“ und Jarvis-Erklärung.
- Dashboard „Heute“: 3 Top-Meldungen (12 Std.). Jarvis-Kontext nutzt `NewsHub.ctx()`.
- fetch-markets.mjs: +n-tv, EZB, 3 Google-News-Suchen (Quelle aus Titel), Hex-Entities (&#x2014;) werden dekodiert, Dubletten per normalisiertem Titel, 240 Meldungen; Kalender diese + nächste Woche (inkl. actual). Makro-Termine zeigen ±7 Tage.

## Markt-Statistik (09.12.2026 – live, Cache v27)
- `src/edge.js` + `src/edge.css`, Bereich #edge (Markt → Markt-Statistik). Daten `data/edge/<ID>.json` aus `tools/build-edge.mjs` (läuft in daten.yml nach build-agg; ~20 s für alle 5 Märkte).
- Tabs: Heute (Key-Levels-Leiter aus agg 5m: Vortag/RTH/Overnight/Session/Woche/Vorwoche mit Abstand in % ADR; Tagesspanne vs. P25–P90 der letzten 250 Tage; „Gerade jetzt“ aus dem 15-Min.-Profil; nächster CPI/NFP/FOMC mit historischer Reaktion der letzten 2 Jahre), News-Reaktion (Fächer-Diagramm, Kennzahlen, Tabelle; % oder Punkte; seit 2020/3 J./12 M.), Tageszeiten (Ø 15-Min.-Spanne Berlin, wann Tageshoch/-tief entstehen, Wochentage), Saison (Monate × Jahre Heatmap).
- Reaktion: p0 = Schluss der Minute vor Veröffentlichung, Bewegung nach 1/5/15/30/60/120 Min.; Termine aus src/econ.js. Nur Live-Bereich, Replay unberührt.
- Jarvis-Werkzeug `markt_statistik` (EdgeStats.ctx) + automatischer Kontext bei passenden Fragen. News Intelligence: Termine gruppiert (gleiche Zeit/Land), Medium nur USD/EUR, Zeile mit NAS100-Reaktion bei CPI/NFP/FOMC.
- fetch-data.mjs: laufender Monat wird bei jedem Lauf inkrementell nachgeladen (ab Vortag der letzten Kerze, angehängt); daten.yml jetzt stündlich werktags, alle 6 Std. am Wochenende.
- COT (09.12.2026, Cache v28): `tools/fetch-cot.mjs` + `.github/workflows/cot.yml` (Fr 20:47, Sa, Mo UTC) → `data/cot.json` (CFTC SODA-API: TFF gpe5-46if für NQ/ES/YM/ZN/6E/VX, Disaggregated 72hh-3qpy für GC/CL; 170 Wochen). Markt-Statistik-Tab „Positionierung“ (Netto je Gruppe, Wochenänderung, COT-Index 3 J., Verlauf + Kurs), News-Seitenleiste „Positionierung“. `EdgeStats.cot()/cotStats()`.
- Archiv-Fix: fetch-data lädt den laufenden Monat mit `-to now` (Zukunftsdatum lieferte den laufenden Tag nur bis ca. 11 UTC).
- 09.12.2026 (Cache v29): Markt-Statistik-Tab „Korrelation“ (11 Märkte, 20/60/250 Tage, Verschiebungen vs. 1 Jahr), erwartete Tagesbewegung (realisierte Vola 20 T., implizit aus VIX für US500), Level-Leiter mit gleichmäßigen Abständen.
- 09.12.2026 (Cache v30): Morning Briefing bekommt Key-Levels/ADR/Termin-Reaktion (NAS100, DAX), COT und nach Wichtigkeit sortierte News; Jarvis-Werkzeuge positionierung_cot, news_eingeordnet; Weltkugel zeigt 6 Börsenplätze (offen/geschlossen); fetch-markets ergänzt fehlende letzte Tageskerze (XETRA) aus 15-Min.-Kerzen.
- 09.12.2026 (Cache v31): Handels-Desk „Trade-Check aus deiner Markt-Statistik“ (#dedge, nur Archiv-Symbole ar:*): Stop in % ADR, Stop vs. übliche 15-Min.-Spanne jetzt, Level zwischen Einstieg und Ziel (nach Nähe), Ziel vs. Rest-ADR, High-Impact-Termin (USD/EUR) in 60 Min.
- 09.12.2026 (Cache v32): Replay-Vorwarnung (Archiv, nicht blind) ergänzt die Reaktion der letzten 12 Termine derselben Art VOR der Replay-Zeit (EdgeStats.histBefore, kein Lookahead).
- 09.12.2026 (Cache v33): Dashboard-Heute: „Markt-Lage“ (NAS100/DAX: Lage zum Vortag, Tagesspanne in % ADR); Termine dort nur High USD/EUR/GBP/JPY/CNY/CHF + Medium USD/EUR.
- 09.12.2026 (Cache v34): News-Termine: High nur große Währungen (sonst nur nächste 12 Std.), große Quartalszahlen (≥ 100 Mrd. $, 7 Tage) unter den Terminen.
- 09.12.2026 (Cache v35): Neue Backtest-Session: „Tage“ = alle / News-Tage / nur CPI / NFP / FOMC (nur Archiv, Termine aus econ.js); bei Startzeit „Zufällig“ Start 45 Min. vor dem Termin (startTime 'ev:HH:MM'). Archiv-Quelle heißt jetzt „stündlich aktualisiert“, Tageskerzen zeigen Datum + Stand statt Fantasie-Uhrzeit.
- 09.12.2026 (Cache v36): Weltkugel-Fix: Landpunkte wurden bei Bildschirm-Skalierung ≠ 100 % doppelt skaliert (zweite, verschobene Kugel). Planet sitzt jetzt neben der Text-Tafel (opt.overlay), ohne Bögen/Mond, feinere Brennpunkte, max. 4 Beschriftungen, dezentere Länderfarben. .nojekyll: Dateien mit _ (data/markets/_NDX.json …) werden von GitHub Pages ausgeliefert (vorher 404 → Umweg über raw).

## 09.12.2026 – Prop-Firmen (v37)
- Neue Seite `#props` (src/props.js/.css): echte Angebote (Topstep, Apex, Take Profit Trader, FTMO), Stand 09.12.2026 mit Quelle je Zeile; Preise ohne verlässlichen Listenpreis = „siehe Website“.
- Monte-Carlo-Bestehenschance je Firma nach deren Regeln (Trailing EOD/intraday/statisch, Tageslimit, Mindesttage, Konsistenz, 2 Phasen) mit Journal-Werten; Kosten pro Pass; Button legt Konto im Funded-Tracker an.
- v38: Prop-Firmen mit Kontogrößen-Optionen (Topstep, Apex, TPT, MFFU, FTMO 1-/2-Step, FundingPips, The5ers), „Zur Firma“-Links, EUR→USD-Umrechnung über Live-EUR/USD, Gewinntage-Regel in der Simulation. Handbuch: Kapitel Prop-Firm-Regeln + „Firma & Kontogröße wählen“ und „Wo und wie kaufen“.
- v39: Neue Seite `#aktie` Aktien-Analyse (src/aktie.js/.css): 6 Kategorien mit offengelegten Faustregeln, DCF + Rückwärts-DCF, historisches KGV, eigene Checkliste/Kaufthese, Jarvis-Websuche. Daten: tools/fetch-fund.mjs (SEC 10-K + Yahoo), Workflow fund.yml (Di/Fr + bei Push), Wunschliste data/fund/wunsch.txt, Wochen-Kandidaten data/fund/top.json. Handbuch-Kapitel „Aktien fundamental analysieren“.
- v40: Börsenwert-Anzeige; Fundamentaldaten laufen (Yahoo, 4–5 Jahre; SEC blockt GitHub-Server mit 403). Alter Marktradar: Auto-Update (geplante Aufgabe) abgeschaltet. Neue geplante Aufgabe „Wochen-Ideen Trading“ (So 17:46, Push) liest data/fund/top.json + calendar.json.

## 10.12.2026 – Terminal-Ausbau (v41, live, Cache v41)
- Aktien-Analyse 2.0 (`src/aktie.js/.css`): Tabs Analyse · Screener · Vergleich · Watchlist (Zustand in `J.S.aktie`: tab, wl, cmp, sc, rng). Neu in der Analyse: Stärken/Schwächen, Piotroski F-Score (`AktienAnalyse.fscore`), Bär/Basis/Bulle-DCF (`scen`), Kaufzone (fairer Wert − 25 %), Kurschart mit 10-Monats-Linie und 1J/3J/5J/Max, Margen-Verlauf, Kurs & Risiko (`risk`: Rendite p. a., Schwankung, größter Absturz, Trend), Dividenden-Historie (`divs`), Verkaufsregel-Feld, „Bericht kopieren“, „Als Notiz“ (Research Desk), Jarvis „Bär vs. Bulle“. Screener aus `data/fund/top.json` (Feld `alle`, jetzt mit mcap, dy, om, roic, evEbit, f, vol, fair), Presets, Region, Score-Regler, Sortierung, Häkchen = Vergleich. Vergleich bis 4 Aktien inkl. 5-J.-Kursvergleich. Watchlist mit eigenem Limit und Status Kaufzone/unter fair/über fair. Jarvis-Werkzeug `aktien_watchlist` (J.aktieCtx).
- `tools/build-top.mjs` (neu) baut top.json mit `AktienAnalyse.row` – wird von fetch-fund.mjs aufgerufen, läuft auch einzeln.
- Trading-Rechner (`src/rechner.js/.css`, Seite #rechner, Handel → nach Risk Command, Zustand `J.S.rechner`): Positionsgröße (Futures mit Micro, CFD, Forex, Aktie), Erwartungswert/Breakeven/Kelly, exakte Verlustserien-Wahrscheinlichkeit (`Rechner.streakP`), Drawdown-Erholung, Zinseszins, Pivots (Klassisch/Fibonacci/Camarilla/Woodie, „Vortag laden“ aus agg 1d), Fibonacci, Kontrakt-Spezifikationen (CME/Eurex, Quelle je Zeile).
- Befehlspalette (`src/palette.js/.css`): Strg+K / ⌘K oder Lupe „Suchen“ in der Jarvis-Leiste – Seiten, Aktionen, Handbuch-Abschnitte, alle Aktien, „Jarvis fragen“. Letzte Einträge in localStorage `elr.pal`. Tastatur im Capture-Modus, damit Chart-Kürzel nicht greifen.
- Handbuch (`src/wissen.js/.css`, nach handbook.js gebaut): neue Kapitel Orders & Marktmechanik, Kerzen/Struktur/Chartmuster, Wirtschaftsdaten/Zinsen/News, Trading-Plan & Routinen; Abschnitte „Screener, F-Score und Watchlist“ (Aktien) und „Der Trading-Rechner“ (Risiko); Glossar +37 Begriffe, A–Z sortiert. test-v4.py auf 16 Kapitel angepasst.
- Setup-Statistik (`tools/build-setups.mjs` → `data/edge/<ID>-setups.json`, läuft in daten.yml nach build-edge; `src/setups.js/.css`, Tab „Setups“ in Markt-Statistik): ein Datensatz je Kassa-Tag seit 2020 (NAS100/US500/US30 9:30–16:00 NY, GER40 9:00–17:30), filterbar nach Zeitraum, Wochentag, Eröffnung. Karten: Gap-Schließung (nach Größe), Vortageshoch/-tief, Overnight-Levels, Initial Balance (Ausbruch, Weite in IB-Vielfachen), ORB 15/5 Min. (1R/2R, Erwartung, R-Kurve), Zeitpunkt Tageshoch/-tief. Laufende Session wird ausgelassen. Jarvis-Werkzeug `setup_statistik` + Auto-Kontext.
- Bekannte, schon vorher bestehende Testfehler: test-ui.py, test-live.py, test-v3.py (QA12), test-v4.py (Touch-Ziele Analyse).

## 10.12.2026 – Glas 2.0 + Fixes (v42, live, Cache v42)
- `src/glass.css` (als letztes gebaut): heller Modus mit farbigem Hintergrund (5 weiche Farbflächen), alle Karten/Kacheln als durchsichtiges Glas (`--g-bg` .42, blur 30px), Seitenleiste/Jarvis-Leiste/#side klares Glas, Tabs/Segmente überall als Glas-Spur mit weißer Pille, Eingabefelder und Standard-Knöpfe als Glas, Modale/Menüs Glas, sanftes Einblenden der Seiten. Dunkler Modus: gleiche Tab-Pillen. Handy: header.top bekommt KEIN backdrop-filter (sonst springt #mainNav nach oben).
- Setup-Statistik: Karte „Heute im Kontext“ (`EdgeStats.today`): heutige Kassa-Eröffnung bzw. letzter Kurs vs. Vortag, Häufigkeiten ähnlicher Tage (Gap-Schließung, Vortageshoch/-tief, grüner Tag), „heute schon passiert“.
- Fixes: Handy-Querüberlauf (Universum-Tab in der Jarvis-Leiste unter 520 px ausgeblendet, overflow-x: clip), Quartalszahlen-Tabelle „Nächste Termine“ scrollt auf dem Handy.

## 10.12.2026 – Journal-Übersicht (v43, live, Cache v43)
- `journal-plus.js`: Karte „Kontokurve“ über der Liste (#jxOver, `overview(list)`): Kontokurve der aktuellen Auswahl, Max. Drawdown, längste/aktuelle Serie, Long vs. Short (Netto, Anzahl, Trefferquote), beste Strategie, Ø Haltedauer. Zeilen zeigen jetzt Einstieg → Ausstieg, Dauer, Größe, Ausstiegsgrund und „lief bis +xR“ (MFE ≥ 0,5R ungenutzt).
- Fix: Short-Trades hatten kein sichtbares Richtungs-Badge (Klasse `.short` ist global versteckt) → jetzt `.d-long/.d-short`. KPI „Bester/schlechtester Tag“ bei nur einem Tag → „Tagesergebnis“.
- Handy: Filter + CSV/Sicherung hinter Knopf „Filter & Export“ (`#view-journal.jx-tb-open`), Jarvis-Hinweis kompakter.
- Getestete Strategien (Claude-Backtest 11.12.2026): `App.presetStrategies()` in src/notes.js (Gap-Fill, Initial-Balance-Ausbruch, ORB 15 Min Stop Mitte 2R, je mit Regeln + Backtest-Zahlen). `addPresetStrategies()` (aufgerufen in ui.js nach dem Laden) ergänzt sie einmalig; Merker localStorage `elr.presets`, gelöschte kommen nicht wieder.

## 17.12.2026 – Sound „Order Filled“ (v45, live, Cache v45)
- `src/sound.js` (`Sfx`, Web Audio, keine Dateien): kurzer Klick + zwei aufsteigende Töne beim Füllen einer Order; Long etwas heller, Short etwas tiefer. AudioContext wird beim ersten Klick/Tastendruck freigeschaltet (Browser-Regel).
- Ausgelöst in `App.handleEvents` (Limit/Stop-Fill beim Replay) und `App.placeOrder` (Market sofort). Ausstiege (TP/SL) machen bewusst keinen Ton.
- Einstellungen → Chart & Indikatoren → Replay: Ein/Aus (`settings.sound.fill`), Lautstärke 0–100 (`settings.sound.vol`), Knopf „Sound testen“.

## 17.12.2026 – „Von Claude gehandelt“ (v46, live, Cache v46)
- Session-Dialog (Backtests → Session öffnen): Häkchen „Von Claude gehandelt“ (`session.byClaude`). Die Trades dieser Session bleiben im Journal (nichts gelöscht), zählen aber nicht in Statistik, Analyse, Dashboard, Pass/XP und Shop-Payout.
- Helfer in app.js: `App.claudeReplays()`, `App.isClaude(j)`, `App.ownJournal()` (= sichtbares Journal ohne Claude-Trades). Statistik-Filter: „Alle meine Trades“ und „Nur von Claude gehandelt (n)“. Session-Karte zeigt Badge „von Claude“.
- Journal-Liste und Backtest-Liste zeigen weiterhin alles.

## 17.12.2026 – Planet 2.0 (v47, live, Cache v47)
- `NH.planet` in `src/news-hub.js` (News Intelligence): Planet etwas kleiner, damit Atmosphäre, Mond und Bahnen Platz haben. Neu: Einflug beim Öffnen, Sternenhimmel als Bild (Milchstraße, farbige Sterne, wenige funkelnde, gelegentlich Sternschnuppe), Nachtlichter der Städte (zufällige Landpunkte auf der Nachtseite, funkeln), warmer Dämmerungs-Saum an der Tag/Nacht-Grenze, Sonnenglanz auf dem Meer, hellerer Rand auf der Sonnenseite, zweilagige Atmosphäre, Längen- und Breitengrade, Mond mit Phase zur Sonne, zwei Umlaufbahnen mit Satelliten, animierte Datenbögen der heißesten Brennpunkte zur Wall Street (mit Lichtpuls), additiv leuchtende Lichtsäulen, Wellen an offenen Börsen.
- Schwache Geräte (≤4 Kerne oder Touch): weniger Bögen, keine Sternschnuppen, halb so viele Nachtlichter.
- 17.12.2026 (v48): Mond wieder entfernt (Eliano: sah nicht gut aus). Umlaufbahnen mit Satelliten bleiben.

## Systemzentrale (21.12.2026, live, sw.js Cache v56)
- `src/system.js` + `src/system.css` (in build.py): `EdgeSys.load()` holt die Ampel aller Projekte vom Systemwächter (Repo Visual-Netz-, `system/status.json`, alle 3 Std.); Fehlerprotokoll auf dem Gerät (`elr.errlog`, max. 40, window error/unhandledrejection); `Jarvis.persona()` bekommt die Systemlage angehängt (Jarvis beantwortet „Läuft alles?“, „Wie alt sind die Daten?“); Bewegung: Dashboard-Karten gestaffelt einblenden, Zahlen zählen hoch, Balken wachsen, Jarvis-Orb schimmert beim Denken.
- Copilot: Systemfragen („Läuft alles?“, „Wie alt sind die Daten?“, „Gab es Fehler?“) beantwortet Jarvis sofort aus EdgeSys.answer – ohne KI-Key; Chip „Läuft alles?“.
- Dashboard-Karte „System“ (dash.js `sysCard`): alle Projekte, Datenfrische dieser App, Hinweise, Fehlerliste dieses Geräts.
- Automatik: Taktgeber-Job in markt.yml/daten.yml (werktags plant jeder Lauf nach 50 Min. den nächsten, weil GitHub geplante Läufe oft ausfallen lässt); fetch-earnings.mjs überspringt hängende Server und hat 10 Min. Deadline, alte Werte bleiben.

- Jarvis-Brücke v2 (jarvis-bridge.js): Payload hat zusätzlich `system` (gesamt, geprueft, projekte[{name,ampel}], daten[{name,ampel,text}], hinweise, fehler, letzterFehler); v1-Felder unverändert. EdgeSys.load() stößt nach neuem Status einen Push ans HUD an. Ampel-Zustände: ok, warnung, fehler, unbekannt, pausiert, lokal.
- Datenkreis (`src/flow.js`, Styles in system.css `.dz-flow`): Live-Canvas oben in der Systemkarte. 3D seit v53: schräg liegender Ring (120 Punkte + Innenring) mit Perspektive, Tiefensortierung und Bodenschatten; Pakete starten im festen Takt reihum, gleiten weich (easeInOutCubic) mit Schweif; Dichter seit v55 (300 Ringpunkte, 150 Innenring, 360 Staubpunkte, Takt 0,42–0,13 s); drehbar seit v54 (waagerecht ziehen dreht, senkrecht mit Maus kippt, Doppelklick zurück, Nachlauf); Farbknöpfe oben rechts: Gold (Standard), Rot, Ampel (bunt) – gemerkt in `elr.flowFarbe`. Pakete kommen aus den Datenquellen (Farbe = Ampel, Menge = Frische), kreisen und gehen an Dashboard/Jarvis/Journal/HUD. Echte Ereignisse: `EdgeFlow.pulse(k)` – Jarvis denkt, Journal/Sessions speichern, Dashboard öffnen, Push ans HUD (jarvis-bridge), Fehler (rot). Läuft nur sichtbar (IntersectionObserver), Handy mit Kurznamen, „Bewegung reduzieren“ = Standbild.

### Prüfrunde 21.12. (v56, Team aus Kontrolleur/Kritiker/Ideen-Sucher/Verbesserer)
- Datenkreis fehlertolerant (leere Quellen, try/catch im Frame, kein Intervall-Leck), Fehler-Pakete violett, Linien im Akzent.
- Copilot-Sofortantwort nur bei klaren Statusfragen (Tests in test-core.js).
- Daten-Bots: Speichern übersteht auch geändert/gelöscht-Konflikte; Taktgeber ignoriert Push-Läufe als Nachfolger.
- Neu: `.github/workflows/wachhund.yml` (alle 30 Min., startet Marktdaten/Kursdaten neu, wenn 90 Min. kein Lauf).

## 25.12.2026 – Strategie-Labor, Trade-Rat, Kurs-Depot, neuer Feinschliff (v57, live, Cache v59)
- **Kurs-Depot** (`src/depot.js`, `tools/build-bin.mjs`): Jeder Archiv-Monat liegt zusätzlich als `data/bin/<ID>/<JJJJ-MM>.elb` (verlustfrei, 51 statt 131 MB; Aufbau im Kopf von build-bin.mjs, Prüfung `node tools/build-bin.mjs --pruefen`), Verzeichnis `data/bin/index.json` = `m[ID][Monat] = [Prüfsumme, Bytes, Kerzen, Prüfsumme der Quelle]`. Läuft in daten.yml direkt nach fetch-data, baut nur geänderte Monate. Die App lädt und entpackt im Web Worker und merkt sich Monate in IndexedDB `elr-kurse`; `Archive.month` nimmt zuerst das Depot, sonst wie früher die csv.gz. „Daten laden → Archiv → Offline speichern“ legt einen ganzen Markt aufs Gerät. GitHub Pages liefert bei vielen Dateien auf einmal zeitweise 503: `get()` wiederholt bis zu 6-mal, abwechselnd Pages und raw.githubusercontent.com. Zwei Arbeiter: `load` (Chart), `calc` (Labor), dazu `rat`; der Worker-Code entsteht aus `labFactory`/`ratFactory`/`depotHost` per toString – diese Funktionen dürfen nichts von außen benutzen.
- **Strategie-Labor** (`src/labor-core.js` Rechenkern, `src/labor.js/.css`, Seite `#labor`, Research): 10 Auslöser (ORB, Liquidity Sweep, IFVG, FVG, Vortag/Overnight brechen, VWAP-Rückeroberung, VWAP-Band, EMA, Gap, Uhrzeit), 11 Vorlagen, Stop/Ziel/Filter/Kosten einstellbar, rechnet bei jeder Änderung alle Tage seit 2020 auf 1-Minuten-Kerzen neu. Regeln: Signal auf Schluss, Einstieg nächste Minute, Stop vor Ziel in derselben Minute, Lücken zum schlechteren Kurs. Auswertung: Urteil, Gegenprobe-Zeitraum, Zufalls-Test (gleiche Trades, Richtung gewürfelt), Monte-Carlo-Rückschlag, Jahre/Monate, Zeiten, Varianten-Raster, Trade-Liste mit „Ansehen“ (öffnet den Tag im Replay, `App.labTrade` erscheint erst ab dem Einstieg). Zustand `J.S.labor`.
- **Trade-Rat** (`src/rat-core.js`, `src/rat.js/.css`, Seite `#rat`, Handel): 20 Agenten (Liste `AG`), 720 Varianten (Richtung × Einstieg × Stop × Ziel × Haltedauer) auf allen Tagen, Bewertung an „Zwillings-Tagen“ (7 Merkmale), Auswahl auf den älteren 65 %, Gegenprobe auf den neueren 35 %, Zufalls-Test mit 120 Ziehungen. News/Termine/COT/Quartalszahlen sind Stimmen und Warnungen, nicht Teil der Prozentzahl. Märkte: 5 Archiv-Märkte (15-Min.-Auflösung) und 26 weitere aus data/markets (Tageskerzen, ~2 Jahre). Zustand `J.S.rat`.
- **Trade-Rat im Jarvis-HUD**: Modul `jarvis/hud/modules/trade-rat.js` (in `MODS` von hud/index.html) zeigt `…/?hud=1&acc=r,g,b#rat` als Reiter: immer dunkel, ohne Menüs, mehr Partikel, Farbe des HUD-Looks.
- **Feinschliff** (`src/pro.css`, letzte CSS-Datei): ruhiger Hintergrund, Charts als abgesetzte Karten, keine Unschärfe mehr je Karte (flüssiger auf iPad/Handy), Handy-Leisten decken voll, Kopfzeile im Chart-Bereich auf dem Handy weg, iPad: Seitenleiste im Chart-Bereich automatisch schmal. chart.js: Verlauf statt Block für Sessions, POC nur noch am Profil kräftig (war mit dem VWAP zu verwechseln), runde Preis-Schilder, Wasserzeichen, Linie zum letzten Kurs; behoben: durchscheinende Reste des vorigen Bildes im hellen Design.
- sw.js: hängt das Netz länger als 2,5 s, startet die App aus dem Speicher.
- Tests: `node test-labor.js` (74 Prüfungen, u. a. abgeschnittene/verfälschte Zukunft ändert kein Signal, jeder Trade einzeln nachgerechnet). Sicherungspunkt vor dem Umbau: Branch `sicherung-vor-v57`.

## 26.12.2026 – Geteilter Bildschirm und Agenten-Team (v58, live, Cache v60)
- **Geteilter Bildschirm** (`src/kacheln.js/.css`, Vorbild: `fenster.js` im Jarvis-HUD): bis zu vier Bereiche gleichzeitig ab 861 px Breite. Dazunehmen: Strg-/Mittelklick, Plus in der Seitenleiste, langes Drücken (iPad), Knopf „Teilen“ oben, Suche mit Strg+Eingabe. Normaler Klick = eine Ansicht. Kopf ziehen tauscht, Trennlinien ziehen, Alt+1–4 springt, Alt+Eingabe groß/zurück. Links in einer Kachel öffnen in dieser Kachel. Eigene Anordnungen in `J.S.flaechen` (Sync), aktuelle Teilung in localStorage `elr.kacheln`.
  - Alles läuft im selben Dokument (keine iframes): `App.sicht` = sichtbare Bereiche, `App.view` = aktiver (Tastatur), `App.zeigt(v)` statt `App.view === v` verwenden. `UI.setViews(liste, aktiv)` / `UI.renderView(v)`; Entscheidung, was offen bleibt: `Kacheln.plan(v)`.
  - Jarvis-Bereiche: `J.show/hide/again(v)` können mehrere gleichzeitig. Jede Funktion `J.V.x = (el) => {` beginnt mit `const { $, $$ } = J.im(el);` – neue Bereiche genauso anfangen, sonst sucht `$` im falschen Bereich. `J.refreshState()` statt `J.loadState()`, solange Bereiche offen sind (behält die Objekte, übernimmt nur vom Sync Ersetztes).
  - Schmale Kacheln: build.py legt hinter jedes `@media (max-width: N)` automatisch ein `@container kachel (max-width: N)`. Der Chart ist kein Container, er bekommt `kk-schmal` (< 980 px: Ticket klappt ein, Kaufen/Verkaufen in der Replay-Leiste) und `kk-eng`.
  - Nach `saveJournal/saveSessions/saveStrategies` zeichnen sich die Nachbar-Kacheln neu (nicht, solange man darin tippt).
- **Agenten-Team** (`src/agenten-core.js` Rechenkern, `src/agenten.js/.css`, Seite `#agenten`, Handel): 11 Agenten prüfen das Journal, dazu Aufpasser (laufendes Replay, nur bis zur aktuellen Kerze; Meldung im Chart standardmäßig aus) und Strategie-Jäger (132 Varianten je Markt im eigenen Arbeiter `jagd`, Auswahl nur bis 2023, Gegenprobe ab 2024). Muster werden mit Permutation über alle Gruppen gegen Zufall geprüft, der Gegenredner prüft Hälften und Ausreißer; nur was hält, kommt zu „Als Nächstes“. Kein KI-Key nötig, „Jarvis erklären lassen“ ist optional. Von Claude gehandelte Sessions zählen nicht.
- Behoben: Im Blind-Modus zeigte das Journal (Ansichten Tage/Kalender, Wochentag-Heatmap) das Datum der laufenden Session.
- Tests: `node test-agenten.js`, `python3 test-kacheln.py` (startet eigenen Server, ~3 Min.). Sicherungspunkt: Branch `sicherung-vor-v60`.

## 29.12.2026 – Tradeify-Simulator (v61, erst /beta/)
- `src/tradeify.js/.css`, Seite `#tradeify` („Tradeify-Konten“, Handel): Select Eval → Funded Daily/Flex → Payouts, 25K–150K, Regeln und Preise Stand 29.12.2026 (help.tradeify.co). Codes mit Ablaufdatum in `TF.CODES` (verschwinden von selbst).
- Konten liegen in `App.settings.tf` (nur dieses Gerät). Aktives Konto wird bei jedem Replay-Start angehängt (NAS100/US500/US30/Gold, Micro oder Mini), setzt pv/tick, lehnt Regelbrüche ab (Limit, Hedging, Tageslimit, Tagesende) und prüft die Verlustgrenze mit offenem Verlust.
- Haken in app.js: startReplayAt, forceStopReplay, costCfg, advanceTo, placeOrder, buildOrder, recordClosed, renderProp, balance, resumeState/restoreReplay.
- Nicht simuliert: Aktivität 1 Trade/Woche, max. 5 Funded-Konten, Prüfung durch Tradeify.
