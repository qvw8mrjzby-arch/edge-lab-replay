/* News Intelligence 2.0 (Dez 2026) — Punkt-Planet mit echten Brennpunkten, fundamentale Einordnung jeder Meldung,
   Markt-Puls (Risk-on/off aus echten Kursen), Termine mit Countdown, Jarvis-Auswertung.
   Daten: data/news.json + data/calendar.json (GitHub-Aktion „Marktdaten für Jarvis“, stündlich), data/markets/*, data/globe.json (Natural Earth).
   Alles automatische Schlagwort-Auswertung – keine erfundenen Zahlen, keine Prognose. Ersetzt J.V.news aus jt-views.js. */
'use strict';
{
  const { $, $$, esc, num } = J;
  const NH = window.NewsHub = {};

  /* ---------- Orte: echte Koordinaten (Hauptstadt / Ort), ISO-Nummer für die Länder-Punkte ---------- */
  const LOCS = [
    ['hormus', 'Straße von Hormus', 26.57, 56.25, '512', /hormu[sz]/i],
    ['rotes-meer', 'Rotes Meer', 15.5, 41.5, '887', /red sea|rote[sn]? meer|houthi|huthi|bab el-mandeb|jemen|yemen/i],
    ['katar', 'Katar', 25.35, 51.18, '634', /qatar|katar/i],
    ['saudi', 'Saudi-Arabien', 24.71, 46.68, '682', /saudi|aramco|riyadh|riad/i],
    ['vae', 'Emirate', 24.45, 54.38, '784', /\buae\b|emirate|dubai|abu dhabi/i],
    ['irak', 'Irak', 33.31, 44.36, '368', /\biraq|\birak/i],
    ['israel', 'Israel / Gaza', 31.77, 35.21, '376', /israel|gaza|hezbollah|hisbollah|lebanon|libanon/i],
    ['iran', 'Iran', 35.69, 51.39, '364', /\biran|tehran|teheran|irgc|revolutionary guard|revolutionsgarde/i],
    ['pakistan', 'Pakistan', 33.69, 73.05, '586', /pakistan|islamabad/i],
    ['afghanistan', 'Afghanistan', 34.53, 69.17, '004', /afghanistan|kabul|taliban/i],
    ['nahost', 'Naher Osten', 29.3, 47.9, '', /middle east|nahost|naher osten|persian gulf|persischer golf|\bgulf states|golfstaaten/i],
    ['opec', 'OPEC (Wien)', 48.21, 16.37, '040', /\bopec/i],
    ['ukraine', 'Ukraine', 50.45, 30.52, '804', /ukrain|kyiv|kiew|zelensk|selensk/i],
    ['russland', 'Russland', 55.76, 37.62, '643', /russia|russland|russisch|kremlin|kreml|putin|moscow|moskau|gazprom|rosneft/i],
    ['taiwan', 'Taiwan', 25.03, 121.56, '158', /taiwan|tsmc|taipei/i],
    ['china', 'China', 39.9, 116.4, '156', /china|chinese|chinesisch|beijing|peking|\bxi\b|yuan|hang seng|hong kong|hongkong|shanghai|alibaba|tencent/i],
    ['japan', 'Japan', 35.68, 139.69, '392', /japan|\byen\b|nikkei|bank of japan|\bboj\b|tokyo|tokio/i],
    ['korea', 'Südkorea', 37.57, 126.98, '410', /south korea|südkorea|kospi|samsung|seoul|sk hynix/i],
    ['indien', 'Indien', 19.08, 72.88, '356', /\bindia|\bindien|nifty|sensex|rupee|rupie|mumbai|\bmodi\b/i],
    ['tuerkei', 'Türkei', 41.01, 28.98, '792', /turkey|türkei|turkish|türkisch|\blira\b|erdogan/i],
    ['ezb', 'Eurozone / EZB', 50.11, 8.68, '276', /\becb\b|\bezb\b|lagarde|eurozone|euro zone|euroraum|europäische zentralbank|european central bank/i],
    ['eu', 'EU (Brüssel)', 50.85, 4.35, '056', /\beu\b|european union|europäische union|brussels|brüssel|eu-kommission|european commission/i],
    ['deutschland', 'Deutschland', 52.52, 13.4, '276', /\bdax\b|germany|deutschland|\bgerman\b|deutsche[nmr]? |bundesbank|bundesregierung|berlin|\bmerz\b|volkswagen|\bvw\b|siemens|\bbmw\b|mercedes|rheinmetall|\bsap\b|\bifo\b/i],
    ['frankreich', 'Frankreich', 48.86, 2.35, '250', /france|frankreich|french|französisch|cac 40|macron|paris/i],
    ['uk', 'Großbritannien', 51.51, -0.13, '826', /\buk\b|britain|british|britisch|großbritannien|bank of england|\bboe\b|ftse|london|sterling/i],
    ['schweiz', 'Schweiz', 46.95, 7.45, '756', /switzerland|schweiz|swiss|\bsnb\b|franken\b/i],
    ['kanada', 'Kanada', 43.65, -79.38, '124', /canada|kanada|canadian|kanadisch|toronto|ottawa/i],
    ['mexiko', 'Mexiko', 19.43, -99.13, '484', /mexico(?! gulf)|mexiko|\bpeso\b/i],
    ['venezuela', 'Venezuela', 10.48, -66.9, '862', /venezuela|maduro/i],
    ['brasilien', 'Brasilien', -23.55, -46.63, '076', /brazil|brasilien|petrobras/i],
    ['argentinien', 'Argentinien', -34.6, -58.38, '032', /argentin|milei/i],
    ['nigeria', 'Nigeria', 9.08, 7.4, '566', /nigeria/i],
    ['suedafrika', 'Südafrika', -26.2, 28.05, '710', /south africa|südafrika/i],
    ['australien', 'Australien', -33.87, 151.21, '036', /australia|australien|\brba\b|\basx\b/i],
    ['usa', 'USA / Wall Street', 40.71, -74.0, '840', /wall street|s&p|nasdaq|\bdow\b|\bfed\b|federal reserve|fomc|powell|warsh|treasur|u\.s\.|america|amerika|trump|white house|weißes haus|washington|congress|kongress|nvidia|apple|microsoft|tesla|amazon|alphabet|google|\bmeta\b|jpmorgan|goldman|payroll|\bcpi\b|\bpce\b/i]
  ];
  const US_CS = /\bUS\b|\bUSA\b|\bU\.S\.|\bUS-/;
  const LOC = Object.fromEntries(LOCS.map(l => [l[0], { key: l[0], name: l[1], lat: l[2], lon: l[3], iso: l[4] }]));

  /* ---------- Fundamentale Themen (Treiber) ---------- */
  const THEMES = [
    ['zins', 'Zinsen & Notenbanken', 26, /\bfed\b|federal reserve|fomc|powell|warsh|rate cuts?|rate hikes?|interest rates?|leitzins|zinsentscheid|zinssenk|zinserhöh|\bezb\b|\becb\b|lagarde|bank of japan|\bboj\b|bank of england|\bboe\b|\bsnb\b|notenbank|zentralbank|central bank|treasur|bond yields?|yields?\b|rendite|anleihe|\bbonds?\b/i,
      'Zinsen bestimmen, wie teuer Geld ist. Höhere Zinsen drücken meist auf Tech-Aktien und Gold und stützen den Dollar – sinkende Zinsen wirken umgekehrt.'],
    ['infl', 'Inflation', 25, /inflation|\bcpi\b|\bppi\b|\bpce\b|verbraucherpreis|erzeugerpreis|teuerung|consumer prices?|price index|preisdruck|deflation/i,
      'Inflation entscheidet, ob die Notenbank Zinsen senken kann. Heißere Daten als erwartet sind für Aktien meist negativ, kühlere eher positiv.'],
    ['job', 'Arbeitsmarkt', 22, /payrolls?|\bnfp\b|jobs report|jobless|unemployment|arbeitslos|arbeitsmarkt|labou?r market|hiring|layoffs?|stellenabbau|entlass|jolts|\bwages\b|löhne|job cuts/i,
      'Der Arbeitsmarkt zeigt, wie stark die Wirtschaft läuft. Sehr starke Zahlen können Zinssenkungen verschieben, sehr schwache wecken Rezessionsangst.'],
    ['wachs', 'Konjunktur', 16, /\bgdp\b|\bbip\b|wirtschaftswachstum|recession|rezession|\bpmi\b|\bism\b|einkaufsmanager|retail sales|einzelhandel|consumer (?:confidence|sentiment|spending)|verbraucherstimmung|konsum|\bifo\b|\bzew\b|industrial production|industrieprodukt|konjunktur|economic growth|economy|wirtschaftslage|housing|immobilien/i,
      'Konjunkturdaten zeigen, ob die Wirtschaft wächst oder schrumpft – das treibt Gewinnerwartungen und damit die Indizes.'],
    ['geo', 'Geopolitik', 20, /\bwar\b|\bwars\b|krieg|(?:military|missile|drone|tanker|air|terror|ship)[ -]?attacks?|attacks? on (?:ships?|tankers?|troops|bases?)|anschlag|angriff auf|luftangriff|missile|rakete|drohne|\bdrones?\b|military|militär|invasion|ceasefire|waffenruhe|conflict|konflikt|houthi|huthi|nuclear|atomprogramm|airstrike|luftangriff|troops|truppen/i,
      'Geopolitische Spannungen sorgen für Unsicherheit: Gold und Öl steigen dann oft, riskante Anlagen fallen.'],
    ['trade', 'Handel & Zölle', 16, /tariffs?|\bzoll|zölle|trade (?:war|deal|talks|tensions)|handelsstreit|handelsabkommen|handelskrieg|export controls?|exportkontroll|sanction|sanktion|embargo/i,
      'Zölle und Sanktionen verteuern Waren und treffen Firmengewinne – besonders bei Exporteuren und Chip-Firmen.'],
    ['earn', 'Unternehmen & Earnings', 13, /earnings|quarterly|quartal|revenue|umsatz|profit|gewinn(?:e|warnung)|guidance|ausblick|outlook|price target|kursziel|upgrades?|downgrades?|hochgestuft|herabgestuft|\bipo\b|börsengang|merger|fusion|übernahme|acquisition|acquire|buyback|aktienrückkauf|dividend/i,
      'Firmenzahlen und Ausblicke bewegen einzelne Aktien und – bei Schwergewichten wie Nvidia oder Apple – den ganzen Nasdaq.'],
    ['energy', 'Energie & Rohstoffe', 13, /\boil\b|\böl|ölpreis|brent|\bwti\b|crude|opec|\blng\b|erdgas|natural gas|refiner|raffiner|gasoline|benzin|\bgold\b|silver|silber|copper|kupfer|commodit|rohstoff|lithium/i,
      'Rohstoffpreise wirken auf Inflation und Firmenkosten. Teures Öl bremst die Wirtschaft, Gold gilt als sicherer Hafen.'],
    ['tech', 'Tech & KI', 11, /\bai\b|\bki\b|künstliche intelligenz|artificial intelligence|\bchips?\b|semiconductor|halbleiter|nvidia|openai|anthropic|data cent(?:er|re)|rechenzentr|cloud|software/i,
      'Tech und KI sind das Schwergewicht im Nasdaq-100 – Nachrichten hier bewegen den Index direkt.'],
    ['crypto', 'Krypto', 9, /bitcoin|\bbtc\b|crypto|krypto|ethereum|\bether\b|\beth\b|\bxrp\b|solana|stablecoin|coinbase|binance|blockchain|\betf flows?/i,
      'Krypto reagiert stark auf Liquidität und Risikostimmung – oft wie ein Hebel auf den Nasdaq.'],
    ['pol', 'Politik & Regulierung', 9, /congress|kongress|senate|\bsenat\b|white house|weißes haus|election|\bwahlen?\b|regierung|government|shutdown|regulat|regulier|\bsec\b|gesetz|\bbill\b|budget|haushalt|debt ceiling|schuldenbremse|supreme court/i,
      'Politik setzt die Regeln: Haushalt, Steuern und Regulierung können ganze Sektoren neu bewerten.']
  ];
  const TH = Object.fromEntries(THEMES.map(t => [t[0], { key: t[0], name: t[1], w: t[2], why: t[4] }]));

  /* ---------- Märkte, die du handelst ---------- */
  const ASSETS = [
    ['nas', 'Nasdaq 100', /nasdaq|\btech\b|nvidia|apple|microsoft|amazon|\bmeta\b|alphabet|google|tesla|broadcom|\bamd\b|netflix|chips?\b|semiconductor|halbleiter|\bai\b|\bki\b/i, ['zins', 'infl', 'job']],
    ['spx', 'S&P 500', /s&p|wall street|\bstocks?\b|equities|us-aktien|\bdow\b|us stock/i, ['zins', 'infl', 'job', 'wachs']],
    ['dax', 'DAX', /\bdax\b|deutschland|germany|german|europ|\bezb\b|\becb\b|siemens|\bsap\b|allianz|rheinmetall|\bbmw\b|mercedes|volkswagen|\bifo\b/i, []],
    ['gold', 'Gold', /\bgold\b/i, ['zins', 'infl', 'geo']],
    ['oil', 'Öl', /\boil\b|\böl|ölpreis|brent|\bwti\b|crude|opec/i, ['geo']],
    ['btc', 'Bitcoin', /bitcoin|\bbtc\b|crypto|krypto/i, ['crypto']],
    ['usd', 'US-Dollar', /dollar|\busd\b|greenback/i, ['zins', 'infl', 'job']]
  ];
  const AS = Object.fromEntries(ASSETS.map(a => [a[0], a[1]]));
  const OILLOC = new Set(['hormus', 'rotes-meer', 'katar', 'saudi', 'vae', 'irak', 'iran', 'opec', 'venezuela', 'russland']);

  /* ---------- Schärfe & Ton (Schlagworte im Titel) ---------- */
  const CRIT = /attack|angriff|angegriffen|\bwar\b|krieg|airstrike|luftangriff|missile|rakete|drohnenangriff|explosion|crash|absturz|einbruch|bricht ein|plunge|plummet|collapse|kollaps|tanker|blockade|invasion|emergency|notstand|liquidat|\bhack|bankrupt|insolvenz|pleite|tumble|sell-?off|ausverkauf|panic|panik|crisis|krise|default|highest since|lowest since|höchste[rns]? (?:stand )?seit|tiefste[rns]? (?:stand )?seit|shutdown/i;
  const WATCH = /sanction|sanktion|tariff|\bzoll|zölle|inflation|rate hike|rate cut|zinserhöhung|zinssenkung|leitzins|\bzinsen|yield|rendite|\bfed\b|\becb\b|\bezb\b|\bopec|warn|risk|risiko|\bfalls?\b|fällt|drops?\b|slides?\b|sinkt|verliert|volatil|tension|spannung|election|\bwahl|deadline|\bfrist|downgrade|herabgestuft|recession|rezession|jobs report|payroll|arbeitsmarkt|seized|beschlagnahm|record high|rekordhoch|rekordtief|surge|soar|steigt|springt|jump|rall(?:y|ies)|\bcpi\b|fomc/i;
  const POS = /\bhigher\b|höher|rall(?:y|ies|ied)|surg(?:e|es|ed)|soar|jump|\bgains?\b|\brises?\b|\brose\b|climb|record high|rekordhoch|all-time high|\bbeats?\b|tops estimates|\bstrong(?:er)?\b|\bstark\b|boost|upgrade|hochgestuft|optimis|erholung|rebound|recover|steigt|steigen|legt zu|zulegen|gewinnt|ceasefire|waffenruhe|\bdeal\b|agreement|einigung|cools?\b|abkühl|eases?\b|lockert|better than expected|besser als erwartet|bullish|outperform/i;
  const NEG = /\blower\b|tiefer|plung|plummet|tumbl|slump|\bsinks?\b|\bfalls?\b|\bfell\b|\bdrops?\b|\bslides?\b|declin|crash|sell-?off|ausverkauf|\bmiss(?:es|ed)?\b|\bweak(?:er)?\b|schwach|downgrade|herabgestuft|warn|fears?\b|angst|sorge|concern|worr|recession|rezession|layoffs?|entlass|stellenabbau|attack|angriff|\bwar\b|krieg|sanction|tariff|zölle|sinkt|fällt|verliert|bricht ein|einbruch|pleite|bankrupt|insolven|hot(?:ter)? inflation|sticky|worse than expected|schlechter als erwartet|bearish|turmoil|chaos|lawsuit|klage|probe\b|ermittl/i;
  const NOISE = /WpHG|EQS-|DGAP|Stimmrechtsmitteilung|Directors.? Dealings|Veröffentlichung gemäß|Sponsored|Anzeige|Horoskop/i;
  const OFFICIAL = /Federal Reserve|EZB|ECB|Bundesbank/;

  const dec = s => String(s || '').replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&nbsp;/g, ' ').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
  const hits = (rx, s) => { const g = new RegExp(rx.source, 'gi'); return (s.match(g) || []).length; };

  NH.classify = (n) => {
    const title = dec(n.title), text = dec(n.text), all = title + ' ' + text;
    let loc = null;
    for (const f of [title, text]) { for (const l of LOCS) if (f && l[5].test(f)) { loc = l[0]; break; } if (loc) break; }
    if (!loc && US_CS.test(title)) loc = 'usa';
    const themes = THEMES.filter(t => t[3].test(all)).map(t => t[0]).sort((a, b) => TH[b].w - TH[a].w);
    const sev = CRIT.test(title) ? 'krit' : WATCH.test(title) ? 'beob' : 'ruhig';
    const p = hits(POS, title) * 2 + hits(POS, text), m = hits(NEG, title) * 2 + hits(NEG, text);
    const tone = p - m >= 2 ? 1 : m - p >= 2 ? -1 : p > m && hits(POS, title) ? 1 : m > p && hits(NEG, title) ? -1 : 0;
    const assets = ASSETS.filter(([k, , rx, th]) => rx.test(all) || th.some(x => themes.includes(x)) || (k === 'dax' && (loc === 'deutschland' || loc === 'ezb')) || (k === 'oil' && OILLOC.has(loc)) || (k === 'spx' && (themes.includes('trade') || themes.includes('pol')) && (loc === 'usa' || loc === 'china'))).map(a => a[0]);
    const age = n.t ? (Date.now() - n.t) / 36e5 : 99;
    let score = (sev === 'krit' ? 38 : sev === 'beob' ? 20 : 6) + (themes.length ? TH[themes[0]].w : 0) + Math.min(themes.length - 1, 3) * 3 * (themes.length > 0) + (age < 2 ? 16 : age < 6 ? 10 : age < 24 ? 4 : 0) + (OFFICIAL.test(n.src || '') ? 15 : 0) + (assets.length >= 3 ? 6 : 0);
    score = Math.max(1, Math.min(100, Math.round(score)));
    return { ...n, title, text, loc, themes, sev, tone, assets, score, stars: score >= 70 ? 5 : score >= 55 ? 4 : score >= 40 ? 3 : score >= 25 ? 2 : 1, age };
  };

  let cache = null;
  NH.load = async (maxAge = 0) => {
    if (maxAge && cache && Date.now() - cache.at < maxAge) return cache.r;
    const j = await J.getJSON('news.json');
    const seen = new Set(); const items = [];
    for (const n of j.items || []) {
      if (!n.title || NOISE.test(n.title)) continue;
      const c = NH.classify(n); const k = c.title.toLowerCase().replace(/[^a-z0-9äöüß]+/g, ' ').trim().slice(0, 80);
      if (seen.has(k)) continue; seen.add(k); items.push(c);
    }
    items.sort((a, b) => (b.t || 0) - (a.t || 0));
    cache = { at: Date.now(), r: { items, updated: j.updated } };
    return cache.r;
  };

  NH.spots = items => {
    const m = {};
    for (const n of items) { if (!n.loc) continue; const s = m[n.loc] || (m[n.loc] = { ...LOC[n.loc], n: 0, krit: 0, beob: 0, tone: 0, top: null }); s.n++; if (n.sev === 'krit') s.krit++; else if (n.sev === 'beob') s.beob++; s.tone += n.tone; if (!s.top || n.score > s.top.score) s.top = n; }
    return Object.values(m).map(s => ({ ...s, sev: s.krit ? 'krit' : s.beob ? 'beob' : 'ruhig' })).sort((a, b) => (b.krit * 3 + b.beob * 1.5 + b.n) - (a.krit * 3 + a.beob * 1.5 + a.n));
  };

  /* Wirkung auf den Kurs: schlechte geopolitische Nachrichten stützen meist Gold (sicherer Hafen) und Öl (Angebotsrisiko) */
  NH.effTone = (n, k) => {
    const direct = ASSETS.find(a => a[0] === k)[2].test(n.title);
    if ((k === 'gold' || k === 'oil') && n.themes.includes('geo') && !direct) return n.tone < 0 ? 1 : n.tone > 0 ? -1 : 0;
    return n.tone;
  };
  NH.bias = items => ASSETS.map(([k, name]) => {
    const rel = items.filter(n => n.assets.includes(k));
    let s = 0, w = 0; const ef = rel.map(n => NH.effTone(n, k));
    rel.forEach((n, i) => { const wt = n.score / 100 * (n.age < 24 ? 1 : .5); s += ef[i] * wt; w += wt; });
    const v = w ? s / w : 0;
    return { k, name, n: rel.length, v, pos: ef.filter(x => x > 0).length, neg: ef.filter(x => x < 0).length };
  });

  const ago = t => { if (!t) return ''; const m = Math.round((Date.now() - t) / 6e4); return m < 1 ? 'gerade eben' : m < 60 ? `vor ${m} Min.` : m < 1440 ? `vor ${Math.round(m / 60)} Std.` : `vor ${Math.round(m / 1440)} T.`; };
  const SEVN = { krit: 'Kritisch', beob: 'Beobachten', ruhig: 'Ruhig' };
  const toneChip = t => t > 0 ? '<span class="nh-tone up">▲ positiv</span>' : t < 0 ? '<span class="nh-tone dn">▼ negativ</span>' : '<span class="nh-tone">● neutral</span>';

  /* =====================================================================
     Der Planet: Punkt-Globus auf Canvas (ohne Bibliotheken), echte Tag/Nacht-Seite,
     Brennpunkte als feine Lichtsäulen, Börsenplätze, Sternenfeld.
     ===================================================================== */
  let GLOBE = null;
  const globeData = async () => {
    if (GLOBE) return GLOBE;
    const j = await J.getJSON('globe.json', 1);
    const n = j.d.length / 3, P = new Float32Array(n * 3), C = new Uint16Array(n);
    for (let i = 0; i < n; i++) { const la = j.d[i * 3] / 10 * Math.PI / 180, lo = j.d[i * 3 + 1] / 10 * Math.PI / 180; P[i * 3] = Math.cos(la) * Math.sin(lo); P[i * 3 + 1] = Math.sin(la); P[i * 3 + 2] = Math.cos(la) * Math.cos(lo); C[i] = j.d[i * 3 + 2]; }
    const H = new Uint8Array(n); for (let i = 0; i < n; i++) H[i] = ((Math.imul(i + 1, 2654435761) >>> 0) / 4294967296) * 255;
    GLOBE = { P, C, H, ids: j.ids, n };
    return GLOBE;
  };
  const SEVC = { krit: [255, 77, 94], beob: [255, 184, 77], ruhig: [86, 214, 190] };
  const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
  const sunDir = () => { // Unterpunkt der Sonne (Näherung): Deklination + Stundenwinkel aus UTC
    const d = new Date(), doy = (Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - Date.UTC(d.getUTCFullYear(), 0, 0)) / 864e5;
    const dec = -23.44 * Math.cos(2 * Math.PI / 365 * (doy + 10)) * Math.PI / 180;
    const lon = (12 - (d.getUTCHours() + d.getUTCMinutes() / 60)) * 15 * Math.PI / 180;
    return [Math.cos(dec) * Math.sin(lon), Math.sin(dec), Math.cos(dec) * Math.cos(lon)];
  };

  NH.planet = (host, opt = {}) => {
    const cv = document.createElement('canvas'); cv.className = 'nh-cv'; host.prepend(cv);
    const ctx = cv.getContext('2d');
    const st = { lon0: 10 * Math.PI / 180, lat0: 22 * Math.PI / 180, vlon: 0, zoom: 1, spots: [], hiIso: {}, sel: null, hover: null, auto: true, last: 0, anim: null, W: 0, H: 0, dpr: 1, R: 0, cx: 0, cy: 0, run: true, vis: true, t0: performance.now() };
    let data = null, raf = 0, sun = sunDir(), sunT = 0;
    const lowPower = (navigator.hardwareConcurrency || 8) <= 4 || matchMedia('(pointer:coarse)').matches;
    globeData().then(d => { data = d; recolor(); }).catch(() => { host.classList.add('nh-nodata'); });

    /* Sternenhimmel einmal pro Größe in ein Bild malen (Milchstraße + bunte Sterne), pro Bild funkeln nur wenige */
    let starCv = null, twinkle = [];
    const buildStars = (w, h) => {
      starCv = document.createElement('canvas'); starCv.width = Math.round(w * st.dpr); starCv.height = Math.round(h * st.dpr);
      const c = starCv.getContext('2d'); c.scale(st.dpr, st.dpr);
      let sd = 1337; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
      c.save(); c.translate(w * .5, h * .5); c.rotate(-.45);
      for (const [off, hgt, col, al] of [[0, .34, '140,120,255', .085], [h * .04, .18, '110,160,255', .07], [-h * .05, .1, '255,170,210', .04]]) {
        const g = c.createLinearGradient(0, off - h * hgt, 0, off + h * hgt); g.addColorStop(0, `rgba(${col},0)`); g.addColorStop(.5, `rgba(${col},${al})`); g.addColorStop(1, `rgba(${col},0)`);
        c.fillStyle = g; c.fillRect(-w, off - h * hgt, w * 2, h * hgt * 2);
      }
      c.restore();
      const TINT = [[225, 235, 255], [255, 238, 215], [190, 210, 255], [255, 205, 190]];
      const n = Math.round(w * h / 2000); twinkle = [];
      for (let i = 0; i < n; i++) {
        const x = rnd() * w, y = rnd() * h, big = rnd() ** 4, r = big * 1.6 + .3, col = TINT[Math.floor(rnd() * 4)];
        // mehr Sterne im Band der Milchstraße
        c.fillStyle = `rgba(${col},${.35 + rnd() * .5})`; c.beginPath(); c.arc(x, y, r, 0, 6.283); c.fill();
        if (big > .5) { const g = c.createRadialGradient(x, y, 0, x, y, r * 5); g.addColorStop(0, `rgba(${col},.35)`); g.addColorStop(1, `rgba(${col},0)`); c.fillStyle = g; c.fillRect(x - r * 5, y - r * 5, r * 10, r * 10); }
        if (i % 9 === 0) twinkle.push({ x, y, r: r + .4, col, p: rnd() * 6.28, s: .6 + rnd() * 1.6 });
      }
    };
    const resize = () => {
      const r = host.getBoundingClientRect(); if (!r.width) return;
      st.dpr = Math.min(window.devicePixelRatio || 1, lowPower ? 1.5 : 2); st.W = r.width; st.H = r.height;
      cv.width = Math.round(r.width * st.dpr); cv.height = Math.round(r.height * st.dpr); cv.style.width = r.width + 'px'; cv.style.height = r.height + 'px';
      // Planet rechts neben die Text-Tafel setzen, damit nichts übereinanderliegt (nur wenn die Tafel über dem Bild schwebt)
      // etwas kleiner als früher, damit Mond, Umlaufbahnen und Atmosphäre im Bild Platz haben
      const ov = opt.overlay && opt.overlay(), side = ov && getComputedStyle(ov).position === 'absolute';
      if (side) {
        const xo = ov.getBoundingClientRect().right - r.left + 16, avail = Math.max(r.width * .4, r.width - xo);
        st.R0 = Math.max(110, Math.min(r.height * 0.37, avail * 0.385)); st.cx = r.width - avail / 2; st.cy = r.height * 0.5;
      } else { st.R0 = Math.min(r.width, r.height) * 0.35; st.cx = r.width / 2; st.cy = r.height / 2; }
      buildStars(r.width, r.height);
    };
    const ro = new ResizeObserver(resize); ro.observe(host); resize();
    const io = new IntersectionObserver(es => { st.vis = es[0].isIntersecting; if (st.vis) loop(); }); io.observe(host);
    const onVis = () => { if (!document.hidden) loop(); }; document.addEventListener('visibilitychange', onVis);

    // Länder mit Meldungen einfärben (Index → Schärfe)
    let dotSev = null;
    function recolor() {
      if (!data) return; dotSev = new Uint8Array(data.n);
      const isoSev = {}; for (const s of st.spots) { const r = s.sev === 'krit' ? 3 : s.sev === 'beob' ? 2 : 1; if (s.iso && (isoSev[s.iso] || 0) < r) isoSev[s.iso] = r; }
      const idx = data.ids.map(id => isoSev[id] || 0);
      for (let i = 0; i < data.n; i++) dotSev[i] = idx[data.C[i]];
    }

    // Projektion: Drehung um Y (Längengrad) und X (Neigung)
    const rot = (x, y, z) => { const cl = Math.cos(st.lon0), sl = Math.sin(st.lon0), cp = Math.cos(st.lat0), sp = Math.sin(st.lat0); const x1 = x * cl - z * sl, z1 = x * sl + z * cl; return [x1, y * cp - z1 * sp, y * sp + z1 * cp]; };
    const ll = (lat, lon) => { const a = lat * Math.PI / 180, b = lon * Math.PI / 180; return [Math.cos(a) * Math.sin(b), Math.sin(a), Math.cos(a) * Math.cos(b)]; };
    const scr = (v, r = 1) => [st.cx + v[0] * st.R * r, st.cy - v[1] * st.R * r];
    const hidden = (v, r = 1) => v[2] < 0 && Math.hypot(v[0] * r, v[1] * r) < 1;

    const BUCK = 10, NSEV = 5; // 0 Land, 1 ruhig, 2 beobachten, 3 kritisch, 4 Dämmerung (warmer Saum an der Tag/Nacht-Grenze)
    const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    const NIGHT_C = [30, 52, 118], DAY_C = [175, 232, 255], TWI_C = [255, 150, 105];
    function drawDots(t) {
      const { P, H } = data, n = data.n, cl = Math.cos(st.lon0), sl = Math.sin(st.lon0), cp = Math.cos(st.lat0), sp = Math.sin(st.lat0);
      const sv = rot(sun[0], sun[1], sun[2]);
      const R = st.R, cx = st.cx, cy = st.cy, base = Math.max(1.25, R / 150); // Canvas ist schon mit dpr skaliert (setTransform) – hier in CSS-Pixeln rechnen
      const buckets = Array.from({ length: NSEV * BUCK }, () => []), lights = [];
      for (let i = 0; i < n; i++) {
        const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2];
        const x1 = x * cl - z * sl, z1 = x * sl + z * cl, y2 = y * cp - z1 * sp, z2 = y * sp + z1 * cp;
        if (z2 < 0.02) continue;
        const day = x1 * sv[0] + y2 * sv[1] + z2 * sv[2], sev = dotSev ? dotSev[i] : 0;
        let k, lum = Math.min(1, .42 + Math.max(0, day) * .58 + (1 - z2) * .12);
        if (sev) k = sev * BUCK + Math.min(BUCK - 1, Math.floor(lum * BUCK));
        else if (day > -.03 && day < .2) k = 4 * BUCK + Math.min(BUCK - 1, Math.floor((1 - Math.abs(day - .08) / .13) * BUCK)); // Dämmerungs-Saum
        else k = Math.min(BUCK - 1, Math.floor(lum * BUCK));
        buckets[k].push(cx + x1 * R, cy - y2 * R, base * (.55 + z2 * .6));
        if (day < -.06 && H[i] < (lowPower ? 13 : 26)) lights.push(cx + x1 * R, cy - y2 * R, Math.min(1, -day * 2.4) * z2, i, H[i]);
      }
      const COL = [null, SEVC.ruhig, SEVC.beob, SEVC.krit, TWI_C];
      for (let s = 0; s < NSEV; s++) for (let l = 0; l < BUCK; l++) {
        const b = buckets[s * BUCK + l]; if (!b.length) continue;
        const lum = (l + .5) / BUCK;
        if (s === 0) { const c = mix(NIGHT_C, DAY_C, lum); ctx.fillStyle = `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${.42 + lum * .58})`; }
        else if (s === 4) ctx.fillStyle = rgba(TWI_C, .25 + lum * .6);
        else { const pulse = s === 3 ? .85 + .15 * Math.sin(t / 380) : 1; ctx.fillStyle = rgba(COL[s], Math.min(1, (.3 + lum * .55) * pulse)); }
        for (let i = 0; i < b.length; i += 3) { const r = b[i + 2]; ctx.fillRect(b[i] - r / 2, b[i + 1] - r / 2, r, r); }
      }
      // Nachtseite: Lichter der Städte (zufällige Auswahl der Landpunkte, funkelnd)
      if (lights.length) {
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < lights.length; i += 5) {
          const tw = .55 + .45 * Math.sin(t / 620 + lights[i + 3] * 1.7), a = lights[i + 2] * tw, big = lights[i + 4] < 5;
          ctx.fillStyle = `rgba(255,196,110,${a * .9})`; const r = base * (big ? 1.5 : 1); ctx.fillRect(lights[i] - r / 2, lights[i + 1] - r / 2, r, r);
          if (big) { ctx.fillStyle = `rgba(255,150,60,${a * .16})`; const q = base * 5; ctx.fillRect(lights[i] - q / 2, lights[i + 1] - q / 2, q, q); }
        }
        ctx.globalCompositeOperation = 'source-over';
      }
    }

    const NY = ll(40.71, -74.0);
    /* Börsenplätze (echte Koordinaten, reguläre Handelszeiten Ortszeit; Feiertage nicht berücksichtigt) */
    const EXCH = [['NYSE / Nasdaq', 40.707, -74.011, 'America/New_York', 570, 960], ['London (LSE)', 51.515, -0.099, 'Europe/London', 480, 990], ['Frankfurt (XETRA)', 50.115, 8.672, 'Europe/Berlin', 540, 1050], ['Tokio (TSE)', 35.682, 139.776, 'Asia/Tokyo', 540, 930], ['Hongkong (HKEX)', 22.284, 114.158, 'Asia/Hong_Kong', 570, 960], ['Sydney (ASX)', -33.865, 151.209, 'Australia/Sydney', 600, 960]].map(([n, la, lo, tz, a, b]) => ({ n, v: ll(la, lo), tz, a, b, open: false }));
    const exchOpen = () => { const t = Date.now() / 1000; for (const x of EXCH) { const p = Core.localParts(t, x.tz), m = p.h * 60 + p.mi; x.open = p.wd > 0 && p.wd < 6 && m >= x.a && m < x.b; } };
    exchOpen(); const exT = setInterval(exchOpen, 60000);
    const slerp = (a, b, t) => { const d = Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]))); if (d < 1e-4) return a; const s = Math.sin(d), u = Math.sin((1 - t) * d) / s, w = Math.sin(t * d) / s; return [a[0] * u + b[0] * w, a[1] * u + b[1] * w, a[2] * u + b[2] * w]; };

    /* Bahnen: zwei dünne Umlaufbahnen mit Satelliten (Datenströme) und der Mond. Alles im Blickfeld, unabhängig von der Drehung des Planeten. */
    const ORB = [{ r: 1.13, tilt: 1.05, rot: -.5, sats: [0, 2.1, 4.2], sp: .00032, col: [120, 190, 255] }, { r: 1.2, tilt: .62, rot: .9, sats: [1.3, 4.6], sp: -.00022, col: [190, 150, 255] }];
    const orbPt = (o, a) => { const x = o.r * Math.cos(a), y = o.r * Math.sin(a) * Math.cos(o.tilt), z = o.r * Math.sin(a) * Math.sin(o.tilt), c = Math.cos(o.rot), s = Math.sin(o.rot); return [x * c - y * s, x * s + y * c, z]; };
    const MOON = { r: .105, a: 1.33, b: .96, tilt: .5, rot: -.55 };
    const moonPos = t => { const a = t / 46000 + 1.2, x = MOON.a * Math.cos(a), y = MOON.b * Math.sin(a), c = Math.cos(MOON.rot), s = Math.sin(MOON.rot); return [x * c - y * s, x * s + y * c, MOON.b * Math.sin(a) * Math.sin(MOON.tilt) * 1.4]; };
    const glow = (x, y, r, col, a) => { const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, rgba(col, a)); g.addColorStop(1, rgba(col, 0)); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); };
    function drawOrbits(front, t) {
      const R = st.R, cx = st.cx, cy = st.cy;
      ctx.globalCompositeOperation = 'lighter';
      for (const o of ORB) {
        ctx.lineWidth = 1; ctx.strokeStyle = rgba(o.col, front ? .2 : .1); ctx.beginPath(); let pen = false;
        for (let k = 0; k <= 96; k++) { const v = orbPt(o, k / 96 * 6.2832), fr = v[2] >= 0; if (fr !== front) { pen = false; continue; } const px = cx + v[0] * R, py = cy - v[1] * R; pen ? ctx.lineTo(px, py) : ctx.moveTo(px, py); pen = true; }
        ctx.stroke();
        for (const s0 of o.sats) { const a = s0 + t * o.sp * 6.2832 * 1.4, v = orbPt(o, a); if ((v[2] >= 0) !== front) continue; const px = cx + v[0] * R, py = cy - v[1] * R;
          for (let q = 1; q <= 7; q++) { const v2 = orbPt(o, a - q * .035 * Math.sign(o.sp)); ctx.fillStyle = rgba(o.col, .3 * (1 - q / 8)); ctx.fillRect(cx + v2[0] * R - 1, cy - v2[1] * R - 1, 2, 2); }
          glow(px, py, 9, o.col, .5); ctx.fillStyle = '#fff'; ctx.fillRect(px - 1.2, py - 1.2, 2.4, 2.4); }
      }
      ctx.globalCompositeOperation = 'source-over';
    }
    function drawMoon(front, t, sv) {
      const v = moonPos(t); if ((v[2] >= 0) !== front) return;
      const R = st.R, x = st.cx + v[0] * R, y = st.cy - v[1] * R, r = MOON.r * R * (.85 + .15 * (v[2] + 1)), L = [sv[0], -sv[1]];
      glow(x, y, r * 3.2, [170, 190, 255], .12);
      ctx.save(); ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.clip();
      const g = ctx.createRadialGradient(x + L[0] * r * .55, y + L[1] * r * .55, r * .1, x, y, r * 1.25); g.addColorStop(0, '#e9edf7'); g.addColorStop(.55, '#8f9ab5'); g.addColorStop(1, '#10162a'); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
      ctx.fillStyle = 'rgba(40,50,80,.28)'; for (const [dx, dy, q] of [[-.3, -.2, .26], [.25, .3, .2], [.1, -.45, .14], [-.35, .35, .12]]) { ctx.beginPath(); ctx.arc(x + dx * r, y + dy * r, q * r, 0, 6.283); ctx.fill(); }
      ctx.restore();
    }

    /* Datenbögen: von den heißesten Brennpunkten zur Wall Street, mit laufendem Lichtpuls */
    function drawArcs(t) {
      const R = st.R, cx = st.cx, cy = st.cy, top = st.spots.filter(s => s.sev !== 'ruhig').sort((a, b) => b.n - a.n).slice(0, lowPower ? 3 : 7);
      ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
      top.forEach((s, ix) => {
        const A = ll(s.lat, s.lon); if (Math.abs(A[0] - NY[0]) + Math.abs(A[1] - NY[1]) + Math.abs(A[2] - NY[2]) < .05) return;
        const col = SEVC[s.sev], N = 36, pts = [], dist = Math.acos(Math.max(-1, Math.min(1, A[0] * NY[0] + A[1] * NY[1] + A[2] * NY[2])));
        for (let k = 0; k <= N; k++) { const u = k / N, v = slerp(A, NY, u), h = 1 + Math.sin(u * Math.PI) * (.1 + dist * .22), rv = rot(v[0] * h, v[1] * h, v[2] * h); pts.push(rv); }
        const vis = q => q[2] > 0 || Math.hypot(q[0], q[1]) > 1;
        ctx.strokeStyle = rgba(col, .26); ctx.lineWidth = 1.1; ctx.beginPath(); let pen = false;
        for (const q of pts) { if (!vis(q)) { pen = false; continue; } const px = cx + q[0] * R, py = cy - q[1] * R; pen ? ctx.lineTo(px, py) : ctx.moveTo(px, py); pen = true; }
        ctx.stroke();
        const ph = ((t / 3200) + ix * .19) % 1, head = Math.floor(ph * N);
        for (let k = Math.max(0, head - 9); k <= head; k++) { const q = pts[k]; if (!q || !vis(q)) continue; const f = 1 - (head - k) / 10, px = cx + q[0] * R, py = cy - q[1] * R; ctx.fillStyle = rgba(col, .85 * f); const z = 1 + f * 1.4; ctx.fillRect(px - z / 2, py - z / 2, z, z); if (k === head) glow(px, py, 7, col, .7); }
      });
      ctx.globalCompositeOperation = 'source-over'; ctx.lineCap = 'butt';
    }

    let shoot = null;
    function frame(t) {
      const W = st.W, H = st.H; if (!W) return;
      ctx.setTransform(st.dpr, 0, 0, st.dpr, 0, 0); ctx.clearRect(0, 0, W, H);
      if (t - sunT > 60000) { sun = sunDir(); sunT = t; }
      // Kamera-Bewegung
      const dt = Math.min(64, t - (st.prev || t)); st.prev = t;
      if (st.anim) { const p = Math.min(1, (t - st.anim.t0) / 1300), e = 1 - Math.pow(1 - p, 3); st.lon0 = st.anim.a0 + (st.anim.a1 - st.anim.a0) * e; st.lat0 = st.anim.b0 + (st.anim.b1 - st.anim.b0) * e; if (p >= 1) st.anim = null; }
      else if (!st.drag) { if (Math.abs(st.vlon) > 1e-5) { st.lon0 += st.vlon * dt; st.vlon *= .94; } else if (st.auto && t - st.last > 3500) st.lon0 += dt * 0.000045; }
      // Einflug beim Öffnen: langsam von nah auf Normalgröße
      const intro = Math.min(1, (t - st.t0) / 2600); if (st.zoom === 1 && !st.introDone) { st.zoom = 1.55; st.introDone = true; }
      const zt = st.zoomT || 1; st.zoom += (zt - st.zoom) * (intro < 1 ? .035 : .12); st.R = st.R0 * st.zoom;
      const R = st.R, cx = st.cx, cy = st.cy, sv = rot(sun[0], sun[1], sun[2]);

      // Sternenhimmel (Bild) + funkelnde Sterne + Sternschnuppe
      if (starCv) ctx.drawImage(starCv, 0, 0, W, H);
      for (const s of twinkle) { const a = .25 + .75 * Math.abs(Math.sin(t / 1100 * s.s + s.p)); ctx.fillStyle = `rgba(${s.col},${a * .85})`; ctx.fillRect(s.x - s.r / 2, s.y - s.r / 2, s.r, s.r); }
      if (!shoot && !lowPower && Math.random() < .0016) { const y0 = Math.random() * H * .5; shoot = { x: W * (.3 + Math.random() * .7), y: y0, vx: -(.5 + Math.random() * .4), vy: .22 + Math.random() * .2, t0: t }; }
      if (shoot) { const age = (t - shoot.t0) / 900; if (age > 1) shoot = null; else { const L = 90 * (1 - age * .4), x = shoot.x + shoot.vx * (t - shoot.t0) * .9, y = shoot.y + shoot.vy * (t - shoot.t0) * .9, g = ctx.createLinearGradient(x, y, x - shoot.vx * L, y - shoot.vy * L); g.addColorStop(0, `rgba(255,255,255,${.9 * (1 - age)})`); g.addColorStop(1, 'rgba(160,190,255,0)'); ctx.strokeStyle = g; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - shoot.vx * L, y - shoot.vy * L); ctx.stroke(); } }
      // Nebel (additiv, sanft)
      ctx.globalCompositeOperation = 'lighter';
      glow(cx - R * 1.5, cy - R * .9, R * 1.7, [111, 141, 255], .11); glow(cx + R * 1.2, cy + R * .85, R * 1.4, [180, 90, 255], .08); glow(cx + R * .2, cy - R * 1.3, R * 1.1, [60, 190, 200], .05);
      ctx.globalCompositeOperation = 'source-over';

      // Bahnen und Mond hinter dem Planeten
      drawOrbits(false, t); drawMoon(false, t, sv);

      // Atmosphäre außen: zweilagig, auf der Sonnenseite wärmer und heller
      const dayFace = Math.max(0, sv[2] * .5 + .5);
      ctx.globalCompositeOperation = 'lighter';
      let g = ctx.createRadialGradient(cx, cy, R * .95, cx, cy, R * 1.32); g.addColorStop(0, `rgba(80,150,255,${.3 + .12 * dayFace})`); g.addColorStop(.3, 'rgba(70,130,255,.1)'); g.addColorStop(1, 'rgba(70,130,255,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, R * 1.32, 0, 6.283); ctx.fill();
      const sx = cx + sv[0] * R * .62, sy = cy - sv[1] * R * .62; g = ctx.createRadialGradient(sx, sy, R * .25, sx, sy, R * 1.45); g.addColorStop(0, `rgba(255,190,140,${.1 * (sv[2] > -.4 ? 1 : .3)})`); g.addColorStop(.6, 'rgba(120,180,255,.06)'); g.addColorStop(1, 'rgba(120,180,255,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, R * 1.45, 0, 6.283); ctx.fill();
      ctx.globalCompositeOperation = 'source-over';

      // Kugel (Ozean) mit Licht von der echten Sonnenseite
      const lx = cx + sv[0] * R * .5, ly = cy - sv[1] * R * .5;
      g = ctx.createRadialGradient(lx, ly, R * .04, cx, cy, R * 1.02); g.addColorStop(0, sv[2] > -.2 ? '#2d66c0' : '#10204a'); g.addColorStop(.5, '#0d2250'); g.addColorStop(1, '#03070f');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 6.283); ctx.fill();
      ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, R, 0, 6.283); ctx.clip();
      // Sonnenglanz auf dem Meer
      if (sv[2] > -.1) { const hx = sv[0], hy = sv[1], hz = sv[2] + 1, hl = Math.hypot(hx, hy, hz) || 1, gx = cx + hx / hl * R * .8, gy = cy - hy / hl * R * .8; g = ctx.createRadialGradient(gx, gy, 0, gx, gy, R * .32); g.addColorStop(0, `rgba(190,225,255,${.26 * Math.max(0, sv[2] + .1)})`); g.addColorStop(1, 'rgba(190,225,255,0)'); ctx.fillStyle = g; ctx.fillRect(cx - R, cy - R, R * 2, R * 2); }
      // Gradnetz (dezent)
      ctx.strokeStyle = 'rgba(140,170,255,.07)'; ctx.lineWidth = 1;
      for (let la = -60; la <= 60; la += 30) { ctx.beginPath(); let pen = false; for (let lo = -180; lo <= 180; lo += 6) { const v = rot(...ll(la, lo)); if (v[2] < 0) { pen = false; continue; } const p = scr(v); pen ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); pen = true; } ctx.stroke(); }
      for (let lo = -180; lo < 180; lo += 30) { ctx.beginPath(); let pen = false; for (let la = -84; la <= 84; la += 6) { const v = rot(...ll(la, lo)); if (v[2] < 0) { pen = false; continue; } const p = scr(v); pen ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); pen = true; } ctx.stroke(); }
      ctx.restore();
      if (data) drawDots(t);
      // Nachtseite abdunkeln (weich, sitzt über den Punkten) + warmer Saum an der Tag/Nacht-Grenze
      ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, R, 0, 6.283); ctx.clip();
      const ox = cx - sv[0] * R * .95, oy = cy + sv[1] * R * .95; g = ctx.createRadialGradient(ox, oy, R * .1, ox, oy, R * 1.55); g.addColorStop(0, `rgba(2,5,16,${.38 + .16 * (1 - dayFace)})`); g.addColorStop(.55, 'rgba(2,5,16,.12)'); g.addColorStop(1, 'rgba(2,5,16,0)'); ctx.fillStyle = g; ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
      ctx.restore();
      // Randlicht (Fresnel) und feiner heller Rand auf der Sonnenseite
      g = ctx.createRadialGradient(cx, cy, R * .8, cx, cy, R); g.addColorStop(0, 'rgba(120,170,255,0)'); g.addColorStop(1, 'rgba(140,195,255,.34)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 6.283); ctx.fill();
      const lg = ctx.createLinearGradient(cx + sv[0] * R, cy - sv[1] * R, cx - sv[0] * R, cy + sv[1] * R); lg.addColorStop(0, 'rgba(190,225,255,.75)'); lg.addColorStop(.5, 'rgba(140,190,255,.15)'); lg.addColorStop(1, 'rgba(120,170,255,0)'); ctx.strokeStyle = lg; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(cx, cy, R - .5, 0, 6.283); ctx.stroke();

      if (st.spots.length) drawArcs(t);

      // Börsenplätze: grün = geöffnet, grau = geschlossen; offene mit Wellen
      st.exHits = [];
      for (const x of EXCH) { const v = rot(...x.v); if (v[2] < .05) continue; const p = scr(v); const s = 4.2;
        if (x.open) { ctx.globalCompositeOperation = 'lighter'; glow(p[0], p[1], 15, [80, 230, 160], .55); const ph = (t / 2400 + x.v[0]) % 1; ctx.strokeStyle = `rgba(80,230,160,${(1 - ph) * .45 * v[2]})`; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(p[0], p[1], 4 + ph * 16, (4 + ph * 16) * Math.max(.3, v[2]), 0, 0, 6.283); ctx.stroke(); ctx.globalCompositeOperation = 'source-over'; }
        ctx.save(); ctx.translate(p[0], p[1]); ctx.rotate(Math.PI / 4); ctx.fillStyle = x.open ? '#50e6a0' : 'rgba(170,185,220,.55)'; ctx.strokeStyle = 'rgba(5,10,25,.8)'; ctx.lineWidth = 1; ctx.fillRect(-s / 2, -s / 2, s, s); ctx.strokeRect(-s / 2, -s / 2, s, s); ctx.restore();
        st.exHits.push({ x: p[0], y: p[1], e: x }); }
      // Brennpunkte: Lichtsäulen + Puls (additiv, damit sie leuchten)
      const hits2 = []; const mx = Math.max(1, ...st.spots.map(s => s.n));
      for (const s of st.spots) {
        const v = rot(...ll(s.lat, s.lon)); if (v[2] < .04) continue;
        const col = SEVC[s.sev], p = scr(v), hgt = .03 + .1 * Math.sqrt(s.n / mx), top = scr(v, 1 + hgt), sel = st.sel === s.key, hov = st.hover === s.key, big = s.sev !== 'ruhig';
        ctx.globalCompositeOperation = 'lighter';
        if (big || sel) { const gl = ctx.createLinearGradient(p[0], p[1], top[0], top[1]); gl.addColorStop(0, rgba(col, .95)); gl.addColorStop(1, rgba(col, 0)); ctx.strokeStyle = gl; ctx.lineWidth = sel || hov ? 2.6 : 1.7; ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(top[0], top[1]); ctx.stroke(); glow(top[0], top[1], sel ? 9 : 6, col, .55); }
        if (s.sev === 'krit' || sel) { for (let w = 0; w < 2; w++) { const ph = ((t / 2200) + s.lat * .01 + w * .5) % 1; ctx.strokeStyle = rgba(col, (1 - ph) * .55 * v[2]); ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(p[0], p[1], 3 + ph * 14, (3 + ph * 14) * Math.max(.3, v[2]), 0, 0, 6.283); ctx.stroke(); } }
        glow(p[0], p[1], sel ? 14 : big ? 9 : 5.5, col, .95);
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(p[0], p[1], big ? 1.9 : 1.3, 0, 6.283); ctx.fill();
        hits2.push({ s, x: p[0], y: p[1], tx: top[0], ty: top[1], z: v[2] });
      }
      st.hits = hits2;
      // Mond und Bahnen vor dem Planeten
      drawMoon(true, t, sv); drawOrbits(true, t);
      // Beschriftungen der wichtigsten sichtbaren Brennpunkte
      ctx.font = '600 11.5px Inter, system-ui, sans-serif'; ctx.textBaseline = 'middle';
      const shown = hits2.filter(h => h.z > .45 && (h.s.sev !== 'ruhig' || h.s.key === st.sel)).sort((a, b) => (b.s.key === st.sel) - (a.s.key === st.sel) || b.s.n - a.s.n).slice(0, W > 700 ? 4 : 2); const boxes = [];
      for (const h of shown) {
        const label = `${h.s.name}  ${h.s.n}`, w = ctx.measureText(label).width + 22, x = h.tx + 8, y = h.ty - 4;
        if (boxes.some(b => Math.abs(b[0] - x) < w && Math.abs(b[1] - y) < 28) || x + w > W - 6) continue; boxes.push([x, y]);
        ctx.fillStyle = 'rgba(8,14,32,.72)'; ctx.strokeStyle = rgba(SEVC[h.s.sev], .55); ctx.lineWidth = 1; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y - 11, w, 22, 11) : ctx.rect(x, y - 11, w, 22); ctx.fill(); ctx.stroke();
        ctx.fillStyle = rgba(SEVC[h.s.sev], 1); ctx.beginPath(); ctx.arc(x + 10, y, 3, 0, 6.283); ctx.fill();
        ctx.fillStyle = '#e9eefb'; ctx.fillText(label, x + 17, y + .5);
      }
    }
    // höchstens ~60 Bilder/s (auf 120/144-Hz-Monitoren nicht doppelt rechnen), Stromsparmodus ~30 Bilder/s
    let lastF = 0; const minDt = lowPower ? 31 : 15.5;
    function loop() { if (raf || !st.run) return; const f = t => { raf = 0; if (!st.run || !st.vis || document.hidden) return; if (t - lastF >= minDt || st.drag) { lastF = t; frame(t); } raf = requestAnimationFrame(f); }; raf = requestAnimationFrame(f); }
    loop();

    // Bedienung: ziehen, Schwung, antippen, Zoom
    const pick = (x, y) => { let best = null, bd = 22; for (const h of st.hits || []) { const d = Math.min(Math.hypot(h.x - x, h.y - y), Math.hypot(h.tx - x, h.ty - y)); if (d < bd) { bd = d; best = h.s; } } return best; };
    const pos = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    let down = null;
    cv.addEventListener('pointerdown', e => { down = { p: pos(e), lon: st.lon0, lat: st.lat0, t: performance.now(), moved: false }; st.drag = true; st.anim = null; st.vlon = 0; st.last = performance.now(); cv.setPointerCapture(e.pointerId); });
    cv.addEventListener('pointermove', e => {
      const p = pos(e);
      if (down) { const dx = p[0] - down.p[0], dy = p[1] - down.p[1]; if (Math.abs(dx) + Math.abs(dy) > 4) down.moved = true; const k = 1 / st.R; const nl = down.lon - dx * k; st.vlon = (nl - st.lon0) / Math.max(8, performance.now() - (down.lt || down.t)); down.lt = performance.now(); st.lon0 = nl; st.lat0 = J.clamp(down.lat + dy * k, -1.1, 1.1); st.last = performance.now(); return; }
      const h = pick(p[0], p[1]); const k = h?.key || null; if (k !== st.hover) { st.hover = k; cv.style.cursor = k ? 'pointer' : 'grab'; opt.onHover?.(h, p); } else if (h) opt.onHover?.(h, p);
      if (!h) { const ex = (st.exHits || []).find(q => Math.hypot(q.x - p[0], q.y - p[1]) < 10); if (ex) { st.hover = 'ex:' + ex.e.n; opt.onExch?.(ex.e, p); } else if (String(st.hover || '').startsWith('ex:') || !st.hover) opt.onExch?.(null); }
    });
    const up = e => { if (!down) return; const p = pos(e); if (!down.moved) { const h = pick(p[0], p[1]); opt.onPick?.(h ? h.key : null); } else if (performance.now() - (down.lt || 0) > 80) st.vlon = 0; down = null; st.drag = false; st.last = performance.now(); };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    cv.addEventListener('pointerleave', () => { if (!down && st.hover) { st.hover = null; opt.onHover?.(null); } });

    return {
      setSpots(sp) { st.spots = sp; recolor(); },
      select(key) { st.sel = key; if (!key) return; const s = st.spots.find(x => x.key === key) || LOC[key]; if (!s) return; let a1 = s.lon * Math.PI / 180; const a0 = st.lon0; a1 = a0 + ((((a1 - a0) % 6.2832) + 9.4248) % 6.2832 - 3.1416); st.anim = { t0: performance.now(), a0, a1, b0: st.lat0, b1: J.clamp(s.lat * Math.PI / 180 * .8, -1, 1) }; st.last = performance.now() + 4000; },
      zoom(d) { st.zoomT = J.clamp((st.zoomT || 1) + d, .7, 1.8); st.last = performance.now(); },
      toggleSpin() { st.auto = !st.auto; return st.auto; },
      destroy() { st.run = false; clearInterval(exT); cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); document.removeEventListener('visibilitychange', onVis); cv.remove(); }
    };
  };

  /* =====================================================================
     Bereich „News Intelligence“
     ===================================================================== */
  const PULSE = [['^NDX', 'Nasdaq 100'], ['^GSPC', 'S&P 500'], ['^GDAXI', 'DAX'], ['^VIX', 'VIX'], ['^TNX', 'US 10J'], ['DX-Y.NYB', 'Dollar-Index'], ['GC=F', 'Gold'], ['CL=F', 'Öl (WTI)'], ['BTC-USD', 'Bitcoin']];
  const FLAG = { USD: '🇺🇸', EUR: '🇪🇺', GBP: '🇬🇧', JPY: '🇯🇵', CNY: '🇨🇳', CAD: '🇨🇦', AUD: '🇦🇺', NZD: '🇳🇿', CHF: '🇨🇭', All: '🌐' };

  J.V.news = el => {
    const S = { items: [], updated: null, theme: 'alle', loc: null, q: '', range: 24, sort: 'wichtig', ana: {}, gesamt: null, cal: null, pulse: {}, more: 30 };
    const offs = [];
    el.innerHTML = `<div class="nh">
      <section class="nh-hero" id="nhHero">
        <div class="nh-stage" id="nhStage"><div class="nh-tip" id="nhTip" hidden></div></div>
        <div class="nh-hero-l">
          <div class="nh-eye"><i class="nh-live"></i>News Intelligence · Weltlage</div>
          <h1 class="nh-h1">Was die Märkte<br>gerade bewegt.</h1>
          <p class="nh-sub" id="nhUpd">Lade Meldungen …</p>
          <div class="nh-kpis" id="nhKpi"></div>
          <div class="nh-risk" id="nhRisk"></div>
        </div>
        <div class="nh-ctl"><button class="nh-ib" id="nhSpin" title="Drehen an/aus">⟳</button><button class="nh-ib" data-z="0.15" title="Näher">+</button><button class="nh-ib" data-z="-0.15" title="Weiter weg">−</button></div>
        <div class="nh-spots" id="nhSpots"></div>
      </section>
      <div class="nh-ticker" id="nhTick" aria-hidden="true"><div class="nh-tk"></div></div>
      <div class="nh-grid">
        <div class="nh-main">
          <div class="card nh-bar">
            <div class="nh-themes" id="nhThemes"></div>
            <div class="row nw nh-tools">
              <form id="nhF" class="nh-search"><input id="nhQ" placeholder="Suchen – z. B. Nvidia, Fed, Öl …" autocomplete="off"><button class="btn sm" type="button" id="nhWeb" title="Jarvis sucht live im Web">Web</button></form>
              <div class="seg" id="nhRange"><button data-r="6">6 Std.</button><button data-r="24" class="on">24 Std.</button><button data-r="0">Alle</button></div>
              <div class="seg" id="nhSort"><button data-s="wichtig" class="on">Wichtigste</button><button data-s="neu">Neueste</button></div>
            </div>
            <div class="nh-active" id="nhAct"></div>
          </div>
          <div id="nhWebOut" class="card md" style="display:none"></div>
          <div id="nhList" class="nh-list"></div>
        </div>
        <aside class="nh-side">
          <div class="card nh-card"><h3>Nächste Termine <span class="sp"></span><small id="nhCalS"></small></h3><div id="nhCal"><p class="note"><span class="spin"></span> Lade …</p></div></div>
          <div class="card nh-card"><h3>Fundamentale Lage <span class="sp"></span><small>aus den Schlagzeilen</small></h3><div id="nhBias"></div><p class="note nh-foot">Wie die Schlagzeilen auf den Kurs wirken dürften (Ton × Wichtigkeit; Krisen-News zählen für Gold/Öl als stützend). Automatische Schlagwort-Auswertung – keine Prognose, kein Handelssignal.</p></div>
          <div class="card nh-card"><h3>Positionierung <span class="sp"></span><small id="nhCotS">CFTC · COT</small></h3><div id="nhCot"><p class="note"><span class="spin"></span> Lade …</p></div></div>
          <div class="card nh-card"><h3>Markt-Puls <span class="sp"></span><small>Tagesveränderung</small></h3><div id="nhPulse"><p class="note"><span class="spin"></span> Lade Kurse …</p></div></div>
          <div class="card nh-card"><h3>Themen-Radar <span class="sp"></span><small>Treiber der Meldungen</small></h3><div id="nhTh"></div></div>
          <div class="card nh-card nh-jv"><h3>Jarvis <span class="sp"></span><button class="btn gold sm" id="nhAna">Meldungen einordnen</button></h3><div id="nhJv" class="md"><p class="mut">Jarvis bewertet die wichtigsten Meldungen einzeln (Stimmung, Märkte, Fazit) und schreibt dir ein fundamentales Briefing.</p></div><div class="row" style="margin-top:10px"><button class="btn sm" id="nhBrief">Fundamental-Briefing</button></div>${J.brainHint()}</div>
        </aside>
      </div>
    </div>`;

    const stage = $('#nhStage', el), tip = $('#nhTip', el); let P_hover = false;
    const P = NH.planet(stage, {
      overlay: () => $('.nh-hero-l', el),
      onPick: k => setLoc(k && k === S.loc ? null : k),
      onExch: (x, p) => { if (!x) { if (!P_hover) tip.hidden = true; return; } const hh = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); tip.hidden = false; tip.innerHTML = `<b>${esc(x.n)}</b><span>${x.open ? '🟢 geöffnet' : '⚪ geschlossen'} · ${hh(x.a)}–${hh(x.b)} Ortszeit</span><em>Feiertage nicht berücksichtigt</em>`; tip.style.left = Math.min(p[0] + 16, stage.clientWidth - 280) + 'px'; tip.style.top = Math.max(8, p[1] - 10) + 'px'; },
      onHover: (s, p) => { P_hover = !!s; if (!s) { tip.hidden = true; return; } tip.hidden = false; tip.innerHTML = `<b>${esc(s.name)}</b><span>${s.n} Meldung${s.n === 1 ? '' : 'en'} · ${s.krit} kritisch · ${s.beob} beobachten</span>${s.top ? `<em>${esc(s.top.title.slice(0, 110))}</em>` : ''}`; tip.style.left = Math.min(p[0] + 16, stage.clientWidth - 280) + 'px'; tip.style.top = Math.max(8, p[1] - 10) + 'px'; }
    });
    offs.push(() => P.destroy());
    $('#nhSpin', el).onclick = e => { const on = P.toggleSpin(); e.currentTarget.classList.toggle('off', !on); };
    $$('[data-z]', el).forEach(b => b.onclick = () => P.zoom(+b.dataset.z));

    const inRange = n => !S.range || (n.t && Date.now() - n.t <= S.range * 36e5);
    const base = () => S.items.filter(inRange);
    const filtered = () => {
      let a = base();
      if (S.theme !== 'alle') a = a.filter(n => n.themes.includes(S.theme));
      if (S.loc) a = a.filter(n => n.loc === S.loc);
      if (S.q) { const w = S.q.toLowerCase().split(/\s+/).filter(x => x.length > 1); a = a.filter(n => w.every(x => (n.title + ' ' + n.text + ' ' + (n.src || '')).toLowerCase().includes(x))); }
      return S.sort === 'neu' ? a.slice().sort((x, y) => (y.t || 0) - (x.t || 0)) : a.slice().sort((x, y) => y.score - x.score || (y.t || 0) - (x.t || 0));
    };
    const setLoc = k => { S.loc = k; S.more = 30; P.select(k); renderSpots(); renderList(); };

    const renderHero = () => {
      const a = base(), sp = NH.spots(a);
      P.setSpots(sp);
      const k = a.filter(n => n.sev === 'krit').length, b = a.filter(n => n.sev === 'beob').length;
      $('#nhKpi', el).innerHTML = [[a.length, 'Meldungen'], [k, 'kritisch', 'krit'], [b, 'beobachten', 'beob'], [sp.length, 'Brennpunkte']].map(([v, l, c]) => `<div class="nh-kpi ${c || ''}"><b>${v}</b><span>${l}</span></div>`).join('');
      $('#nhUpd', el).textContent = S.updated ? `${S.range ? 'Letzte ' + S.range + ' Std.' : 'Alle Meldungen'} · ${new Set(a.map(n => n.src)).size} Quellen · Stand ${J.dt(Date.parse(S.updated))}` : '';
      renderSpots(sp);
    };
    const renderSpots = (sp = NH.spots(base())) => {
      $('#nhSpots', el).innerHTML = `<button class="nh-sp ${S.loc ? '' : 'on'}" data-l="">🌍 Welt</button>` + sp.slice(0, 14).map(s => `<button class="nh-sp ${S.loc === s.key ? 'on' : ''}" data-l="${s.key}"><i class="nh-dot ${s.sev}"></i>${esc(s.name)}<small>${s.n}</small></button>`).join('');
      $$('#nhSpots [data-l]', el).forEach(b => b.onclick = () => setLoc(b.dataset.l || null));
    };
    const renderThemes = () => {
      const a = base(); const c = t => t === 'alle' ? a.length : a.filter(n => n.themes.includes(t)).length;
      $('#nhThemes', el).innerHTML = [['alle', 'Alle'], ...THEMES.map(t => [t[0], t[1]])].map(([k, v]) => { const n = c(k); return n || k === 'alle' || S.theme === k ? `<button class="nh-th ${S.theme === k ? 'on' : ''}" data-t="${k}">${esc(v)}<small>${n}</small></button>` : ''; }).join('');
      $$('#nhThemes [data-t]', el).forEach(b => b.onclick = () => { S.theme = b.dataset.t; S.more = 30; renderThemes(); renderList(); });
      const tc = THEMES.map(t => ({ k: t[0], name: t[1], n: a.filter(n => n.themes.includes(t[0])).length, krit: a.filter(n => n.themes.includes(t[0]) && n.sev === 'krit').length })).filter(x => x.n).sort((x, y) => y.n - x.n);
      const mx = Math.max(1, ...tc.map(x => x.n));
      $('#nhTh', el).innerHTML = tc.length ? tc.map(x => `<button class="nh-thr" data-t="${x.k}"><span>${esc(x.name)}</span><i><b style="width:${x.n / mx * 100}%"></b>${x.krit ? `<b class="k" style="width:${x.krit / mx * 100}%"></b>` : ''}</i><em>${x.n}</em></button>`).join('') : '<p class="note">Noch keine Meldungen.</p>';
      $$('#nhTh [data-t]', el).forEach(b => b.onclick = () => { S.theme = b.dataset.t; renderThemes(); renderList(); $('#nhList', el).scrollIntoView({ behavior: 'smooth', block: 'start' }); });
    };
    const card = (n, i) => {
      const a = S.ana[n.url];
      return `<article class="nh-item ${n.sev}" data-i="${i}" tabindex="0">
        <div class="nh-it-top"><span class="nh-sev ${n.sev}">${SEVN[n.sev]}</span>${n.themes.slice(0, 2).map(t => `<span class="nh-tag">${esc(TH[t].name)}</span>`).join('')}${n.loc ? `<span class="nh-loc">📍 ${esc(LOC[n.loc].name)}</span>` : ''}<span class="sp"></span><span class="nh-imp" title="Wichtigkeit ${n.score}/100">${'<i class="on"></i>'.repeat(n.stars)}${'<i></i>'.repeat(5 - n.stars)}</span></div>
        <h4>${esc(n.title)}</h4>
        ${n.text && n.text !== n.title ? `<p>${esc(n.text.slice(0, 200))}${n.text.length > 200 ? ' …' : ''}</p>` : ''}
        <div class="nh-it-bot">${toneChip(n.tone)}${n.assets.slice(0, 5).map(k => `<span class="nh-as">${esc(AS[k])}</span>`).join('')}<span class="sp"></span><span class="nh-src">${esc(n.src || '')} · ${ago(n.t)}</span></div>
        ${a ? `<div class="nh-ai"><span class="nh-tone ${a.stimmung === 'bullish' ? 'up' : a.stimmung === 'bearish' ? 'dn' : ''}">Jarvis: ${esc(a.stimmung)}</span> ${esc(a.fazit || '')}</div>` : ''}
      </article>`;
    };
    let cur = [];
    const renderList = () => {
      cur = filtered();
      const act = [S.theme !== 'alle' && ['theme', TH[S.theme].name], S.loc && ['loc', '📍 ' + LOC[S.loc].name], S.q && ['q', '„' + S.q + '“']].filter(Boolean);
      $('#nhAct', el).innerHTML = act.length ? `<span class="mut">${cur.length} Treffer</span>` + act.map(([k, v]) => `<button class="chip" data-x="${k}">${esc(v)} ✕</button>`).join('') : '';
      $$('#nhAct [data-x]', el).forEach(b => b.onclick = () => { const k = b.dataset.x; if (k === 'theme') { S.theme = 'alle'; renderThemes(); } if (k === 'loc') setLoc(null); if (k === 'q') { S.q = ''; $('#nhQ', el).value = ''; } renderList(); });
      if (!S.items.length) return;
      const lead = cur.slice(0, S.more);
      $('#nhList', el).innerHTML = lead.length ? lead.map(card).join('') + (cur.length > S.more ? `<button class="btn nh-more" id="nhMore">Weitere ${Math.min(30, cur.length - S.more)} Meldungen</button>` : '') : '<div class="card empty"><b>Keine Meldungen für diesen Filter</b><span>Zeitraum vergrößern oder Filter entfernen.</span></div>';
      $$('#nhList .nh-item', el).forEach(x => { const open = () => detail(cur[+x.dataset.i]); x.onclick = e => { if (!e.target.closest('a')) open(); }; x.onkeydown = e => { if (e.key === 'Enter') open(); }; });
      const m = $('#nhMore', el); if (m) m.onclick = () => { S.more += 30; renderList(); };
    };
    const renderBias = () => {
      const bs = NH.bias(base());
      $('#nhBias', el).innerHTML = bs.map(b => { const lab = !b.n ? 'keine Meldungen' : b.v > .25 ? 'eher stützend' : b.v < -.25 ? 'eher belastend' : 'gemischt'; const c = b.v > .25 ? 'up' : b.v < -.25 ? 'dn' : ''; const w = Math.min(50, Math.abs(b.v) * 50);
        return `<div class="nh-bias"><span class="nh-bn">${esc(b.name)}</span><div class="nh-bb"><i class="${b.v >= 0 ? 'p' : 'n'}" style="width:${w}%"></i></div><span class="nh-bl ${c}">${lab}<small>${b.n ? `${b.pos}▲ ${b.neg}▼ · ${b.n}` : ''}</small></span></div>`; }).join('');
    };
    const renderTicker = () => {
      const a = S.items.slice().sort((x, y) => y.score - x.score).slice(0, 18).sort((x, y) => (y.t || 0) - (x.t || 0));
      if (!a.length) return;
      const h = a.map(n => `<span><i class="nh-dot ${n.sev}"></i>${esc(n.title)}<em>${esc(n.src || '')}</em></span>`).join('');
      const tk = $('#nhTick .nh-tk', el); tk.innerHTML = h + h; tk.style.animationDuration = Math.max(60, a.length * 9) + 's';
    };
    const renderAll = () => { renderHero(); renderThemes(); renderList(); renderBias(); };

    /* Detail-Fenster mit fundamentaler Einordnung */
    const detail = n => {
      if (!n) return;
      const a = S.ana[n.url];
      J.modal(n.title, `<div class="nh-dt">
        <div class="nh-it-top"><span class="nh-sev ${n.sev}">${SEVN[n.sev]}</span>${toneChip(n.tone)}${n.loc ? `<span class="nh-loc">📍 ${esc(LOC[n.loc].name)}</span>` : ''}<span class="sp"></span><span class="mut">${esc(n.src || '')} · ${n.t ? J.dt(n.t) : ''}</span></div>
        ${n.text && n.text !== n.title ? `<p class="nh-dt-p">${esc(n.text)}</p>` : ''}
        <div class="nh-dt-g"><div><h5>Fundamentale Treiber</h5>${n.themes.length ? n.themes.map(t => `<div class="nh-why"><b>${esc(TH[t].name)}</b><span>${esc(TH[t].why)}</span></div>`).join('') : '<p class="mut">Kein klarer Makro-Treiber erkannt.</p>'}</div>
        <div><h5>Betroffene Märkte</h5><div class="row">${n.assets.length ? n.assets.map(k => `<span class="nh-as">${esc(AS[k])}</span>`).join('') : '<span class="mut">keine direkt</span>'}</div>
        <h5 style="margin-top:14px">Wichtigkeit</h5><div class="nh-score"><i style="width:${n.score}%"></i></div><p class="note">${n.score}/100 – aus Schärfe, Thema, Aktualität und Quelle berechnet.</p></div></div>
        ${a ? `<div class="dm-box"><b>Jarvis:</b> ${esc(a.stimmung)} · Relevanz ${esc(a.relevanz)}/5 – ${esc(a.fazit || '')}</div>` : ''}
        <div id="nhDtAi" class="md"></div>
        <div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn gold" id="nhDtJ">Jarvis: Was heißt das für meine Trades?</button><a class="btn pri" href="${esc(n.url)}" target="_blank" rel="noopener">Artikel öffnen ↗</a></div></div>`, box => {
        box.classList.add('nh-modal');
        box.querySelector('#nhDtJ').onclick = async () => {
          const out = box.querySelector('#nhDtAi'); out.innerHTML = '<p class="note"><span class="spin"></span> Jarvis denkt …</p>';
          try { const t = await Jarvis.think(`${Jarvis.persona ? Jarvis.persona() : ''}\n\nOrdne diese Nachricht fundamental für einen Daytrader ein (Nasdaq-100/S&P-Futures, DAX, Gold, Öl, Bitcoin). Antworte auf Deutsch, kurz, mit: ### Kern der Nachricht, ### Fundamentale Wirkung (welche Kette: z. B. Inflation → Zinsen → Bewertungen), ### Betroffene Märkte & wahrscheinliche Richtung (mit Unsicherheit), ### Worauf ich im Chart achten sollte. Erfinde keine Zahlen.\n\nTitel: ${n.title}\nQuelle: ${n.src} (${n.t ? new Date(n.t).toISOString() : ''})\nText: ${n.text}\nLink: ${n.url}`, { search: !!Jarvis.mcp, onText: ({ text }) => out.innerHTML = J.md(text) }); out.innerHTML = J.md(t); }
          catch (e) { out.innerHTML = `<p class="note">${esc(Jarvis.err(e))}</p>`; }
        };
      });
    };

    /* Termine mit Countdown + historische Reaktion (Markt-Statistik) */
    let edgeNQ = null;
    if (window.EdgeStats) EdgeStats.get('NAS100').then(d => { edgeNQ = d; if (S.cal) renderCal(); }).catch(() => { });
    const histLine = e => {
      if (!edgeNQ || e.country !== 'USD' || !window.EdgeStats) return '';
      const k = [e.title, ...(e.more || [])].map(EdgeStats.kindOf).find(Boolean); if (!k) return '';
      const r = EdgeStats.reaction(edgeNQ, k, { years: 2 }); const x = r.rows.find(q => q.h === 15); if (!x?.n) return '';
      return `<a class="nh-hist" href="#edge">📊 NAS100 bei ${k} (2 J.): Median ±${num(x.absMed, 0)} Pkt in 15 Min., größter Ausschlag 1. Std. Ø ${num(r.mfe, 0)} Pkt</a>`;
    };
    const renderCal = () => {
      const c = S.cal; if (!c) { $('#nhCal', el).innerHTML = '<p class="note">Der Kalender entsteht mit der GitHub-Aktion „Marktdaten für Jarvis“.</p>'; return; }
      const now = Date.now();
      // Wichtig für NAS100/DAX/Gold: alle High-Termine, Medium nur USD/EUR; gleiche Zeit + Land = eine Zeile
      const raw = (c.events || []).filter(e => ((e.impact === 'High' && (/^(USD|EUR|GBP|JPY|CNY|CHF)$/.test(e.country) || Date.parse(e.date) - now < 12 * 36e5)) || (e.impact === 'Medium' && (e.country === 'USD' || e.country === 'EUR'))) && Date.parse(e.date) > now - 30 * 6e4).sort((a, b) => Date.parse(a.date) - Date.parse(b.date) || (a.impact === 'High' ? -1 : 1));
      const ev = []; for (const e of raw) { const g = ev.find(x => x.date === e.date && x.country === e.country); if (g) { g.more.push(e.title); if (e.impact === 'High') g.impact = 'High'; if (!g.forecast && e.forecast) { g.forecast = e.forecast; g.previous = e.previous; } } else ev.push({ ...e, more: [] }); }
      ev.splice(10);
      $('#nhCalS', el).textContent = (c.source || '') + ' · ' + J.dt(Date.parse(c.updated));
      const cd = ms => { if (ms <= 0) return 'läuft'; const m = Math.floor(ms / 6e4), h = Math.floor(m / 60), d = Math.floor(h / 24); return d ? `in ${d} T. ${h % 24} Std.` : h ? `in ${h} Std. ${m % 60} Min.` : `in ${m} Min.`; };
      const nextHigh = ev.find(e => e.impact === 'High' && (e.country === 'USD' || e.country === 'EUR'));
      const warn = nextHigh && Date.parse(nextHigh.date) - now < 45 * 6e4 && Date.parse(nextHigh.date) - now > -15 * 6e4;
      $('#nhCal', el).innerHTML = (warn ? `<div class="nh-warn">⚠ <b>${esc(nextHigh.country)} ${esc(nextHigh.title)}</b> ${cd(Date.parse(nextHigh.date) - now)} – hohe Volatilität möglich, Spreads/Slippage beachten.</div>` : '') + (ev.length ? ev.map(e => { const t = Date.parse(e.date); const d = new Date(t);
        return `<div class="nh-ev ${e.impact === 'High' ? 'hi' : ''}"><div class="nh-evt"><b>${d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Berlin' })}</b><small>${d.toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit', timeZone: 'Europe/Berlin' })}</small></div><div class="nh-evm"><span title="${esc([e.title, ...e.more].join(' · '))}">${FLAG[e.country] || ''} ${esc(e.title)}${e.more.length ? ` <em class="nh-more-n">+${e.more.length}</em>` : ''}</span><small>${e.actual ? `Ist <b>${esc(e.actual)}</b> · ` : ''}${e.forecast ? 'Prognose ' + esc(e.forecast) + ' · ' : ''}${e.previous ? 'Vorher ' + esc(e.previous) : ''}</small></div><span class="nh-cd" data-t="${t}">${cd(t - now)}</span></div>${histLine(e)}`; }).join('') : '<p class="note">Keine wichtigen Termine in den nächsten Tagen.</p>') + earnHtml();
    };
    /* Große Quartalszahlen der nächsten 7 Tage (data/earnings.json, Nasdaq) – bewegen den Nasdaq oft über Nacht */
    let earn = null; J.getJSON('earnings.json', 1).then(j => { earn = j; renderCal(); }).catch(() => { });
    const earnHtml = () => {
      if (!earn?.calendar) return '';
      const td = J.today(), lim = new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10);
      const L = earn.calendar.filter(e => e.date >= td && e.date <= lim && e.mcap >= 1e11).sort((a, b) => a.date.localeCompare(b.date) || b.mcap - a.mcap).slice(0, 6);
      return L.length ? `<div class="nh-earn"><div class="nh-earn-h">Große Quartalszahlen</div>${L.map(e => `<a href="#earnings" class="nh-er"><span>${new Date(e.date + 'T12:00:00').toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit' })}</span><b>${esc(e.sym)}</b><span class="mut">${esc(e.name.replace(/,? (Inc\.|Corporation|Corp\.|Ltd\.)$/, ''))} · ${esc(e.time || '')}</span><em>${num(e.mcap / 1e9, 0)} Mrd. $</em></a>`).join('')}</div>` : '';
    };
    const calTimer = setInterval(() => { if (!document.hidden && S.cal) renderCal(); }, 30000); offs.push(() => clearInterval(calTimer));

    /* Markt-Puls: echte Tageskerzen, Risk-on/off aus 5 klaren Signalen */
    const renderPulse = () => {
      const q = s => S.pulse[s] ? J.quote(S.pulse[s]) : null;
      $('#nhPulse', el).innerHTML = PULSE.map(([s, n]) => { const x = q(s); if (!x) return `<div class="nh-pu"><span>${n}</span><span class="mut">–</span><span></span></div>`; const isY = s === '^TNX'; const ch = isY ? (x.last - x.prev) * 100 : x.chp;
        return `<div class="nh-pu" data-s="${esc(s)}"><span>${n}</span><b>${isY ? num(x.last, 2) + ' %' : J.price(x.last)}</b><span class="${J.cls(s === '^VIX' ? -ch : ch)}">${isY ? (ch > 0 ? '+' : '') + num(ch, 1) + ' Bp' : J.pct(ch)}</span></div>`; }).join('');
      $$('#nhPulse [data-s]', el).forEach(r => r.onclick = () => { J.S.settings.sym = r.dataset.s; J.store.save('settings'); J.go('markt'); });
      const sig = [['^NDX', 1, 'Nasdaq steigt'], ['^GSPC', 1, 'S&P 500 steigt'], ['^VIX', -1, 'VIX fällt'], ['GC=F', -1, 'Gold fällt'], ['DX-Y.NYB', -1, 'Dollar fällt'], ['BTC-USD', 1, 'Bitcoin steigt']].map(([s, d, l]) => { const x = q(s); return x && x.chp != null ? { l, ok: Math.sign(x.chp) === d } : null; }).filter(Boolean);
      if (!sig.length) { $('#nhRisk', el).innerHTML = ''; return; }
      const on = sig.filter(x => x.ok).length, v = on / sig.length, lab = v >= .67 ? 'Risk-on' : v <= .33 ? 'Risk-off' : 'Gemischt';
      $('#nhRisk', el).innerHTML = `<div class="nh-rk-h"><span>Marktstimmung</span><b class="${v >= .67 ? 'up' : v <= .33 ? 'dn' : ''}">${lab}</b></div><div class="nh-rk-bar"><i style="left:${v * 100}%"></i></div><div class="nh-rk-l"><span>Risk-off</span><span>${on}/${sig.length} Risk-on-Signale</span><span>Risk-on</span></div><div class="nh-rk-s">${sig.map(x => `<span class="${x.ok ? 'up' : 'dn'}">${x.ok ? '✓' : '✗'} ${esc(x.l)}</span>`).join('')}</div>`;
    };

    /* Eingaben */
    $$('#nhRange button', el).forEach(b => b.onclick = () => { S.range = +b.dataset.r; S.more = 30; $$('#nhRange button', el).forEach(x => x.classList.toggle('on', x === b)); renderAll(); });
    $$('#nhSort button', el).forEach(b => b.onclick = () => { S.sort = b.dataset.s; $$('#nhSort button', el).forEach(x => x.classList.toggle('on', x === b)); renderList(); });
    $('#nhQ', el).oninput = J.debounce(() => { S.q = $('#nhQ', el).value.trim(); S.more = 30; renderList(); }, 200);
    $('#nhF', el).onsubmit = e => { e.preventDefault(); S.q = $('#nhQ', el).value.trim(); renderList(); };
    $('#nhWeb', el).onclick = async () => {
      const q = $('#nhQ', el).value.trim(); if (!q) return J.toast('Schreib ein Thema ins Suchfeld');
      const out = $('#nhWebOut', el); out.style.display = 'block'; out.innerHTML = '<p class="note"><span class="spin"></span> Jarvis sucht im Web …</p>';
      try { const t = await Jarvis.think(`${Jarvis.persona()}\n\nSuche im Web nach aktuellen Nachrichten zu „${q}“ und fasse zusammen: ### Was passiert ist, ### Fundamentale Wirkung (Zinsen, Inflation, Gewinne, Risiko), ### Was das für Indizes/Futures/Gold/Krypto heißt, ### Worauf ich achten sollte. Nenne die Quellen, erfinde nichts.`, { search: true, onText: ({ text }) => out.innerHTML = J.md(text), tools: Jarvis.canTools() ? Jarvis.tools().filter(x => x.name === 'web_suche') : undefined }); out.innerHTML = J.md(t); }
      catch (e) { out.innerHTML = `<p class="note">${esc(Jarvis.err(e))}</p>`; }
    };
    $('#nhAna', el).onclick = async () => {
      const top = filtered().slice(0, 20); if (!top.length) return J.toast('Keine Meldungen im Filter');
      const out = $('#nhJv', el); out.innerHTML = '<p class="note"><span class="spin"></span> Jarvis ordnet ein …</p>';
      try {
        const r = await Jarvis.think(`Ordne diese Finanznachrichten fundamental für einen Daytrader ein (Nasdaq/S&P-Futures, DAX, Gold, Öl, Krypto). Antworte NUR mit JSON: {"meldungen":[{"nr":1,"stimmung":"bullish|bearish|neutral","maerkte":["z. B. Nasdaq"],"relevanz":1-5,"fazit":"ein Satz auf Deutsch: welcher fundamentale Treiber und welche Wirkung"}],"gesamt":{"stimmung":"Risk-on|Risk-off|gemischt","zusammenfassung":"zwei Sätze auf Deutsch"}}. Nutze nur die Inhalte unten, erfinde keine Zahlen.\n\n${top.map((n, i) => `${i + 1}. ${n.title} (${n.src || ''}) [Treiber: ${n.themes.map(t => TH[t].name).join(', ') || '–'}]\n${(n.text || '').slice(0, 280)}`).join('\n\n')}`, { json: true });
        (r?.meldungen || []).forEach(m => { const n = top[m.nr - 1]; if (n) S.ana[n.url] = m; });
        const A = r?.meldungen || [], b = A.filter(x => x.stimmung === 'bullish').length, d = A.filter(x => x.stimmung === 'bearish').length, t = A.length || 1;
        out.innerHTML = `<div class="nh-sbar"><i style="width:${b / t * 100}%;background:var(--up)"></i><i style="width:${(t - b - d) / t * 100}%;background:var(--dim)"></i><i style="width:${d / t * 100}%;background:var(--dn)"></i></div><div class="row" style="margin:8px 0"><span class="chip up">${b} bullish</span><span class="chip">${A.length - b - d} neutral</span><span class="chip dn">${d} bearish</span></div>${r?.gesamt ? `<p><b>${esc(r.gesamt.stimmung || '')}</b> – ${esc(r.gesamt.zusammenfassung || '')}</p>` : ''}`;
        renderList();
      } catch (e) { out.innerHTML = `<p class="note">${esc(Jarvis.err(e))}</p>`; }
    };
    $('#nhBrief', el).onclick = async () => {
      const out = $('#nhJv', el); out.innerHTML = '<p class="note"><span class="spin"></span> Jarvis schreibt das Briefing …</p>';
      const a = base().slice().sort((x, y) => y.score - x.score).slice(0, 18);
      const bias = NH.bias(base()).map(b => `${b.name}: ${b.n} Meldungen, ${b.pos} eher stützend, ${b.neg} eher belastend`).join('\n');
      const pulse = PULSE.map(([s, n]) => { const x = S.pulse[s] && J.quote(S.pulse[s]); return x ? `${n}: ${J.price(x.last)} (${J.pct(x.chp)})` : null; }).filter(Boolean).join('\n');
      const ev = (S.cal?.events || []).filter(e => e.impact === 'High' && Date.parse(e.date) > Date.now() - 36e5).slice(0, 10).map(e => `${e.date} ${e.country} ${e.title} (Prognose ${e.forecast || '–'}, vorher ${e.previous || '–'})`).join('\n');
      try { const t = await Jarvis.think(`${Jarvis.persona ? Jarvis.persona() : ''}\n\nSchreibe ein kurzes fundamentales Briefing auf Deutsch für einen Daytrader (NAS100/US500, DAX, Gold). Gliederung: ### Großwetterlage (2–3 Sätze), ### Die 3 wichtigsten Treiber heute, ### Termine, die Volatilität bringen, ### Bias je Markt (vorsichtig, mit Unsicherheit), ### Mein Plan-Hinweis (z. B. vor High-Impact-News flat). Nutze NUR diese Daten, erfinde keine Zahlen:\n\nKurse (Tagesveränderung):\n${pulse || '–'}\n\nTon der Schlagzeilen je Markt:\n${bias}\n\nWichtigste Meldungen:\n${a.map(n => `- ${n.title} (${n.src}; Treiber ${n.themes.map(x => TH[x].name).join(', ') || '–'})`).join('\n')}\n\nHigh-Impact-Termine:\n${ev || '–'}`, { onText: ({ text }) => out.innerHTML = J.md(text) }); out.innerHTML = J.md(t); }
      catch (e) { out.innerHTML = `<p class="note">${esc(Jarvis.err(e))}</p>`; }
    };

    /* Positionierung der großen Spieler (CFTC Commitments of Traders, wöchentlich) */
    if (window.EdgeStats) EdgeStats.cot().then(c => {
      const A = ['NQ', 'ES', 'GC', 'CL', 'ZN'].map(id => c.markets.find(m => m.id === id)).filter(Boolean).map(m => EdgeStats.cotStats(m, c));
      $('#nhCotS', el).textContent = 'CFTC · Stand ' + J.date(A[0]?.date);
      $('#nhCot', el).innerHTML = A.map(a => `<a class="nh-cot" href="#edge" data-cot="${a.id}"><span><b>${esc(a.name.replace(/ \(.*\)/, ''))}</b><small>${esc(a.main.name)} netto ${a.main.net > 0 ? '+' : ''}${num(a.main.net, 0)}</small></span><span class="nh-cib"><i style="left:${a.main.idx}%"></i></span><em class="${a.main.idx >= 90 || a.main.idx <= 10 ? 'x' : ''}">${num(a.main.idx, 0)}</em></a>`).join('') + '<p class="note nh-foot">COT-Index 0–100: Lage der Netto-Position im 3-Jahres-Bereich. Über 90 / unter 10 = extrem (überfüllt).</p>';
      $$('#nhCot [data-cot]', el).forEach(a => a.onclick = () => { J.S.settings.edgeTab = 'cot'; try { J.store.save('settings'); } catch { } });
    }).catch(() => { $('#nhCot', el).innerHTML = '<p class="note">COT-Daten noch nicht da.</p>'; });

    /* Laden */
    const loadNews = async () => {
      try { const r = await NH.load(); S.items = r.items; S.updated = r.updated; renderAll(); renderTicker(); }
      catch (e) { $('#nhList', el).innerHTML = `<div class="card empty"><b>Keine Nachrichten</b><span>${esc(e?.code === 'missing' ? 'Die Nachrichten-Datei entsteht beim ersten Lauf der GitHub-Aktion „Marktdaten für Jarvis“.' : J.errText(e))}</span></div>`; $('#nhUpd', el).textContent = 'Keine Meldungen geladen'; }
    };
    $('#nhList', el).innerHTML = '<div class="card"><p class="note"><span class="spin"></span> Lade Meldungen …</p></div>';
    loadNews();
    J.calendar().then(c => { S.cal = c; renderCal(); });
    J.loadDaily(PULSE.map(p => p[0])).then(d => { S.pulse = d; renderPulse(); }).catch(() => { $('#nhPulse', el).innerHTML = '<p class="note">Kurse nicht verfügbar.</p>'; });
    const reload = setInterval(() => { if (!document.hidden) loadNews(); }, 10 * 6e4); offs.push(() => clearInterval(reload));
    return () => offs.forEach(f => { try { f(); } catch { } });
  };

  /* Jarvis bekommt die eingeordneten Meldungen auch als Werkzeug-Kontext */
  NH.ctx = async () => { const r = await NH.load(5 * 60000); return r.items.slice().sort((a, b) => b.score - a.score).slice(0, 15).map(n => `${n.title} (${n.src}; ${SEVN[n.sev]}; Treiber: ${n.themes.map(t => TH[t].name).join(', ') || '–'}; Ton ${n.tone > 0 ? 'positiv' : n.tone < 0 ? 'negativ' : 'neutral'})`); };
}
