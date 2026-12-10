/* Wissen+ (Dez 2026): vier neue Handbuch-Kapitel und ein erweitertes Glossar.
   Wird direkt nach handbook.js gebaut, setzt die Kapitel vor das Glossar und baut das Glossar neu (A–Z sortiert).
   Nur Allgemeinwissen und offizielle Termine/Regeln; Faustregeln sind als solche gekennzeichnet. */
'use strict';
{
  const tbl = (head, rows) => '<div class="hb-tblw"><table class="hb-tbl"><thead><tr>' + head.map(h => '<th>' + h + '</th>').join('') + '</tr></thead><tbody>' + rows.map(r => '<tr>' + r.map(c => '<td>' + c + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>';
  const check = (items) => '<ul class="hb-check">' + items.map(i => '<li>' + i + '</li>').join('') + '</ul>';

  const NEU = [
    { id: 'mechanik', titel: 'Orders & Marktmechanik', kurz: 'Ordertypen, Spread, Liquidität, Slippage, Gaps, Hebel und Margin, Kontraktverfall und Rollover.', abschnitte: [
      { id: 'ordertypen', titel: 'Ordertypen im Detail', html:
        '<p><b>Was ist das?</b> Mit dem Ordertyp legst du fest, <i>wie</i> deine Order ausgeführt wird – sofort zu jedem Preis, nur zu deinem Preis oder erst ab einem bestimmten Preis.</p>' +
        tbl(['Order', 'Wird ausgeführt …', 'Vorteil', 'Risiko'], [
          ['<b>Market</b>', 'sofort zum besten verfügbaren Preis', 'garantierte Ausführung', 'Preis nicht garantiert (Slippage)'],
          ['<b>Limit</b>', 'nur zu deinem Preis oder besser', 'Preis garantiert, kein Spread-Verlust', 'evtl. gar keine Ausführung'],
          ['<b>Stop (Stop-Market)</b>', 'wird beim Stop-Preis zur Market-Order', 'du kommst sicher raus/rein', 'bei schnellen Märkten und Gaps deutlich schlechter'],
          ['<b>Stop-Limit</b>', 'wird beim Stop-Preis zur Limit-Order', 'Preis begrenzt', 'kann übersprungen werden – du bleibst im Verlust-Trade'],
          ['<b>Trailing-Stop</b>', 'Stop läuft im festen Abstand mit dem Preis mit', 'sichert Gewinne automatisch', 'wird im normalen Rauschen ausgelöst, wenn zu eng'],
          ['<b>OCO</b>', '„One cancels other“: zwei Orders, die eine löscht die andere', 'Ziel und Stop gleichzeitig im Markt', '–'],
          ['<b>Bracket</b>', 'Einstieg + automatisch Stop und Ziel (als OCO)', 'kein Trade ohne Stop', 'falsch gesetzte Abstände gelten sofort'],
        ]) +
        hbBox('faust', '<p>Für den <b>Stop-Loss</b> nimmt man fast immer eine Stop-<b>Market</b>-Order: Lieber etwas Slippage als gar nicht rauskommen. Stop-Limit nur, wenn du das Risiko des Überspringens bewusst trägst.</p>') +
        '<p><b>Gültigkeit:</b> <i>Tag</i> = verfällt zum Handelsschluss, <i>GTC</i> (good till cancelled) = bleibt bis du sie löschst. Bei Prop-Firmen sind Orders über Nacht oder über das Wochenende oft verboten – Regeln prüfen.</p>' },
      { id: 'spread-liquiditaet', titel: 'Spread und Liquidität', html:
        '<p><b>Spread</b> ist der Abstand zwischen bestem Kauf- (' + hbL('bid-ask', 'Bid') + ') und Verkaufsangebot (Ask). Wer mit einer Market-Order kauft, zahlt das Ask; wer sofort wieder verkauft, bekommt nur das Bid – der Spread ist also eine versteckte Gebühr.</p>' +
        '<p><b>Liquidität</b> heißt: Wie viel kann gehandelt werden, ohne den Preis zu bewegen? Im NQ oder ES liegen zur US-Handelszeit meist viele Kontrakte auf jeder Preisstufe, der Spread ist dann in der Regel 1 Tick. Nachts, an Feiertagen und kurz vor/nach wichtigen Zahlen wird das Orderbuch dünn: Spreads werden breiter, Kurse springen.</p>' +
        hbBox('merke', '<p>Dünne Liquidität = größere Slippage, breitere Spreads, mehr Fehlausbrüche. Deine Backtest-Ergebnisse aus ruhigen Phasen gelten dort nur eingeschränkt.</p>') },
      { id: 'slippage-gaps', titel: 'Slippage und Kurslücken (Gaps)', html:
        '<p><b>Slippage</b> ist der Unterschied zwischen dem Preis, den du erwartet hast, und dem, den du bekommst. Sie entsteht bei Market- und Stop-Orders, vor allem bei schnellen Bewegungen und wenig Liquidität.</p>' +
        '<p><b>Gap</b> (Kurslücke): Der Preis springt, ohne dazwischen zu handeln – etwa übers Wochenende, bei Aktien über Nacht oder bei Futures nach der täglichen Pause. Liegt dein Stop in der Lücke, wirst du zum ersten verfügbaren Preis ausgeführt, der deutlich schlechter sein kann.</p>' +
        hbBox('achtung', '<p>Ein Stop-Loss begrenzt den Verlust <b>nicht</b> garantiert auf den geplanten Betrag. Rechne im Backtest mit Slippage (in Edge Lab unter Kosten einstellbar) und halte über Wochenenden und große Termine kleinere Positionen.</p>') },
      { id: 'hebel-margin', titel: 'Hebel und Margin', html:
        '<p>Bei Futures zahlst du nicht den vollen Kontraktwert, sondern hinterlegst eine <b>Margin</b> (Sicherheitsleistung). Ein NQ bewegt bei einem Nasdaq-Stand von 20.000 Punkten einen Gegenwert von 20.000 × 20 $ = 400.000 $ – die Margin beträgt nur einen Bruchteil davon. Das ist der <b>Hebel</b>.</p>' +
        '<ul><li><b>Initial Margin:</b> nötig, um eine Position zu eröffnen.</li><li><b>Maintenance Margin:</b> Mindestbetrag, um sie zu halten; fällt das Konto darunter, kommt ein Margin Call oder der Broker schließt zwangsweise.</li><li><b>Intraday-Margin:</b> Viele Broker verlangen tagsüber weniger als die Börse – über Nacht gilt wieder die volle Börsen-Margin.</li></ul>' +
        hbBox('faust', '<p>Wie viel Hebel möglich ist, ist egal – entscheidend ist dein <b>Risiko je Trade</b> (Abstand zum Stop × Punktwert × Menge). Rechne es mit dem ' + '<a href="#rechner">Trading-Rechner</a> aus, bevor du handelst.</p>') },
      { id: 'verfall-rollover', titel: 'Kontraktverfall und Rollover', html:
        '<p>Index-Futures wie NQ, ES, YM und RTY sowie der DAX-Future laufen quartalsweise: <b>März (H), Juni (M), September (U), Dezember (Z)</b>. Der Verfall ist jeweils am dritten Freitag des Monats. Ein Kontrakt heißt deshalb z. B. <code>NQH7</code> = Nasdaq-Future März 2027.</p>' +
        '<p>Etwa eine Woche vor dem Verfall wandert das Handelsvolumen in den nächsten Kontrakt (<b>Rollover</b>). Ab dann solltest du den neuen Monat handeln – der alte wird dünn. Die beiden Kontrakte haben wegen Zinsen und Dividenden einen leicht unterschiedlichen Preis; deshalb springen „durchgehende“ Charts beim Wechsel manchmal.</p>' +
        hbBox('merke', '<p>Levels aus dem alten Kontrakt (Vortageshoch, POC …) passen nach dem Rollover nicht 1:1 zum neuen – den Preisabstand der beiden Monate beachten.</p>') },
      { id: 'futures-cfd-aktie', titel: 'Futures, CFDs und Aktien im Vergleich', html:
        tbl(['', 'Future', 'CFD', 'Aktie'], [
          ['Gehandelt an', 'Börse (CME, Eurex)', 'beim Broker (außerbörslich)', 'Börse'],
          ['Kosten', 'Gebühr je Kontrakt + Spread', 'Spread, über Nacht Finanzierung', 'Ordergebühr + Spread'],
          ['Hebel', 'hoch (Margin)', 'hoch, je nach Broker/Regulierung', 'ohne Kredit keiner'],
          ['Größe', 'feste Kontrakte (Micro = 1/10)', 'frei wählbar, oft 0,01 Lot', 'Stückzahl'],
          ['Typisch für', 'Daytrading, Prop-Firmen', 'kleine Konten, viele Märkte', 'Langfrist-Anlage, Swing'],
        ]) + '<p>Prop-Firmen im Futures-Bereich handeln über echte Börsenkontrakte (meist simuliert in der Challenge), CFD-Prop-Firmen über CFDs ihres Partner-Brokers. Die Preise ähneln sich, Handelszeiten und Kosten können abweichen.</p>' }
    ] },

    { id: 'muster', titel: 'Kerzen, Struktur & Chartmuster', kurz: 'Kerzen lesen, wichtige Kerzenformationen, Marktstruktur, Liquidität und klassische Chartmuster – mit ihren Grenzen.', abschnitte: [
      { id: 'kerzen-lesen', titel: 'Eine Kerze lesen', html:
        '<p>Jede Kerze zeigt Eröffnung, Hoch, Tief und Schluss eines Zeitraums. Der <b>Körper</b> ist der Bereich zwischen Eröffnung und Schluss, die <b>Dochte</b> zeigen, wie weit der Preis zwischendurch gelaufen ist.</p>' +
        '<ul><li><b>Großer Körper, kleine Dochte:</b> eine Seite hatte klar die Kontrolle.</li><li><b>Langer Docht:</b> Der Preis wurde in diese Richtung abgelehnt – dort kam Gegenseite rein.</li><li><b>Kleiner Körper, Dochte auf beiden Seiten:</b> Unentschlossenheit.</li></ul>' +
        hbBox('merke', '<p>Eine Kerze ohne Ort ist bedeutungslos. Ein Ablehnungsdocht an einem wichtigen Level (Vortageshoch, VAH, VWAP-Band) zählt viel mehr als mitten in der Range.</p>') },
      { id: 'kerzenmuster', titel: 'Wichtige Kerzenformationen', html:
        tbl(['Formation', 'So sieht sie aus', 'Was sie zeigen kann'], [
          ['<b>Doji</b>', 'Eröffnung ≈ Schluss, Dochte oben und unten', 'Gleichgewicht, mögliche Wende nach starkem Lauf'],
          ['<b>Hammer / Pin Bar unten</b>', 'kleiner Körper oben, langer Docht nach unten', 'Ablehnung tieferer Preise'],
          ['<b>Shooting Star / Pin Bar oben</b>', 'kleiner Körper unten, langer Docht nach oben', 'Ablehnung höherer Preise'],
          ['<b>Marubozu</b>', 'großer Körper fast ohne Dochte', 'starke Kontrolle einer Seite, oft Fortsetzung'],
          ['<b>Engulfing</b>', 'Körper umschließt den Körper der Vorkerze in Gegenrichtung', 'Wechsel der Kontrolle'],
          ['<b>Inside Bar</b>', 'Hoch und Tief innerhalb der Vorkerze', 'Zusammenziehen vor einer Bewegung; Ausbruch handeln'],
          ['<b>Morning / Evening Star</b>', 'starke Kerze, kleine Kerze, starke Gegenkerze', 'dreiteilige Wende'],
        ]) +
        hbBox('achtung', '<p>Kerzenformationen allein haben in Studien kaum einen verlässlichen Vorteil. Nutze sie als <b>Auslöser</b> an einem Level, das du vorher geplant hast – und prüfe das im Backtest mit genug Trades.</p>') },
      { id: 'marktstruktur', titel: 'Marktstruktur: Trend oder Range?', html:
        '<p><b>Aufwärtstrend:</b> höhere Hochs und höhere Tiefs. <b>Abwärtstrend:</b> tiefere Hochs und tiefere Tiefs. <b>Range:</b> Hochs und Tiefe ungefähr auf gleicher Höhe.</p>' +
        '<p>Ein <b>Strukturbruch</b> (Break of Structure) entsteht, wenn der Preis ein relevantes Tief im Aufwärtstrend (bzw. Hoch im Abwärtstrend) per Schlusskurs bricht. Das ist oft der erste Hinweis, dass sich der Trend ändert – aber noch keine Bestätigung.</p>' +
        hbBox('faust', '<p>Im Trend: mit dem Trend auf Rücksetzer kaufen/verkaufen (' + hbL('setup-pullback', 'Trend-Pullback') + '). In der Range: an den Kanten gegen die Bewegung, Ziel Mitte oder andere Kante (' + hbL('setup-fehlausbruch', 'Fehlausbruch') + '). Die meisten Verluste entstehen, wenn man Range-Taktik im Trend nutzt oder umgekehrt.</p>') },
      { id: 'liquiditaet-sweep', titel: 'Levels, Stops und Liquiditäts-Sweeps', html:
        '<p>Über offensichtlichen Hochs und unter offensichtlichen Tiefs liegen viele Stop-Orders. Läuft der Preis dorthin, werden sie ausgelöst – das erzeugt kurz viel Volumen in eine Richtung. Kehrt der Preis danach schnell zurück, spricht man von einem <b>Sweep</b> oder Fehlausbruch.</p>' +
        '<ul><li>Gleiche Hochs/Tiefs („Double Top“ auf kleinem Zeitrahmen) sind besonders beliebte Stop-Zonen.</li><li>Ein Sweep mit sofortiger Rückkehr in die Range + ' + hbL('absorption', 'Absorption') + ' im Orderflow ist eines der saubersten Fehlausbruch-Signale.</li><li>Setze deinen eigenen Stop nicht genau dorthin, wo alle ihn haben – mit etwas Abstand hinter die Struktur.</li></ul>' },
      { id: 'chartmuster', titel: 'Klassische Chartmuster', html:
        tbl(['Muster', 'Typ', 'Auslöser', 'Ziel (Faustregel)'], [
          ['<b>Doppel-Top / -Boden</b>', 'Umkehr', 'Bruch der Nackenlinie (Tief/Hoch dazwischen)', 'Höhe des Musters ab Nackenlinie'],
          ['<b>Kopf-Schulter</b>', 'Umkehr', 'Bruch der Nackenlinie', 'Abstand Kopf–Nackenlinie'],
          ['<b>Flagge / Wimpel</b>', 'Fortsetzung', 'Ausbruch in Trendrichtung', 'Länge des Fahnenmasts'],
          ['<b>Dreieck</b>', 'meist Fortsetzung', 'Schlusskurs außerhalb der Linie', 'breiteste Stelle des Dreiecks'],
          ['<b>Keil</b>', 'oft Umkehr', 'Bruch gegen die Keilrichtung', 'Beginn des Keils'],
        ]) +
        hbBox('merke', '<p>Mustermaße sind grobe Orientierung, keine Gesetze. Ein Muster gilt erst nach dem Auslöser – vorher ist es nur eine Vermutung. Fehlgeschlagene Muster (Ausbruch, der sofort zurückkommt) sind oft das bessere Signal in die Gegenrichtung.</p>') },
      { id: 'zeitrahmen', titel: 'Mehrere Zeitrahmen kombinieren', html:
        '<p>Bewährt ist ein Dreischritt: <b>höherer Zeitrahmen</b> (Tag/4 Std.) für Richtung und Levels, <b>mittlerer</b> (1 Std./15 Min.) für die Struktur, <b>kleiner</b> (5/1 Min.) nur für den Einstieg.</p>' +
        hbBox('praxis', '<p>In Edge Lab kannst du 2 oder 4 Charts mit verschiedenen Zeitrahmen nebeneinander öffnen; im Replay laufen alle synchron, ohne Blick in die Zukunft.</p>') }
    ] },

    { id: 'makro', titel: 'Wirtschaftsdaten, Zinsen & News', kurz: 'CPI, NFP, FOMC und Co.: wann sie kommen, was sie bedeuten, wie Märkte reagieren und wie du sie handelst (oder meidest).', abschnitte: [
      { id: 'termine-uebersicht', titel: 'Die wichtigsten Termine', html:
        tbl(['Termin', 'Was', 'Wann (US-Zeit)', 'Deutsche Zeit (meist)'], [
          ['<b>CPI</b> (Verbraucherpreise)', 'Inflation, besonders Kern-CPI ohne Energie/Lebensmittel', 'monatlich, 8:30 ET', '14:30'],
          ['<b>NFP</b> (Arbeitsmarktbericht)', 'neue Stellen außerhalb der Landwirtschaft, Arbeitslosenquote, Stundenlöhne', 'meist 1. Freitag im Monat, 8:30 ET', '14:30'],
          ['<b>FOMC</b> (Fed-Zinsentscheid)', 'Leitzins, Statement; Pressekonferenz 30 Min. später', '8× pro Jahr, 14:00 ET', '20:00 (PK 20:30)'],
          ['<b>PCE</b>', 'die Inflationsrate, auf die die Fed offiziell schaut', 'monatlich, 8:30 ET', '14:30'],
          ['<b>Erstanträge Arbeitslosenhilfe</b>', 'Jobless Claims, schneller Arbeitsmarkt-Puls', 'jeden Donnerstag, 8:30 ET', '14:30'],
          ['<b>ISM-Einkaufsmanager</b>', 'Stimmung in Industrie/Dienstleistung (über 50 = Wachstum)', 'Anfang des Monats, 10:00 ET', '16:00'],
          ['<b>BIP</b> (GDP)', 'Wirtschaftswachstum des Quartals', 'vierteljährlich, 8:30 ET', '14:30'],
          ['<b>EZB-Zinsentscheid</b>', 'Leitzins Euroraum; Pressekonferenz 30 Min. später', 'etwa alle 6 Wochen', '14:15 (PK 14:45)'],
        ]) +
        '<p>Die deutsche Uhrzeit verschiebt sich um eine Stunde, wenn die USA und Europa die Uhren an unterschiedlichen Tagen umstellen (März/Oktober–November). Alle aktuellen Termine mit Countdown findest du unter <a href="#news">News Intelligence</a>, die historische Kursreaktion unter <a href="#edge">Markt-Statistik</a>.</p>' },
      { id: 'erwartung', titel: 'Erwartung schlägt Ergebnis', html:
        '<p>Märkte reagieren nicht auf die Zahl selbst, sondern auf die <b>Überraschung</b> gegenüber dem Konsens (der durchschnittlichen Prognose der Analysten). Eine hohe Inflationsrate, die genau so erwartet wurde, bewegt kaum etwas – eine etwas niedrigere als erwartet kann den Nasdaq stark steigen lassen.</p>' +
        '<ul><li>Auch <b>Revisionen</b> der Vormonate zählen (vor allem beim NFP).</li><li>Beim CPI schaut der Markt meist mehr auf den <b>Kern</b> (ohne Energie und Lebensmittel) und die Veränderung zum Vormonat.</li><li>Die erste Bewegung nach der Zahl ist oft hektisch und dreht nicht selten – die Richtung nach 15–30 Minuten ist häufig aussagekräftiger.</li></ul>' },
      { id: 'zinsen-maerkte', titel: 'Zinsen, Dollar und Aktienindizes', html:
        '<p>Vereinfacht: <b>Steigende Anleiherenditen</b> machen zukünftige Gewinne heute weniger wert – das trifft vor allem wachstumsstarke Tech-Aktien und damit den Nasdaq. Fallende Renditen helfen ihm meist. Ein <b>starker Dollar</b> belastet oft Gold und die Gewinne internationaler US-Konzerne.</p>' +
        tbl(['Überraschung', 'Renditen', 'Nasdaq (Tendenz)', 'Gold (Tendenz)'], [
          ['Inflation höher als erwartet', '↑', '↓', 'gemischt'], ['Inflation niedriger als erwartet', '↓', '↑', '↑'],
          ['Arbeitsmarkt viel stärker', '↑', 'gemischt (gut für Wirtschaft, schlecht für Zinssenkungen)', '↓'], ['Fed klingt strenger („hawkish“)', '↑', '↓', '↓'], ['Fed klingt lockerer („dovish“)', '↓', '↑', '↑'],
        ]) +
        hbBox('achtung', '<p>Das sind Tendenzen, keine Regeln. Je nach Marktphase reagieren Märkte anders – z. B. wenn Rezessionsangst wichtiger ist als Inflation. Schau dir in der Markt-Statistik an, wie der NAS100 bei den letzten Terminen wirklich reagiert hat.</p>') },
      { id: 'risk-on-off', titel: 'Risk-on, Risk-off und der VIX', html:
        '<p><b>Risk-on:</b> Anleger kaufen riskantere Anlagen (Aktien, besonders Tech, Krypto). <b>Risk-off:</b> Flucht in „sichere Häfen“ – Staatsanleihen, oft Gold, Yen, Franken, Dollar.</p>' +
        '<p>Der <b>VIX</b> misst die vom Optionsmarkt erwartete Schwankung des S&P 500 für die nächsten 30 Tage. Steigt er stark, ist Angst im Markt: Kerzen werden größer, Stops müssen weiter, Positionen kleiner.</p>' +
        hbBox('faust', '<p>Bei hohem VIX die Positionsgröße so verkleinern, dass das Risiko in Geld gleich bleibt – der Stop in Punkten wird ja größer.</p>') },
      { id: 'news-handeln', titel: 'News handeln – oder meiden?', html:
        check(['Vor dem Handelstag die High-Impact-Termine prüfen (News Intelligence warnt 45 Min. vorher).', 'Prop-Regeln lesen: Manche Firmen verbieten Trades kurz vor/nach wichtigen Zahlen.', 'Offene Trades vor der Zahl: Stop eng nachziehen, Teilgewinn nehmen oder schließen – Slippage kann den Stop weit überspringen.', 'Neue Trades frühestens nach der ersten hektischen Bewegung, wenn eine klare Struktur entsteht.', 'Auf News-Tagen ist die Tagesspanne meist größer: Ziele dürfen weiter sein, Größe kleiner.']) +
        hbBox('praxis', '<p>Unter „Neue Backtest-Session“ kannst du gezielt CPI-, NFP- oder FOMC-Tage aus dem Archiv üben – Start 45 Minuten vor dem Termin.</p>') }
    ] },

    { id: 'routine', titel: 'Trading-Plan & Routinen', kurz: 'Was in deinen Trading-Plan gehört, Checklisten vor dem Markt, vor dem Trade und danach, und der Weg vom Backtest zum Live-Konto.', abschnitte: [
      { id: 'trading-plan', titel: 'Was in einen Trading-Plan gehört', html:
        '<p>Ein Trading-Plan ist dein Regelwerk, schriftlich und vorher festgelegt. Er nimmt dir Entscheidungen ab, wenn du unter Stress stehst.</p>' +
        tbl(['Baustein', 'Beispiel'], [
          ['Märkte & Zeiten', 'nur NQ, nur 15:30–17:30 Uhr deutscher Zeit'], ['Setups', 'maximal 2–3 klar beschriebene Setups mit Bildern'],
          ['Risiko', '0,5–1 % je Trade, max. 2 % pro Tag, max. 3 Trades'], ['Stop-Regel', 'nach 2 Verlusten in Folge Pause / Tagesende'],
          ['Ausstieg', 'Ziel fest oder Teilausstieg bei 1R, Rest mit Struktur'], ['Ausnahmen', 'keine Trades 15 Min. vor/nach CPI, NFP, FOMC'],
          ['Auswertung', 'täglich Journal, wöchentlich Rückblick'],
        ]) + hbBox('praxis', '<p>Speichere deine Regeln unter <a href="#strategien">Strategien</a> (mit Checkliste) und unter <a href="#risk">Risk Command</a> (Tageslimits). Das Journal prüft dann automatisch, ob du dich daran gehalten hast.</p>') },
      { id: 'pre-market', titel: 'Checkliste vor dem Markt', html:
        check(['Termine heute? Uhrzeit, Erwartung (<a href="#news">News</a>)', 'Wo steht der Markt? Vortageshoch/-tief, Overnight-Range, Wochenlevels (<a href="#edge">Markt-Statistik</a>)', 'Wie groß ist die erwartete Tagesspanne (ADR)?', 'Bias: Über/unter wichtigen Levels? Was müsste passieren, damit ich falsch liege?', 'Plan A und Plan B mit konkreten Levels aufschreiben (Tagebuch im Journal)', 'Bin ich ausgeschlafen und ruhig? Wenn nicht: kleinere Größe oder nicht handeln']) },
      { id: 'pre-trade', titel: 'Checkliste vor jedem Trade', html:
        check(['Ist es eines <b>meiner</b> Setups – oder nur ein Gefühl?', 'Passiert es an einem geplanten Level?', 'Wo ist die Idee falsch? → dort der Stop', 'Wie groß darf die Position sein? (<a href="#rechner">Trading-Rechner</a>)', 'Lohnt sich das Ziel? Mindestens 1,5–2 R bis zum nächsten Hindernis', 'Kommt in den nächsten 15 Minuten ein wichtiger Termin?', 'Halte ich meine Tageslimits noch ein?']) +
        hbBox('faust', '<p>Wenn du bei einer Frage zögerst, ist die Antwort „kein Trade“. Ein verpasster Trade kostet nichts.</p>') },
      { id: 'post-trade', titel: 'Nach dem Trade und am Tagesende', html:
        check(['Screenshot von Einstieg und Ausstieg (macht Edge Lab im Replay automatisch)', 'Habe ich meinen Plan befolgt? Ja/Nein – unabhängig vom Ergebnis', 'Gefühl beim Trade notieren (Merkmale im Trade-Fenster)', 'Eine Lektion pro Tag ins Tagebuch', 'Tageslimit erreicht? Dann Plattform zu']) +
        '<p><b>Wochenrückblick:</b> Welche Setups haben funktioniert, welche nicht? Zu welchen Uhrzeiten verlierst du? Welcher Fehler kam am häufigsten vor? Die <a href="#analyse">Analyse</a> und die Statistik nach Merkmalen beantworten das aus deinen Daten.</p>' },
      { id: 'backtest-zu-live', titel: 'Vom Backtest zum Live-Konto', html:
        '<ol><li><b>Backtest:</b> mindestens 50–100 Trades pro Setup, sauber und ohne Rückschau (' + hbL('stichprobe', 'Stichprobe') + ').</li><li><b>Forward-Test / Demo:</b> dieselben Regeln in Echtzeit, 20–30 Trades – passen Trefferquote und R ungefähr zum Backtest?</li><li><b>Klein live:</b> Micro-Kontrakte oder eine günstige Prop-Challenge; Ziel ist Regeltreue, nicht Gewinn.</li><li><b>Hochskalieren:</b> erst nach einer stabilen Phase, in kleinen Schritten, und wieder zurück, wenn der Drawdown eine vorher festgelegte Grenze erreicht.</li></ol>' +
        hbBox('merke', '<p>Live ist fast immer etwas schlechter als im Backtest – Slippage, Emotionen, Ausführung. Rechne mit einem Abschlag und plane dein Risiko danach.</p>') }
    ] },
  ];
  const gi = HB.findIndex(c => c.id === 'glossar');
  HB.splice(gi < 0 ? HB.length : gi, 0, ...NEU);

  // Zusätzliche Abschnitte in bestehenden Kapiteln
  const add = (chId, after, sec) => { const ch = HB.find(c => c.id === chId); if (!ch) return; const i = ch.abschnitte.findIndex(s => s.id === after); ch.abschnitte.splice(i < 0 ? ch.abschnitte.length : i + 1, 0, sec); };
  add('aktien', 'aktien-dcf', { id: 'aktien-screener', titel: 'Screener, F-Score und Watchlist', html:
    '<p><b>Screener:</b> Statt eine Aktie nach der anderen zu prüfen, filtert der Screener alle hinterlegten Aktien nach denselben Faustregeln – z. B. „Qualität & fair“ (starke Zahlen und nicht zu teuer), „Unter fairem Wert“ oder „F-Score ≥ 7“.</p>' +
    '<p><b>Piotroski F-Score:</b> neun Ja/Nein-Tests aus zwei aufeinanderfolgenden Geschäftsjahren – Gewinn, Cashflow, Rendite, Verschuldung, Liquidität, neue Aktien, Marge und Kapitalumschlag. 7–9 Punkte heißen: Das Geschäft wird gesünder; 0–3: es verschlechtert sich. Er wurde ursprünglich für günstig bewertete Aktien entwickelt und ist kein Kaufsignal für sich.</p>' +
    '<p><b>Bär/Basis/Bulle:</b> Drei DCF-Szenarien zeigen, wie stark der faire Wert von deinen Annahmen abhängt. Liegt der Kurs selbst im Bullen-Szenario über dem fairen Wert, preist der Markt sehr viel Optimismus ein.</p>' +
    '<p><b>Watchlist & Kaufzone:</b> Merke dir Aktien und lege ein eigenes Limit fest. Die Kaufzone liegt 25 % unter dem fairen Wert (Sicherheitsmarge nach Benjamin Graham). Erreicht der Kurs sie, zeigt die Watchlist das an.</p>' +
    hbBox('praxis', '<p>In der <a href="#aktie">Aktien-Analyse</a>: Tabs Screener, Vergleich (bis zu 4 Aktien nebeneinander) und Watchlist. „Bericht kopieren“ und „Als Notiz“ speichern die Analyse.</p>') });
  add('risiko', 'verlustserien', { id: 'rechner-nutzen', titel: 'Der Trading-Rechner', html:
    '<p>Alle Rechnungen aus diesem Kapitel gibt es fertig im <a href="#rechner">Trading-Rechner</a>: Positionsgröße für Futures (mit Micro-Alternative), CFDs, Forex und Aktien, Erwartungswert mit Breakeven-Trefferquote und Kelly-Anteil, exakte Wahrscheinlichkeiten für Verlustserien, Drawdown-Erholung, Zinseszins, Pivot-Punkte, Fibonacci und die offiziellen Kontrakt-Spezifikationen.</p>' +
    hbBox('faust', '<p>Mit <b>Strg+K</b> (Mac: ⌘K) öffnest du von überall die Suche und springst direkt zu „Positionsgröße berechnen“.</p>') });

  // Glossar erweitern und neu aufbauen (A–Z)
  HB_GLOSSAR.push(
    ['Bracket-Order', 'Einstieg mit automatisch angehängtem Stop und Ziel; das eine löscht das andere.', 'ordertypen'],
    ['OCO', 'One cancels other: zwei verknüpfte Orders, die Ausführung der einen löscht die andere.', 'ordertypen'],
    ['Stop-Limit-Order', 'Wird beim Stop-Preis zur Limit-Order – Preis begrenzt, Ausführung nicht garantiert.', 'ordertypen'],
    ['Trailing-Stop', 'Stop, der im festen Abstand mit dem Preis nachgezogen wird.', 'ordertypen'],
    ['Spread', 'Abstand zwischen Bid und Ask – versteckte Gebühr jeder Market-Order.', 'spread-liquiditaet'],
    ['Liquidität', 'Wie viel gehandelt werden kann, ohne den Preis stark zu bewegen.', 'spread-liquiditaet'],
    ['Gap', 'Kurslücke: Der Preis springt, ohne dazwischen zu handeln.', 'slippage-gaps'],
    ['Margin', 'Sicherheitsleistung, die für eine Futures-Position hinterlegt werden muss.', 'hebel-margin'],
    ['Hebel', 'Verhältnis von bewegtem Gegenwert zu eingesetztem Kapital.', 'hebel-margin'],
    ['Rollover', 'Wechsel in den nächsten Kontraktmonat vor dem Verfall.', 'verfall-rollover'],
    ['Kontraktmonat', 'Verfallsmonat eines Futures; Index-Futures: H (März), M (Juni), U (Sept.), Z (Dez.).', 'verfall-rollover'],
    ['Doji', 'Kerze mit Eröffnung ≈ Schluss – Unentschlossenheit.', 'kerzenmuster'],
    ['Engulfing', 'Kerzenkörper umschließt den der Vorkerze in Gegenrichtung.', 'kerzenmuster'],
    ['Inside Bar', 'Kerze komplett innerhalb der Spanne der Vorkerze.', 'kerzenmuster'],
    ['Pin Bar', 'Kerze mit kleinem Körper und langem Docht – Ablehnung eines Preises.', 'kerzenmuster'],
    ['Marktstruktur', 'Abfolge von Hochs und Tiefs: Trend (höher/tiefer) oder Range.', 'marktstruktur'],
    ['Break of Structure', 'Schlusskurs jenseits eines relevanten Hochs/Tiefs – erster Hinweis auf Trendwechsel.', 'marktstruktur'],
    ['Liquiditäts-Sweep', 'Kurzer Lauf über ein Hoch/unter ein Tief, der Stops auslöst und zurückkehrt.', 'liquiditaet-sweep'],
    ['Doppel-Top / -Boden', 'Zwei Hochs bzw. Tiefs auf ähnlicher Höhe; gilt nach Bruch der Nackenlinie.', 'chartmuster'],
    ['CPI', 'Verbraucherpreisindex der USA – wichtigste Inflationszahl, 8:30 ET.', 'termine-uebersicht'],
    ['NFP', 'Non-Farm Payrolls: US-Arbeitsmarktbericht, meist erster Freitag im Monat.', 'termine-uebersicht'],
    ['FOMC', 'Zinsausschuss der US-Notenbank; 8 Entscheidungen pro Jahr um 14:00 ET.', 'termine-uebersicht'],
    ['PCE', 'Preisindex der privaten Konsumausgaben – das Inflationsmaß der Fed.', 'termine-uebersicht'],
    ['Konsens', 'Durchschnittliche Prognose der Analysten für eine Wirtschaftszahl.', 'erwartung'],
    ['Hawkish / Dovish', 'Notenbank klingt nach strafferer (hawkish) bzw. lockererer (dovish) Geldpolitik.', 'zinsen-maerkte'],
    ['Risk-on / Risk-off', 'Phasen, in denen Anleger Risiko suchen bzw. in sichere Häfen fliehen.', 'risk-on-off'],
    ['VIX', 'Vom Optionsmarkt erwartete 30-Tage-Schwankung des S&P 500 – „Angstbarometer“.', 'risk-on-off'],
    ['Pivot-Punkte', 'Aus Hoch, Tief und Schluss des Vortags berechnete Orientierungsmarken.', 'rechner-nutzen'],
    ['Fibonacci-Retracement', 'Rücksetzer-Marken bei 38,2 / 50 / 61,8 % einer Bewegung.', 'rechner-nutzen'],
    ['Kelly-Formel', 'Rechnerisch wachstumsstärkste Einsatzgröße aus Trefferquote und Chance:Risiko; praktisch nur ein Bruchteil davon sinnvoll.', 'rechner-nutzen'],
    ['Piotroski F-Score', 'Neun Ja/Nein-Tests, ob sich die Fundamentaldaten eines Unternehmens verbessern.', 'aktien-screener'],
    ['KGV', 'Kurs-Gewinn-Verhältnis: Börsenwert geteilt durch Jahresgewinn.', 'aktien-kennzahlen'],
    ['Free Cashflow', 'Operativer Cashflow minus Investitionen – Geld, das wirklich übrig bleibt.', 'aktien-kennzahlen'],
    ['DCF', 'Discounted Cashflow: fairer Wert aus abgezinsten zukünftigen Free Cashflows.', 'aktien-dcf'],
    ['Sicherheitsmarge', 'Abstand zwischen fairem Wert und Kaufpreis als Puffer für Fehleinschätzungen.', 'aktien-screener'],
    ['Trading-Plan', 'Schriftliches Regelwerk: Märkte, Zeiten, Setups, Risiko, Ausstiege, Auswertung.', 'trading-plan'],
    ['Forward-Test', 'Strategie in Echtzeit mit Demo- oder Minimalgeld prüfen, bevor man skaliert.', 'backtest-zu-live'],
  );
  HB_GLOSSAR.sort((a, b) => a[0].localeCompare(b[0], 'de', { sensitivity: 'base' }));
  HB[HB.length - 1].abschnitte = [{ id: 'glossar-az', titel: 'Begriffe A–Z', html: '<dl class="hb-gloss">' + HB_GLOSSAR.map(([t, d, s]) => '<dt>' + t + '</dt><dd>' + d + ' ' + hbL(s, 'Mehr') + '</dd>').join('') + '</dl>' }];
}
